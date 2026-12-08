// CONTRACT-EXTRACT-001 — build QUIL_FUNCTIONALITY from mechanical facts +
// curated annotations. Every entry gets evidence anchors and symbols that
// contract:check verifies against the real files (S3).

import * as fs from 'node:fs';
import * as path from 'node:path';
import { ROOT } from './check';
import type { ContractHeader, FnEntry, FnKind } from './types';
import type { FunctionalityFacts } from './extract-facts';
import type { FnAnnotation } from './annotations';

const COMMAND_AREA: Record<string, string> = {
  set_property: 'document-editing',
  add_element: 'document-editing',
  add_section: 'document-editing',
  remove_element: 'document-editing',
  move_element: 'document-editing',
  batch: 'document-editing',
  undo: 'history',
  redo: 'history',
  apply_candidate: 'decisions-and-scope',
  record_candidate: 'decisions-and-scope',
  supersede_decision: 'decisions-and-scope',
  set_brief: 'intake',
  set_intake_answer: 'intake',
  set_intake_slot: 'intake',
  edit_intake_fact: 'intake',
  apply_intake_update: 'intake',
  confirm_intake: 'intake',
  add_page: 'page-specs',
  remove_page: 'page-specs',
  rename_page: 'page-specs',
  set_starting_page: 'page-specs',
  set_page_spec: 'page-specs',
  edit_page_spec: 'page-specs',
  approve_page_spec: 'page-specs',
  instantiate_spec_skeleton: 'page-specs',
};

const ENGINE_AREA: Record<string, string> = {
  store: 'store-lifecycle',
  'command-id': 'store-lifecycle',
  'element-ops': 'document-editing',
  'llm-transport': 'ai-provider-config',
  byok: 'ai-provider-config',
  'provider-config': 'ai-provider-config',
  'verified-models': 'ai-provider-config',
  projects: 'projects-and-persistence',
  'create-project': 'intake',
  'intake-turn': 'intake',
  'page-spec': 'page-specs',
  variants: 'generation',
  modules: 'intake',
};

const CONFIG_EXPORTS = new Set([
  'DEFAULT_BASE_URLS', 'VERIFIED_MODELS', 'getPersistedProviderPrefs', 'getStoredProviderConfig',
  'setStoredProviderConfig', 'validateProviderConfig', 'getStoredByokKey',
]);
const QUERY_EXPORTS = new Set(['listProjects', 'newId', 'newCommandId', 'insertableKinds', 'defaultPropsFor', 'insertParent', 'createWorkspaceStore', 'createIntakeStore']);

function kindForExport(name: string, module: string): FnKind {
  if (CONFIG_EXPORTS.has(name)) return 'config';
  if (QUERY_EXPORTS.has(name)) return 'query';
  if (module === 'store' || module === 'command-id') return 'lifecycle';
  return 'use-case';
}

/** Map type-export names onto the entry of the function they belong to. */
function groupTypes(exports: FunctionalityFacts['engineExports']): { owner: string | null; name: string }[] {
  const fns = exports.filter((e) => e.kind === 'function' || e.kind === 'constant');
  return exports
    .filter((e) => e.kind === 'type')
    .map((t) => {
      const lower = t.name.toLowerCase();
      const owner = fns.find((f) => lower.startsWith(f.name.toLowerCase()))?.name ?? null;
      return { owner, name: t.name };
    });
}

