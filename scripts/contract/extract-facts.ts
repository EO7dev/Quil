// CONTRACT-EXTRACT-001 — mechanical facts (functionality side).
// Runtime zod introspection for command shapes; TS compiler API for
// ProjectState fields and the engine barrel; source scanning for raise
// sites and reads/writes. Nothing here is curated; judgment lives in
// docs/contract/annotations/*.json.

import { readSource } from '../source-files';
import { commandErrorCodes, designCommandSchema } from '../../src/core/commands';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import ts from 'typescript';
import type { core } from 'zod';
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
// Zod 4 exposes a discriminated schema definition for tooling. Keep the
// version-specific traversal here, separate from command execution.
type Description = Omit<ShapeField, 'name' | 'required'>;

function zodDescribe(schema: core.$ZodType, depth = 0): Description {
  if (depth > 6) return { type: '…', unverified: true };
  const def = (schema as core.$ZodTypes)._zod.def;
  const nested = (child: core.$ZodType) => zodDescribe(child, depth + 1);
  const limits: string[] = [];
  for (const check of def.checks ?? []) {
    if (check._zod.def.check === 'custom') return { type: `effects<${def.type}>`, unverified: true };
    const c = (check as core.$ZodChecks)._zod.def;
    switch (c.check) {
      case 'number_format': if (c.format.includes('int')) limits.push('int'); break;
      case 'min_length': limits.push(`min:${c.minimum}`); break;
      case 'max_length': limits.push(`max:${c.maximum}`); break;
      case 'greater_than': limits.push(`${c.inclusive ? 'min' : 'gt'}:${c.value}`); break;
      case 'less_than': limits.push(`${c.inclusive ? 'max' : 'lt'}:${c.value}`); break;
    }
  }
  const bounds = limits.join(' ') || undefined;
  switch (def.type) {
    case 'string':
    case 'number': return { type: def.type, bounds };
    case 'boolean': return { type: 'boolean' };
    case 'literal': return { type: 'literal', enumValues: def.values.map(String) };
    case 'enum': return { type: 'enum', enumValues: Object.values(def.entries).map(String) };
    case 'optional': return nested(def.innerType);
    case 'nullable': {
      const inner = nested(def.innerType);
      return { ...inner, type: `${inner.type}|null` };
    }
    case 'default': {
      const inner = nested(def.innerType);
      return { ...inner, bounds: [inner.bounds, `default:${JSON.stringify(def.defaultValue)}`].filter(Boolean).join(' ') };
    }
    case 'array': {
      const inner = nested(def.element);
      return { ...inner, type: `array<${inner.type}>`, bounds: [bounds, inner.bounds].filter(Boolean).join(' ') || undefined };
    }
    case 'record': {
      const value = nested(def.valueType);
      return { type: `record<${value.type}>`, unverified: value.unverified };
    }
    case 'object': return { type: 'object', unverified: false };
    case 'union': {
      const parts = def.options.map(option => {
        const d = nested(option);
        return d.enumValues?.length === 1 ? String(d.enumValues[0]) : d.type;
      });
      return { type: parts.join('|'), unverified: parts.length > 8 };
    }
    case 'lazy': return nested(def.getter());
    default: return { type: def.type, unverified: true };
  }
}

function shapeFields(obj: { shape: Record<string, core.$ZodType> }): ShapeField[] {
  return Object.entries(obj.shape).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([name, field]) => {
    const def = (field as core.$ZodTypes)._zod.def;
    const optional = def.type === 'optional' || def.type === 'default';
    const { type, bounds, enumValues, unverified } = zodDescribe(field);
    return { name, type, required: !optional, bounds, enumValues, unverified };
  });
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
  const startIdx = lines.findIndex((l) => /^export const (\w+)/.exec(l)?.[1] === symbol);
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
  const opts = designCommandSchema.options;
  const cmdsSrc = readSource('src/core/commands.ts');
  // Require every handler module from the verified source inventory.
  const applyLines = [
    readSource('src/core/apply-design.ts'),
    readSource('src/core/apply-document.ts'),
    readSource('src/core/apply-intake.ts'),
    readSource('src/core/apply-spec.ts'),
    readSource('src/core/apply.ts'),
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
    const type = opt.shape.type.value;
    const fields = shapeFields(opt);
    // locate the individual schema symbol in commands.ts
    const symName = `${lowerCamel(type)}CommandSchema`;
    const declared = findDeclRange(cmdsSrc, symName);
    const hasSym = declared !== null;
    const range = declared ?? findDeclRange(cmdsSrc, 'designCommandSchema');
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
  const src = readSource('src/core/state.ts');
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
  const errorCodes = [...commandErrorCodes].sort();
  return {
    commands,
    errorCodes,
    stateFields: state.stateFields,
    bounds: state.bounds,
    engineExports: engine.exports,
    engineApiHash: engine.hash,
  };
}
