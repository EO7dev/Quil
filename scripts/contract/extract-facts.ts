// CONTRACT-EXTRACT-001 — mechanical facts (functionality side).
// Runtime zod introspection for command shapes; TS compiler API for
// ProjectState fields and the engine barrel; source scanning for raise
// sites and reads/writes. Nothing here is curated; judgment lives in
// docs/contract/annotations/*.json.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import ts from 'typescript';
import { ROOT } from './check';

export interface ShapeField {
  name: string;
  type: string;
  required: boolean;
  bounds?: string;
  enumValues?: string[];
  unverified?: boolean;
}

export interface CommandFact {
  type: string;
  schemaSymbol: string | null;
  fields: ShapeField[];
  requiredKeys: string[];
  allKeys: string[];
  raises: string[]; // error codes raised in its apply handler (source-scan)
  reads: string[];
  writes: string[];
  writesVerified: boolean;
  evidence: string[];
  symbols: string[];
}

export interface EngineExportFact {
  name: string;
  kind: 'function' | 'class' | 'constant' | 'type';
  signature: string;
}

export interface FunctionalityFacts {
  commands: CommandFact[];
  errorCodes: string[];
  stateFields: { name: string; type: string }[];
  bounds: { name: string; value: number }[];
  engineExports: EngineExportFact[];
  engineApiHash: string;
}

// ---------------------------------------------------------------------------
// zod walker (zod v3, no new dependency)
// ---------------------------------------------------------------------------

function zodDescribe(z: any, depth = 0): { type: string; bounds?: string; enumValues?: string[]; unverified?: boolean } {
  const tn = z?._def?.typeName as string | undefined;
  if (depth > 6) return { type: '…', unverified: true };
  switch (tn) {
    case 'ZodString': {
      let bounds = '';
      for (const c of z._def.checks ?? []) {
        if (c.kind === 'min') bounds += `min:${c.value} `;
        if (c.kind === 'max') bounds += `max:${c.value} `;
      }
      return { type: 'string', bounds: bounds.trim() || undefined };
    }
    case 'ZodNumber': {
      let bounds = '';
      for (const c of z._def.checks ?? []) {
        if (c.kind === 'int') bounds += 'int ';
        if (c.kind === 'min') bounds += `min:${c.value} `;
        if (c.kind === 'max') bounds += `max:${c.value} `;
      }
      return { type: 'number', bounds: bounds.trim() || undefined };
    }
    case 'ZodBoolean':
      return { type: 'boolean' };
    case 'ZodLiteral':
      return { type: 'literal', enumValues: [String(z._def.value)] };
    case 'ZodEnum':
      return { type: 'enum', enumValues: z._def.values.map(String) };
    case 'ZodNativeEnum':
      return { type: 'enum', enumValues: Object.values(z._def.values).map(String) };
    case 'ZodOptional':
    case 'ZodNullable': {
      const inner = zodDescribe(z._def.innerType, depth + 1);
      return { ...inner, type: inner.type, unverified: inner.unverified };
    }
    case 'ZodDefault': {
      const inner = zodDescribe(z._def.innerType, depth + 1);
      return { ...inner, bounds: [inner.bounds, `default:${JSON.stringify(z._def.defaultValue())}`].filter(Boolean).join(' ') || undefined };
    }
    case 'ZodArray': {
      const inner = zodDescribe(z._def.type, depth + 1);
      let bounds = '';
      if (z._def.minLength) bounds += `min:${z._def.minLength.value} `;
      if (z._def.maxLength) bounds += `max:${z._def.maxLength.value} `;
      return { type: `array<${inner.type}>`, bounds: [bounds.trim(), inner.bounds].filter(Boolean).join(' ') || undefined, enumValues: inner.enumValues, unverified: inner.unverified };
    }
    case 'ZodRecord': {
      const v = zodDescribe(z._def.valueType, depth + 1);
      return { type: `record<${v.type}>`, unverified: v.unverified };
    }
    case 'ZodMap':
      return { type: 'map', unverified: true };
    case 'ZodObject':
      return { type: 'object', unverified: false };
    case 'ZodUnion':
    case 'ZodDiscriminatedUnion': {
      const opts = Array.isArray(z._def.options) ? z._def.options : [...(z.options?.values?.() ?? [])];
      const parts = opts.map((o: any) => {
        const d = zodDescribe(o, depth + 1);
        return d.enumValues?.length === 1 ? String(d.enumValues[0]) : d.type;
      });
      return { type: parts.join('|'), unverified: parts.length > 8 };
    }
    case 'ZodBranded':
      return zodDescribe(z._def.type, depth + 1);
    case 'ZodEffects':
      return { type: `effects<${zodDescribe(z._def.schema, depth + 1).type}>`, unverified: true };
    case 'ZodLazy':
      return zodDescribe(z._def.getter(), depth + 1);
    case 'ZodAny':
    case 'ZodUnknown':
      return { type: 'unknown', unverified: true };
    default:
      return { type: tn ?? 'unknown', unverified: true };
  }
}