export function buildFunctionality(facts: FunctionalityFacts, ann: Record<string, FnAnnotation>, header: ContractHeader): {
  contractVersion: string;
  sourceCommit: string;
  engineApiHash: string;
  generator: string;
  entries: FnEntry[];
} {
  const entries: FnEntry[] = [];
  const raiseSiteMap = scanRaiseSites();

  // --- commands ---
  for (const c of facts.commands) {
    const id = `FN-CMD-${c.type}`;
    const a = ann[id] ?? {};
    const errors = [...c.raises].sort();
    entries.push({
      id,
      area: COMMAND_AREA[c.type] ?? 'document-editing',
      kind: 'command',
      name: `Dispatch the ${c.type} command`,
      userOutcome: a.userOutcome ?? '',
      entryPoint: { via: 'store.dispatch', type: c.type, schemaRef: c.schemaSymbol ? `src/core/commands.ts#${c.schemaSymbol}` : undefined },
      input: { shape: c.fields.map((f) => ({ ...f })) },
      result: { ok: 'ApplyResult { ok: true, patches, inversePatches, changedIds } — state updated, rev incremented', errors },
      preconditions: [
        ...(c.fields.some((f) => f.name === 'baseRev') ? ['cmd.baseRev === state.rev (stale otherwise: STALE_BASE)'] : []),
        'store lifecycle must accept writes (not BLOCKED / READ_ONLY)',
        'commandId unseen (replays are idempotent no-ops)',
      ],
      reads: c.reads,
      writes: c.writes,
      sideEffects: a.sideEffects ?? ['write-behind persistence (300 ms debounce, off the interaction path)'],
      uiGuidance: a.uiGuidance,
      status: a.status ?? 'implemented',
      unverified: [
        ...(c.writes.length === 0 && c.writesVerified ? ['writes: handler found but no direct draft.<field> mutation detected (mutates via locals)'] : []),
        ...(!c.writesVerified ? ['writes: handler not statically located'] : []),
        ...c.fields.filter((f) => f.unverified).map((f) => `input.${f.name}: shape unverified by the zod walker`),
      ],
      tests: [],
      consumers: [],
      evidence: c.evidence,
      symbols: c.symbols,
      refs: a.refs,
    });
  }

  // --- error catalog ---
  for (const code of facts.errorCodes) {
    const id = `FN-ERR-${code}`;
    const a = ann[id] ?? {};
    entries.push({
      id,
      area: 'errors',
      kind: 'error-catalog',
      name: `CommandErrorCode ${code}`,
      userOutcome: a.userOutcome ?? a.meaning ?? '',
      entryPoint: { via: 'ApplyResult.error.code', type: code },
      result: { ok: `Raised by: ${raiseSiteMap[code] ? raiseSiteMap[code].join(', ') : 'unverified — no direct raise site found'}`, errors: [] },
      preconditions: [],
      reads: [],
      writes: [],
      uiGuidance: a.uiGuidance,
      status: 'implemented',
      unverified: raiseSiteMap[code] ? [] : ['raise sites unverified'],
      consumers: [],
      evidence: [errorCodesEvidence()],
      symbols: [`'${code}'`],
      refs: a.refs,
    });
  }

  // --- error-surface capability (kind event): the ONE copy table + controller wiring ---
  {
    const amLines = fs.readFileSync(path.join(ROOT, 'src/app/workspace/apply-messages.ts'), 'utf8').split('\n');
    const id = 'FN-EVT-apply-error-surface';
    const a = ann[id] ?? {};
    entries.push({
      id,
      area: 'errors',
      kind: 'event',
      name: 'Apply-result error surfacing (apply-messages table + controller.commandError)',
      userOutcome: a.userOutcome ?? '',
      entryPoint: { via: 'controller.setCommandError → surface renders the message triple', type: 'commandError' },
      result: { ok: 'every CommandErrorCode has a { message, remedy, where } triple; surfaces render inline / activity-strip / banner', errors: [] },
      preconditions: [],
      reads: [],
      writes: [],
      uiGuidance: a.uiGuidance,
      status: 'implemented',
      consumers: [],
      evidence: [`src/app/workspace/apply-messages.ts:1-${amLines.length}`],
      symbols: ['ApplyMessage', 'describeApplyError'],
      refs: a.refs,
    });
  }

  // --- state model ---
  const stateEv = facts.stateFields.length > 0 ? ['src/core/state.ts:124-155'] : [];
  for (const f of facts.stateFields) {
    const id = `FN-STATE-${f.name}`;
    const a = ann[id] ?? {};
    const writers = facts.commands.filter((c) => c.writes.includes(f.name)).map((c) => `FN-CMD-${c.type}`);
    entries.push({
      id,
      area: 'store-lifecycle',
      kind: 'state',
      name: `ProjectState.${f.name}`,
      userOutcome: a.userOutcome ?? '',
      entryPoint: { via: 'store.subscribeSlice / useWorkspaceSelector (read-only)', type: f.name },
      input: { shape: [{ name: f.name, type: f.type, required: true, unverified: false }] },
      result: { ok: `written by: ${writers.join(', ') || 'none of the command handlers (initialised at creation)'}`, errors: [] },
      preconditions: [],
      reads: [],
      writes: [],
      uiGuidance: a.uiGuidance,
      status: 'implemented',
      consumers: [],
      evidence: stateEv,
      symbols: ['ProjectState', f.name],
      refs: a.refs,
    });
  }

  // --- limits ---
  const bLines = boundsEvidence();
  for (const b of facts.bounds) {
    const id = `FN-LIM-${b.name}`;
    const a = ann[id] ?? {};
    entries.push({
      id,
      area: 'limits',
      kind: 'limit',
      name: `bounds.${b.name}`,
      userOutcome: a.userOutcome ?? '',
      entryPoint: { via: 'src/core/state.ts bounds (imported by core + engine)', type: b.name },
      input: { shape: [{ name: b.name, type: 'number', required: true, bounds: String(b.value) }] },
      result: { ok: `exceeding the bound fails the command with BOUNDS_EXCEEDED (or a schema min/max)`, errors: ['BOUNDS_EXCEEDED'] },
      uiGuidance: a.uiGuidance,
      status: 'implemented',
      consumers: [],
      evidence: [bLines],
      symbols: ['bounds', b.name],
      refs: a.refs,
    });
  }

  // --- engine barrel API ---
  const types = groupTypes(facts.engineExports);
  const typeByOwner = new Map<string | null, string[]>();
  for (const t of types) {
    const k = t.owner ?? '__types__';
    if (!typeByOwner.has(k)) typeByOwner.set(k, []);
    typeByOwner.get(k)!.push(t.name);
  }
  const moduleOf = barrelModuleMap();
  for (const e of facts.engineExports) {
    if (e.kind === 'type') continue;
    const id = `FN-${kindForExport(e.name, moduleOf(e.name) ?? '') === 'query' ? 'QRY' : kindForExport(e.name, moduleOf(e.name) ?? '') === 'config' ? 'CFG' : kindForExport(e.name, moduleOf(e.name) ?? '') === 'lifecycle' ? 'LC' : 'UC'}-${e.name}`;
    const a = ann[id] ?? {};
    const module = moduleOf(e.name) ?? '';
    const area = ENGINE_AREA[module] ?? 'store-lifecycle';
    entries.push({
      id,
      area,
      kind: kindForExport(e.name, module),
      name: `engine.${e.name}`,
      userOutcome: a.userOutcome ?? '',
      entryPoint: { via: `import { ${e.name} } from 'src/engine' (the only public door)`, type: e.name },
      input: { shape: [], unverified: e.signature ? undefined : true },
      result: { ok: e.signature, errors: [] },
      preconditions: [],
      reads: [],
      writes: [],
      uiGuidance: a.uiGuidance,
      perf: a.perf,
      status: a.status ?? 'implemented',
      consumers: [],
      evidence: [barrelEvidence(e.name)],
      symbols: [e.name],
      refs: a.refs,
    });
    const owned = typeByOwner.get(e.name) ?? [];
    for (const t of owned) {
      const last = entries[entries.length - 1]!;
      last.symbols.push(t);
    }
  }
  // types with no function owner → one grouped entry
  const orphanTypes = typeByOwner.get('__types__') ?? [];
  if (orphanTypes.length > 0) {
    const ta = ann['FN-UC-engine-types'] ?? {};
    entries.push({
      id: 'FN-UC-engine-types',
      area: 'store-lifecycle',
      kind: 'use-case',
      name: 'engine type exports (no function owner)',
      userOutcome: ta.userOutcome ?? 'Typed shapes the UI keeps typed across the barrel boundary.',
      entryPoint: { via: 'import type { … } from src/engine' },
      result: { ok: orphanTypes.join(', '), errors: [] },
      uiGuidance: ta.uiGuidance,
      status: 'implemented',
      consumers: [],
      evidence: [barrelEvidence(orphanTypes[0] ?? 'QuilStore')],
      symbols: orphanTypes,
    });
  }

  return { ...header, generator: header.generator, entries: entries.sort((x, y) => x.id.localeCompare(y.id)) };
}

