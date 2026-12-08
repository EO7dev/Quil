// CONTRACT-EXTRACT-001 — mechanical facts (UI side).
// TS compiler API scan of src/app + src/pages (+ src/ui appendix):
// exported components/hooks, declared props, ambient inputs, dispatch
// sites (with payload keys for the D4 static check), engine barrel usage,
// navigation. Nothing curated here; judgment lives in annotations/ui.json.

import * as fs from 'node:fs';
import * as path from 'node:path';
import ts from 'typescript';
import { ROOT } from './check';

export interface UiPropFact {
  name: string;
  type: string;
  required: boolean;
  hasDefault: boolean;
}

export interface UiDispatchFact {
  type: string | null; // command type literal, if statically visible
  site: string; // file:line
  keys: string[] | null; // object literal keys, or null when dynamic
  hasCast: boolean; // payload went through `as never` / `as any`
  castKind: string | null; // 'as never' | 'as any'
}

export interface UiComponentFact {
  id: string;
  file: string;
  symbol: string;
  kind: 'surface' | 'presentational' | 'hook';
  props: UiPropFact[];
  hooks: string[];
  selectorSlices: string[]; // ProjectState field names read via selectors
  dispatches: UiDispatchFact[];
  engineCalls: string[];
  navigates: boolean;
  routeParams: string[];
  importsCore: string[]; // symbols imported from src/core (beyond types)
  importsCoreTypesOnly: boolean;
  readsCommandError: boolean; // file references commandError / describeApplyError
  symbols: string[];
  evidence: string;
  evidenceStart: number;
  evidenceEnd: number;
}

export interface UiFacts {
  components: UiComponentFact[];
  primitives: { symbol: string; file: string; count: number }[];
  stateFieldNames: string[];
}

const WORKSPACE_HOOKS = ['useWorkspace', 'useWorkspaceSelector', 'useControllerSlice', 'useControllerInstance', 'useMediaQuery'];