function shapeFields(obj: any): ShapeField[] {
  const shape = obj?.shape ?? {};
  const out: ShapeField[] = [];
  for (const name of Object.keys(shape).sort()) {
    const z = shape[name];
    const tn = z?._def?.typeName;
    const optional = tn === 'ZodOptional' || tn === 'ZodNullable' || tn === 'ZodDefault';
    const inner = optional && z._def.innerType ? z._def.innerType : z;
    const d = zodDescribe(inner);
    out.push({
      name,
      type: d.type,
      required: !optional,
      bounds: d.bounds,
      enumValues: d.enumValues,
      unverified: d.unverified,
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// command union
// ---------------------------------------------------------------------------

function camel(type: string): string {
  return type.replace(/(^|_)([a-z])/g, (_, __, c: string) => c.toUpperCase());
}
/** lowerCamel, as the repo names command schemas: set_property -> setPropertyCommandSchema */
function lowerCamel(type: string): string {
  const parts = type.split('_');
  return parts[0] + parts.slice(1).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('');
}

function findDeclRange(src: string, symbol: string): { start: number; end: number } | null {
  const lines = src.split('\n');
  const startIdx = lines.findIndex((l) => new RegExp(`export const ${symbol}\\b`).test(l));
  if (startIdx === -1) return null;
  let end = startIdx;
  // a declaration ends before the next top-level export/blank-line-separated statement
  for (let i = startIdx + 1; i < lines.length; i++) {
    if (/^export /.test(lines[i] ?? '')) break;
    end = i;
  }
  return { start: startIdx + 1, end: end + 1 };
}

export async function extractCommands(): Promise<CommandFact[]> {
  const mod = await import(path.join(ROOT, 'src/core/commands.ts'));
  const union = (mod as unknown as Record<string, any>).designCommandSchema;
  const opts: any[] = Array.isArray(union._def.options) ? union._def.options : [...union.options.values()];
  const cmdsSrc = fs.readFileSync(path.join(ROOT, 'src/core/commands.ts'), 'utf8');
  // Scan the dispatcher and its leaf handlers together. Helpers do not
  // introduce commands. A missing handler module must fail generation.
  // npm runs scripts from the package root. Never read relative paths
  // from a caller's unrelated working directory.
  if (path.relative(ROOT, process.cwd()) !== '') {
    throw new Error('Run the contract generator from the Quil repository root.');
  }
  const applyLines = [
    fs.readFileSync('src/core/apply-document.ts', 'utf8'),
    fs.readFileSync('src/core/apply-intake.ts', 'utf8'),
    fs.readFileSync('src/core/apply-spec.ts', 'utf8'),
    fs.readFileSync('src/core/apply.ts', 'utf8'),
  ].join('\n').split('\n');
  const fnStarts: { name: string; line: number }[] = [];
  applyLines.forEach((l, i) => {
    const m = /^(?:export )?function (apply[A-Za-z]+)\(/.exec(l);
    if (m && m[1]) fnStarts.push({ name: m[1], line: i });
  });
  const fnRange = (name: string): { from: number; to: number } | null => {
    const idx = fnStarts.findIndex((f) => f.name === name);
    if (idx === -1) return null;
    const cur = fnStarts[idx];
    const to = idx + 1 < fnStarts.length ? fnStarts[idx + 1]!.line : applyLines.length;
    return { from: cur!.line, to };
  };

  // error codes raised anywhere in core (for the universal set)

  const out: CommandFact[] = [];
  for (const opt of opts) {
    const type = opt.shape?.type?._def?.value;
    if (!type) continue;
    const fields = shapeFields(opt);
    const schemaSymbol = `export const ${camel(type)}CommandSchema` in {} ? null : null;
    void schemaSymbol;
    // locate the individual schema symbol in commands.ts
    const symName = `${lowerCamel(type)}CommandSchema`;
    const hasSym = new RegExp(`export const ${symName}\\b`).test(cmdsSrc);
    const unionRange = findDeclRange(cmdsSrc, 'designCommandSchema');
    const range = hasSym ? findDeclRange(cmdsSrc, symName) : unionRange;
    const evidence = range ? [`src/core/commands.ts:${range.start}-${range.end}`] : ['src/core/commands.ts:1-2'];

    // handler body: apply<Name>In (or applyUndo/applyRedo/applyBatch)
    const handlerName = ['undo', 'redo', 'batch'].includes(type) ? `apply${camel(type)}` : `apply${camel(type)}In`; // handlers are UpperCamel
    const body = fnRange(handlerName);
    const raises = new Set<string>();
    const reads = new Set<string>();
    const writes = new Set<string>();
    const mutateMarkers = ['=', '.set(', '.delete(', '.push(', '.add(', '.clear(', '.pop(', '.shift('];
    if (body) {
      for (let i = body.from; i < body.to; i++) {
        const l = applyLines[i] ?? '';
        const m = /code:\s*'([A-Z_]+)'/.exec(l);
        if (m && m[1]) raises.add(m[1]);
        const readRe = /\b(?:state|draft)\.([A-Za-z_][A-Za-z0-9_]*)/g;
        for (const rm of l.matchAll(readRe)) {
          const after = l.slice((rm.index ?? 0) + rm[0].length, (rm.index ?? 0) + rm[0].length + 12);
          if (mutateMarkers.some((k) => after.startsWith(k))) {
            writes.add(rm[1]!);
            reads.delete(rm[1]!);
          } else {
            reads.add(rm[1]!);
          }
        }
      }
    }
    // codes raised in the dispatcher before handlers run
    raises.add('INVALID_COMMAND');
    if (fields.some((f) => f.name === 'baseRev' && f.required)) raises.add('STALE_BASE');
    if (type === 'undo') raises.add('EMPTY_HISTORY');
    if (type === 'redo') raises.add('EMPTY_REDO');
    if (type === 'batch') raises.add('BATCH_FAILED');

    out.push({
      type,
      schemaSymbol: hasSym ? symName : null,
      fields,
      requiredKeys: fields.filter((f) => f.required).map((f) => f.name),
      allKeys: fields.map((f) => f.name),
      raises: [...raises].sort(),
      reads: [...reads].sort(),
      writes: [...writes].sort(),
      writesVerified: body != null,
      evidence,
      symbols: hasSym ? [symName, `'${type}'`] : [`'${type}'`],
    });
  }
  return out.sort((a, b) => a.type.localeCompare(b.type));
}

// ---------------------------------------------------------------------------
// ProjectState fields + bounds (TS compiler)
// ---------------------------------------------------------------------------

export function extractState(): { stateFields: { name: string; type: string }[]; bounds: { name: string; value: number }[]; evidence: string[] } {
  const src = fs.readFileSync(path.join(ROOT, 'src/core/state.ts'), 'utf8');
  const lines = src.split('\n');
  const sf = ts.createSourceFile('state.ts', src, ts.ScriptTarget.ES2022, true);
  const stateFields: { name: string; type: string }[] = [];
  let ifaceStart = 0;
  let ifaceEnd = 0;
  sf.forEachChild((node) => {
    if (ts.isInterfaceDeclaration(node) && node.name.text === 'ProjectState') {
      const [s, e] = [sf.getLineAndCharacterOfPosition(node.getStart()).line, sf.getLineAndCharacterOfPosition(node.getEnd()).line];
      ifaceStart = s + 1;
      ifaceEnd = e + 1;
      for (const m of node.members) {
        if (ts.isPropertySignature(m) && m.type) {
          stateFields.push({ name: String(m.name.getText()), type: m.type.getText().replace(/\s+/g, ' ') });
        }
      }
    }
  });
  const bounds: { name: string; value: number }[] = [];
  const bStart = lines.findIndex((l) => /^export const bounds = \{/.test(l));
  if (bStart >= 0) {
    for (let i = bStart + 1; i < lines.length; i++) {
      if (/^\}/.test(lines[i] ?? '')) break;
      const m = /^\s*([A-Za-z]+):\s*(\d+)/.exec(lines[i] ?? '');
      if (m && m[1] && m[2]) bounds.push({ name: m[1], value: Number(m[2]) });
    }
  }
  return { stateFields: stateFields.sort((a, b) => a.name.localeCompare(b.name)), bounds, evidence: [`src/core/state.ts:${ifaceStart}-${ifaceEnd}`] };
}

// ---------------------------------------------------------------------------
// engine barrel exports (TS compiler) + API hash
// ---------------------------------------------------------------------------

export function extractEngine(): { exports: EngineExportFact[]; hash: string } {
  const file = path.join(ROOT, 'src/engine/index.ts');
  // build a Program from tsconfig so cross-file resolution works
  const cfgPath = ts.findConfigFile(ROOT, ts.sys.fileExists, 'tsconfig.json')!;
  const cfg = ts.getParsedCommandLineOfConfigFile(cfgPath, {}, {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: () => undefined,
  } as never);
  const program = ts.createProgram({
    rootNames: [...(cfg?.fileNames ?? []), file],
    options: { ...(cfg?.options ?? {}), noEmit: true },
  });
  const checker = program.getTypeChecker();
  const sf = program.getSourceFile(file);
  if (!sf) throw new Error('engine/index.ts not found by Program');
  const modSym = checker.getSymbolAtLocation(sf);
  const out: EngineExportFact[] = [];
  if (modSym) {
    for (const sym of checker.getExportsOfModule(modSym)) {
      const declSym = sym.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(sym) : sym;
      const decl = declSym.valueDeclaration ?? declSym.declarations?.[0];
      let kind: EngineExportFact['kind'] = 'type';
      let signature = '';
      if (decl) {
        if (ts.isFunctionDeclaration(decl)) kind = 'function';
        else if (ts.isClassDeclaration(decl)) kind = 'class';
        else if (ts.isVariableDeclaration(decl)) {
          const init = decl.initializer;
          kind = init && (ts.isArrowFunction(init) || ts.isFunctionExpression(init)) ? 'function' : 'constant';
        } else if (ts.isInterfaceDeclaration(decl) || ts.isTypeAliasDeclaration(decl) || ts.isEnumDeclaration(decl)) kind = 'type';
        else if (sym.flags & ts.SymbolFlags.Function) kind = 'function';
        else if (sym.flags & ts.SymbolFlags.Class) kind = 'class';
        else if (sym.flags & ts.SymbolFlags.Variable) kind = 'constant';
        if (kind === 'type') signature = checker.typeToString(checker.getDeclaredTypeOfSymbol(declSym)).slice(0, 140);
        else signature = checker.typeToString(checker.getTypeOfSymbolAtLocation(declSym, decl)).slice(0, 140);
      }
      out.push({ name: sym.name, kind, signature });
    }
  }
  const sorted = out.sort((a, b) => a.name.localeCompare(b.name));
  const hash = crypto.createHash('sha256').update(JSON.stringify(sorted.map((e) => `${e.name}|${e.kind}|${e.signature}`))).digest('hex');
  return { exports: sorted, hash };
}

export async function extractFunctionalityFacts(): Promise<FunctionalityFacts> {
  const [commands, state, engine] = [await extractCommands(), extractState(), extractEngine()];
  const errorCodes = await (async () => {
    const mod = await import(path.join(ROOT, 'src/core/commands.ts'));
    return [...(mod as unknown as Record<string, any>).commandErrorCodes].map(String).sort();
  })();
  return {
    commands,
    errorCodes,
    stateFields: state.stateFields,
    bounds: state.bounds,
    engineExports: engine.exports,
    engineApiHash: engine.hash,
  };
}