// --- source helpers ---------------------------------------------------------

function scanRaiseSites(): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  const files = ['src/core/apply.ts', 'src/core/generation.ts', 'src/core/contradictions.ts', 'src/engine/store.ts', 'src/core/validate.ts', 'src/core/spec-ops.ts', 'src/core/decisions/index.ts'];
  for (const f of files) {
    const p = path.join(ROOT, f);
    let src: string;
    try {
      src = fs.readFileSync(p, 'utf8');
    } catch {
      continue;
    }
    const lines = src.split('\n');
    lines.forEach((l, i) => {
      const m = /code:\s*'([A-Z_]+)'/.exec(l);
      if (m && m[1]) (map[m[1]] ??= []).push(`${f}:${i + 1}`);
    });
  }
  return map;
}

function errorCodesEvidence(): string {
  const src = fs.readFileSync(path.join(ROOT, 'src/core/commands.ts'), 'utf8');
  const lines = src.split('\n');
  const s = lines.findIndex((l) => /^export const commandErrorCodes = \[/.test(l));
  for (let i = s + 1; i < lines.length; i++) if (/^\] as const/.test(lines[i] ?? '')) return `src/core/commands.ts:${s + 1}-${i + 1}`;
  return 'src/core/commands.ts:36-60';
}

function boundsEvidence(): string {
  const src = fs.readFileSync(path.join(ROOT, 'src/core/state.ts'), 'utf8');
  const lines = src.split('\n');
  const s = lines.findIndex((l) => /^export const bounds = \{/.test(l));
  for (let i = s + 1; i < lines.length; i++) if (/^\}/.test(lines[i] ?? '')) return `src/core/state.ts:${s + 1}-${i + 1}`;
  return 'src/core/state.ts:156-160';
}