function listFiles(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listFiles(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

export function extractUiFacts(): UiFacts {
  // ProjectState field names for selector-slice detection
  const stateSrc = fs.readFileSync(path.join(ROOT, 'src/core/state.ts'), 'utf8');
  const sfState = ts.createSourceFile('state.ts', stateSrc, ts.ScriptTarget.ES2022, true);
  const stateFieldNames: string[] = [];
  sfState.forEachChild((n) => {
    if (ts.isInterfaceDeclaration(n) && n.name.text === 'ProjectState') {
      for (const m of n.members) if (ts.isPropertySignature(m)) stateFieldNames.push(String(m.name.getText()));
    }
  });

  // engine barrel export names for engineCalls detection
  const engineSrc = fs.readFileSync(path.join(ROOT, 'src/engine/index.ts'), 'utf8');
  const engineNames = new Set<string>();
  for (const m of engineSrc.matchAll(/export\s*(?:type\s+)?(?:\{([^}]*)\}|(?:const|function|class)\s+([A-Za-z0-9_]+))/g)) {
    if (m[1]) {
      for (const part of m[1].split(',')) {
        const nm = part.trim().split(/\s+as\s+/).pop()!.trim();
        if (nm) engineNames.add(nm);
      }
    } else if (m[2]) engineNames.add(m[2]);
  }

  const cfgPath = ts.findConfigFile(ROOT, ts.sys.fileExists, 'tsconfig.json')!;
  const cfg = ts.getParsedCommandLineOfConfigFile(cfgPath, {}, { ...ts.sys, onUnRecoverableConfigFileDiagnostic: () => undefined } as never);
  const files = [...listFiles(path.join(ROOT, 'src/app')), ...listFiles(path.join(ROOT, 'src/pages'))].filter((f) => f.endsWith('.tsx'));
  const program = ts.createProgram({ rootNames: files, options: { ...(cfg?.options ?? {}), noEmit: true } });
  const checker = program.getTypeChecker();

  const components: UiComponentFact[] = [];

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const src = fs.readFileSync(file, 'utf8');
    // Use the Program's own source file — getTypeAtLocation resolves only
    // for nodes attached to the Program (a detached parse yields nothing).
    const sf = program.getSourceFile(file);
    if (!sf) continue;
    const lines = src.split('\n');

    // imports from engine barrel and core
    const engineImports = new Set<string>();
    const coreImports = new Set<string>();
    let coreTypesOnly = true;
    for (const st of sf.statements) {
      if (!ts.isImportDeclaration(st) || !ts.isStringLiteral(st.moduleSpecifier)) continue;
      const spec = st.moduleSpecifier.text;
      const clause = st.importClause;
      const addNames = () => {
        const named = clause?.namedBindings;
        if (named && ts.isNamedImports(named)) for (const el of named.elements) {
          const nm = (el.propertyName ?? el.name).text;
          (spec.includes('/core') ? coreImports : spec.endsWith('/engine') || spec.includes('/engine/index') ? engineImports : null)?.add(nm);
          if (spec.includes('/core') && !el.isTypeOnly) coreTypesOnly = false;
        }
        if (clause?.name) (spec.includes('/core') ? coreImports : null)?.add(clause.name.text);
      };
      addNames();
    }

    // exported components: function decls and const arrow fns with capitalized names
    for (const st of sf.statements) {
      let name: string | null = null;
      let params: ts.NodeArray<ts.ParameterDeclaration> | null = null;
      if (ts.isFunctionDeclaration(st) && st.name && /^[A-Z]/.test(st.name.text) && st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
        name = st.name.text;
        params = st.parameters;
      } else if (ts.isVariableStatement(st)) {
        const exported = st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword);
        for (const d of st.declarationList.declarations) {
          if (ts.isIdentifier(d.name) && /^[A-Z]/.test(d.name.text) && exported) {
            name = d.name.text;
            if (d.initializer && (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer))) params = d.initializer.parameters;
          }
        }
      }
      if (!name) continue;

      // props from the first parameter (declared members only — no DOM dump)
      const props: UiPropFact[] = [];
      if (params && params.length > 0 && params[0]) {
        const p = params[0];
        const ty = checker.getTypeAtLocation(p);
        const seen = new Set<string>();
        for (const sym of checker.getPropertiesOfType(ty)) {
          const decl = sym.valueDeclaration ?? sym.declarations?.[0];
          const inRepo = decl && !(decl.getSourceFile?.().fileName ?? '').includes('node_modules');
          if (!inRepo) continue; // skip inherited React/DOM attributes
          const nm = sym.name;
          if (seen.has(nm)) continue;
          seen.add(nm);
          const optional = !!decl && ts.isPropertySignature(decl) ? !!decl.questionToken : (sym.flags & ts.SymbolFlags.Optional) !== 0;
          props.push({
            name: nm,
            type: checker.typeToString(checker.getTypeOfSymbolAtLocation(sym, p)).replace(/\s+/g, ' ').slice(0, 80),
            required: !optional,
            hasDefault: false,
          });
        }
      }

      // component body range for dispatch/hook analysis
      const parent0 = params && params.length > 0 && params[0] ? (params[0].parent as ts.Node) : null;
      const body = parent0 && ts.isFunctionLike(parent0) ? ((parent0 as unknown as { body?: ts.Node }).body ?? null) : null;
      const compLines = body ? ([sf.getLineAndCharacterOfPosition(body.getStart()).line + 1, sf.getLineAndCharacterOfPosition(body.getEnd()).line + 1] as const) : ([1, lines.length] as const);

      const hooks = new Set<string>();
      const selectorSlices = new Set<string>();
      const dispatches: UiDispatchFact[] = [];
      const navigates = { v: false };
      const routeParams = new Set<string>();

      const scan = (n: ts.Node): void => {
        const line = sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;
        if (line < compLines[0] - 1 || line > compLines[1] + 1) {
          // still scan: hooks often sit before the body (e.g. in module scope helpers) — keep scanning anyway
        }
        if (ts.isCallExpression(n)) {
          const callee = n.expression.getText();
          const calleeName = ts.isIdentifier(n.expression) ? n.expression.text : callee;
          if (WORKSPACE_HOOKS.includes(calleeName)) hooks.add(calleeName);
          if (calleeName === 'useNavigate') navigates.v = true;
          if (calleeName === 'navigate' || callee.endsWith('.navigate')) navigates.v = true;
          if (calleeName === 'useParams' || calleeName === 'useRouteMatch') {
            // record destructured route params
            const arg = n.arguments[0];
            void arg;
          }
          if (calleeName === 'useParams') {
            const parent = n.parent;
            if (ts.isVariableDeclaration(parent) && ts.isObjectBindingPattern(parent.name)) {
              for (const el of parent.name.elements) if (ts.isBindingElement(el)) routeParams.add(el.name.getText());
            }
          }
          if (callee.endsWith('.dispatch') || calleeName === 'dispatch') {
            const arg = n.arguments[0];
            const dispatchText = lines[line - 1] ?? '';
            const hasCast = /as\s+(never|any)/.test(dispatchText);
            if (arg && ts.isObjectLiteralExpression(arg)) {
              const keys = arg.properties.map((pr) => (pr.name ? pr.name.getText().replace(/^['"]|['"]$/g, '') : '?'));
              const typeProp = arg.properties.find((pr) => pr.name?.getText() === 'type');
              let cmdType: string | null = null;
              if (typeProp && ts.isPropertyAssignment(typeProp) && ts.isStringLiteral(typeProp.initializer)) cmdType = typeProp.initializer.text;
              dispatches.push({ type: cmdType, site: `${rel}:${line}`, keys, hasCast, castKind: hasCast ? (/as\s+never/.test(dispatchText) ? 'as never' : 'as any') : null });
            } else {
              dispatches.push({ type: null, site: `${rel}:${line}`, keys: null, hasCast, castKind: hasCast ? (/as\s+never/.test(dispatchText) ? 'as never' : 'as any') : null });
            }
          }
          // selector slices: useWorkspaceSelector(() => ...s.field...) / useControllerSlice(store, s => s.x)
          if (WORKSPACE_HOOKS.includes(calleeName)) {
            for (const a of n.arguments) {
              const txt = a.getText();
              for (const m2 of txt.matchAll(/\.\s*([A-Za-z_][A-Za-z0-9_]*)/g)) {
                if (m2[1] && stateFieldNames.includes(m2[1])) selectorSlices.add(m2[1]);
              }
            }
          }
        }
        ts.forEachChild(n, scan);
      };
      scan(st);

      const startPos = ts.isFunctionDeclaration(st) ? st.getStart() : st.getStart();
      const startLine = sf.getLineAndCharacterOfPosition(startPos).line + 1;
      const endLine = sf.getLineAndCharacterOfPosition(st.getEnd()).line + 1;

      const isHook = /^use[A-Z]/.test(name);
      const kind: UiComponentFact['kind'] = isHook
        ? 'hook'
        : engineImports.size > 0 || hooks.size > 0 || dispatches.length > 0
          ? 'surface'
          : 'presentational';

      components.push({
        id: `UI-${rel.split('/')[1] === 'pages' ? 'pages' : path.basename(path.dirname(file)) === 'app' ? 'root' : path.basename(path.dirname(file))}-${name}`,
        file: rel,
        symbol: name,
        kind,
        props,
        hooks: [...hooks].sort(),
        selectorSlices: [...selectorSlices].sort(),
        dispatches,
        engineCalls: [...engineImports].filter((x) => engineNames.has(x)).sort(),
        navigates: navigates.v,
        routeParams: [...routeParams].sort(),
        importsCore: [...coreImports].sort(),
        importsCoreTypesOnly: coreTypesOnly,
        readsCommandError: /commandError|describeApplyError/.test(src),
        symbols: [name],
        evidence: `${rel}:${startLine}-${endLine}`,
        evidenceStart: startLine,
        evidenceEnd: endLine,
      });
    }
  }

  // helper .ts modules in app/pages that dispatch (shortcuts.ts, gestures.ts, keymap.ts…):
  // attribute their dispatch sites to the component files that import the module.
  const helperDispatches = new Map<string, UiDispatchFact[]>();
  const tsFiles = [...listFiles(path.join(ROOT, 'src/app')), ...listFiles(path.join(ROOT, 'src/pages'))].filter((f) => f.endsWith('.ts'));
  for (const f of tsFiles) {
    const src = fs.readFileSync(f, 'utf8');
    const rel = path.relative(ROOT, f).replace(/\\/g, '/');
    const facts: UiDispatchFact[] = [];
    src.split('\n').forEach((l, i) => {
      if (!/\.dispatch\(/.test(l)) return;
      const hasCast = /as\s+(never|any)/.test(l);
      const m = /type:\s*'([a-z_]+)'/.exec(l);
      const objMatch = /\.dispatch\(\s*\{/.test(l);
      facts.push({ type: m ? m[1]! : null, site: `${rel}:${i + 1}`, keys: objMatch && m ? ['type'] : null, hasCast, castKind: hasCast ? (/as\s+never/.test(l) ? 'as never' : 'as any') : null });
    });
    if (facts.length > 0) helperDispatches.set(rel, facts);
  }
  // importers: which .tsx files import each helper module
  const importers = new Map<string, string[]>();
  for (const helper of helperDispatches.keys()) {
    const base = path.basename(helper, '.ts');
    const imps: string[] = [];
    for (const f of files) {
      const src = fs.readFileSync(f, 'utf8');
      if (new RegExp(`from '[./]*${base}'`).test(src)) imps.push(path.relative(ROOT, f).replace(/\\/g, '/'));
    }
    importers.set(helper, imps);
  }

  // merge helper-module dispatches into importing components; unattributed
  // modules become pseudo surface entries (kind 'surface') so no dispatch
  // site is silently dropped.
  for (const [helper, facts] of helperDispatches) {
    const imps = importers.get(helper) ?? [];
    if (imps.length > 0) {
      for (const c of components) {
        if (!imps.includes(c.file)) continue;
        c.dispatches.push(...facts);
        c.dispatches.sort((a, b) => a.site.localeCompare(b.site));
      }
    } else {
      const modName = path.basename(helper, '.ts');
      const helperSrc = fs.readFileSync(path.join(ROOT, helper), 'utf8');
      const firstExport = /export\s+(?:function|const)\s+([A-Za-z0-9_]+)/.exec(helperSrc)?.[1] ?? modName;
      components.push({
        id: `UI-root-${modName}-helpers`,
        file: helper,
        symbol: `${modName} (module handlers)`,
        kind: 'surface',
        props: [],
        hooks: [],
        selectorSlices: [],
        dispatches: facts.sort((a, b) => a.site.localeCompare(b.site)),
        engineCalls: [...engineNames].filter((nm) => new RegExp(`\\b${nm}\\b`).test(fs.readFileSync(path.join(ROOT, helper), 'utf8'))).sort(),
        navigates: false,
        routeParams: [],
        importsCore: [],
        importsCoreTypesOnly: true,
        readsCommandError: false,
        evidence: `${helper}:1-${fs.readFileSync(path.join(ROOT, helper), 'utf8').split('\n').length}`,
        symbols: [firstExport],
        evidenceStart: 1,
        evidenceEnd: fs.readFileSync(path.join(ROOT, helper), 'utf8').split('\n').length,
      });
    }
  }

  // src/ui appendix
  const primFiles = listFiles(path.join(ROOT, 'src/ui')).filter((f) => f.endsWith('.tsx'));
  const primitives: { symbol: string; file: string; count: number }[] = [];
  for (const f of primFiles) {
    const src = fs.readFileSync(f, 'utf8');
    const syms = [...src.matchAll(/export\s+(?:function|const|default function)\s+([A-Z][A-Za-z0-9_]*)/g)].map((m) => m[1]!).filter((x): x is string => !!x);
    const uniq = [...new Set(syms)];
    for (const s of uniq) primitives.push({ symbol: s, file: path.relative(ROOT, f).replace(/\\/g, '/'), count: uniq.length });
  }

  return {
    components: components.sort((a, b) => a.id.localeCompare(b.id)),
    primitives: primitives.sort((a, b) => a.symbol.localeCompare(b.symbol)),
    stateFieldNames,
  };
}