function barrelModuleMap(): (name: string) => string | null {
  const src = fs.readFileSync(path.join(ROOT, 'src/engine/index.ts'), 'utf8');
  const map = new Map<string, string>();
  for (const m of src.matchAll(/import\s*\{([^}]*)\}\s*from\s*'\.\/([\w-]+)'/g)) {
    for (const part of (m[1] ?? '').split(',')) {
      const nm = part.trim().split(/\s+as\s+/).pop()!.trim();
      if (nm && m[2]) map.set(nm, m[2]);
    }
  }
  for (const m of src.matchAll(/export\s*(?:type\s+)?\{([^}]*)\}\s*from\s*'\.\/([\w-]+)'/g)) {
    for (const part of (m[1] ?? '').split(',')) {
      const nm = part.trim().split(/\s+as\s+/).pop()!.trim();
      if (nm && m[2]) map.set(nm, m[2]);
    }
  }
  return (name: string) => map.get(name) ?? null;
}

function barrelEvidence(name: string): string {
  const src = fs.readFileSync(path.join(ROOT, 'src/engine/index.ts'), 'utf8');
  const lines = src.split('\n');
  const i = lines.findIndex((l) => new RegExp(`\\b${name}\\b`).test(l));
  if (i === -1) return 'src/engine/index.ts:1-5';
  return `src/engine/index.ts:${i + 1}-${i + 1}`;
}
