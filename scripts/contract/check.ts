// CONTRACT-EXTRACT-001 — checker. Recomputes mechanical facts, then
// validates the committed artifacts: header freshness, schema/enum values,
// evidence anchors (S3), ID rules, curation completeness, redaction,
// coverage (S2), closed-world reconciliation (S5), actionability (S6).
// Drift (S4) is checked by regenerating in memory and comparing bytes.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  FunctionalityArtifact,
  ResolvedArtifact,
  UiPropsArtifact,
  UnresolvedArtifact,
} from './types';
import { CURATED_GUIDANCE_KINDS, CURATED_REQUIRED_FN } from './types';
import { isFnId, isIssueId, isResolvedId, isUiId } from './ids';

// `import.meta.dirname` needs Node >= 20.11; derive the path from
// `import.meta.url` so the contract kit also runs on Node 18.
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const DOCS = path.join(ROOT, 'docs/contract');

export interface CheckIssue {
  code: string;
  message: string;
}

export interface MechanicalFacts {
  commandTypes: string[];
  errorCodes: string[];
  stateFields: string[];
  engineExports: string[];
  uiIds: { id: string; file: string; symbol: string }[];
  commandRequiredKeys: Record<string, string[]>;
  engineApiHash: string;
  sourceCommit: string;
}

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------

export function parseAnchor(anchor: string): { file: string; start: number; end: number } | null {
  const m = /^(.+?):(\d+)-(\d+)$/.exec(anchor);
  if (!m) return null;
  return { file: m[1]!, start: Number(m[2]!), end: Number(m[3]!) };
}

function checkEvidence(entryId: string, anchors: string[], symbols: string[], out: CheckIssue[]): void {
  if (!anchors || anchors.length === 0) {
    out.push({ code: 'EVIDENCE_MISSING', message: `${entryId}: no evidence anchor` });
    return;
  }
  for (const anchor of anchors) {
    const a = parseAnchor(anchor);
    if (!a) {
      out.push({ code: 'EVIDENCE_FORMAT', message: `${entryId}: bad anchor "${anchor}" (expected path:Lstart-Lend)` });
      continue;
    }
    const abs = path.join(ROOT, a.file);
    if (!fs.existsSync(abs)) {
      out.push({ code: 'EVIDENCE_NO_FILE', message: `${entryId}: ${a.file} does not exist` });
      continue;
    }
    const lines = fs.readFileSync(abs, 'utf8').split('\n');
    if (a.start < 1 || a.end < a.start || a.end > lines.length) {
      out.push({ code: 'EVIDENCE_BOUNDS', message: `${entryId}: ${anchor} out of bounds (file has ${lines.length} lines)` });
      continue;
    }
    const text = lines.slice(a.start - 1, a.end).join('\n');
    if (symbols.length > 0 && !symbols.some((s) => text.includes(s))) {
      out.push({ code: 'EVIDENCE_SYMBOL', message: `${entryId}: none of [${symbols.join(', ')}] appears in ${anchor}` });
    }
  }
}

const SECRET_PATTERNS: [RegExp, string][] = [
  [/sk-[A-Za-z0-9]{12,}/, 'sk- API-key shape'],
  [/AKIA[0-9A-Z]{12,}/, 'AWS key id shape'],
  [/\b(?![0-9a-f]{40,64}\b)[A-Za-z0-9+/]{40,}={0,2}\b/, 'long base64 blob'],
  [/github_pat_[A-Za-z0-9_]{20,}/, 'GitHub PAT shape'],
];

function collectStrings(v: unknown, out: string[]): void {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) for (const x of v) collectStrings(x, out);
  else if (v && typeof v === 'object') for (const x of Object.values(v as Record<string, unknown>)) collectStrings(x, out);
}

export function redactionScan(value: unknown, where: string, out: CheckIssue[]): void {
  const strings: string[] = [];
  collectStrings(value, strings);
  for (const s of strings) {
    for (const [re, label] of SECRET_PATTERNS) {
      if (re.test(s)) out.push({ code: 'REDACTION', message: `${where}: possible secret (${label}) in "${s.slice(0, 24)}…"` });
    }
  }
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

const FN_STATUSES = ['implemented', 'partial', 'mock-only', 'stub', 'planned'];
const UI_STATUSES = ['implemented', 'partial', 'planned'];
const FN_KINDS = ['command', 'query', 'use-case', 'lifecycle', 'config', 'event', 'error-catalog', 'limit', 'state'];
const UI_KINDS = ['surface', 'presentational', 'primitive', 'hook'];
const ISSUE_TYPES = ['GAP-LOGIC', 'GAP-UI', 'MISMATCH', 'UNHANDLED-ERROR', 'UNTYPED-BOUNDARY', 'AMBIGUOUS', 'DRIFT', 'DEBT'];
const SEVERITIES = ['blocker', 'major', 'minor', 'info'];
const OWNERS = ['logic', 'ui', 'both', 'product'];
const STATIC_CHECKS = ['ok', 'missing-keys', 'unknown-keys', 'dynamic', 'cast-bypass'];

export function checkAll(facts: MechanicalFacts, artifacts: {
  functionality: FunctionalityArtifact;
  ui: UiPropsArtifact;
  unresolved: UnresolvedArtifact;
  resolved: ResolvedArtifact;
}, annotations: { functionality: Record<string, Record<string, unknown>>; ui: Record<string, Record<string, unknown>>; reconciliation: Record<string, Record<string, unknown>> }): CheckIssue[] {
  const out: CheckIssue[] = [];
  const { functionality, ui, unresolved, resolved } = artifacts;

  // --- headers ---
  const headers = [functionality, ui, unresolved, resolved] as { sourceCommit?: string; engineApiHash?: string; contractVersion?: string }[];
  for (const [i, h] of headers.entries()) {
    const name = ['functionality', 'ui', 'unresolved', 'resolved'][i];
    if (!h.contractVersion) out.push({ code: 'HEADER', message: `${name}: missing contractVersion` });
    if (h.sourceCommit !== facts.sourceCommit) out.push({ code: 'HEADER_COMMIT', message: `${name}: sourceCommit ${h.sourceCommit} ≠ HEAD ${facts.sourceCommit}` });
    if (h.engineApiHash !== facts.engineApiHash) out.push({ code: 'HEADER_APIHASH', message: `${name}: engineApiHash stale — engine/index.ts changed; regenerate` });
  }

  const fnIds = new Set<string>();
  const uiIds = new Set<string>();
  for (const e of functionality.entries) {
    if (fnIds.has(e.id)) out.push({ code: 'ID_DUP', message: `duplicate FN id ${e.id}` });
    if (!isFnId(e.id)) out.push({ code: 'ID_FORMAT', message: `bad FN id ${e.id}` });
    fnIds.add(e.id);
    if (!FN_KINDS.includes(e.kind)) out.push({ code: 'SCHEMA', message: `${e.id}: bad kind ${e.kind}` });
    if (!FN_STATUSES.includes(e.status)) out.push({ code: 'SCHEMA', message: `${e.id}: bad status ${e.status}` });
    if (e.status === 'planned' && !e.plannedSource) out.push({ code: 'PLANNED_SOURCE', message: `${e.id}: planned without plannedSource` });
    if (e.status !== 'planned' && e.plannedSource) out.push({ code: 'PLANNED_SOURCE', message: `${e.id}: plannedSource set but status=${e.status}` });
    checkEvidence(e.id, e.evidence, e.symbols ?? [], out);
  }
  for (const e of ui.entries) {
    if (uiIds.has(e.id)) out.push({ code: 'ID_DUP', message: `duplicate UI id ${e.id}` });
    if (!isUiId(e.id)) out.push({ code: 'ID_FORMAT', message: `bad UI id ${e.id}` });
    uiIds.add(e.id);
    if (!UI_KINDS.includes(e.kind)) out.push({ code: 'SCHEMA', message: `${e.id}: bad kind ${e.kind}` });
    if (!UI_STATUSES.includes(e.status)) out.push({ code: 'SCHEMA', message: `${e.id}: bad status ${e.status}` });
    if (e.status === 'planned' && !e.plannedSource) out.push({ code: 'PLANNED_SOURCE', message: `${e.id}: planned without plannedSource` });
    for (const d of e.dispatches) if (!STATIC_CHECKS.includes(d.staticCheck)) out.push({ code: 'SCHEMA', message: `${e.id}: bad staticCheck ${d.staticCheck}` });
    for (const n of e.needs) {
      if (!n.satisfiedBy) continue;
      if (!fnIds.has(n.satisfiedBy)) out.push({ code: 'REF_DANGLING', message: `${n.id}: satisfiedBy ${n.satisfiedBy} is not a FN entry` });
      if (n.satisfiedBy.startsWith('FN-')) void 0;
    }
    checkEvidence(e.id, e.evidence, e.symbols ?? [], out);
  }

  // --- curation ---
  for (const e of functionality.entries) {
    if (CURATED_REQUIRED_FN.length > 0 && (!e.userOutcome || e.userOutcome.trim().length === 0)) {
      out.push({ code: 'CURATION_MISSING', message: `${e.id}: missing curated userOutcome` });
    }
    if ((CURATED_GUIDANCE_KINDS as readonly string[]).includes(e.kind) && !e.uiGuidance) {
      out.push({ code: 'CURATION_MISSING', message: `${e.id}: missing curated uiGuidance` });
    }
  }
  for (const e of ui.entries) {
    if (!e.purpose || e.purpose.trim().length === 0) out.push({ code: 'CURATION_MISSING', message: `${e.id}: missing curated purpose` });
    if (!e.states || e.states.length === 0) out.push({ code: 'CURATION_MISSING', message: `${e.id}: missing curated states` });
  }

  // --- annotations point at something ---
  const annFiles = [
    ['functionality', annotations.functionality, fnIds, isFnId],
    ['ui', annotations.ui, uiIds, isUiId],
  ] as const;
  for (const [name, ann, ids] of annFiles) {
    for (const key of Object.keys(ann)) {
      const bare = name === 'functionality' ? key : key;
      if (!ids.has(bare)) out.push({ code: 'ANNOTATION_DANGLING', message: `annotations/${name}.json: "${key}" points at no entry` });
    }
  }
  for (const key of Object.keys(annotations.reconciliation)) {
    if (!isIssueId(key) && !isResolvedId(key)) {
      out.push({ code: 'ANNOTATION_FORMAT', message: `annotations/reconciliation.json: "${key}" is not a U-/R- id` });
    }
  }

  // --- issue ids, refs, enums ---
  const issueIds = new Set<string>();
  const resolvedIds = new Set<string>();
  for (const i of unresolved.issues) {
    if (issueIds.has(i.id)) out.push({ code: 'ID_DUP', message: `duplicate issue id ${i.id}` });
    if (!isIssueId(i.id)) out.push({ code: 'ID_FORMAT', message: `bad issue id ${i.id}` });
    issueIds.add(i.id);
    if (!ISSUE_TYPES.includes(i.type)) out.push({ code: 'SCHEMA', message: `${i.id}: bad type ${i.type}` });
    if (!SEVERITIES.includes(i.severity)) out.push({ code: 'SCHEMA', message: `${i.id}: bad severity ${i.severity}` });
    if (!OWNERS.includes(i.owner)) out.push({ code: 'SCHEMA', message: `${i.id}: bad owner ${i.owner}` });
    if (!i.options || i.options.length === 0) out.push({ code: 'ACTIONABILITY', message: `${i.id}: no options` });
    if (!i.acceptance || i.acceptance.trim().length === 0) out.push({ code: 'ACTIONABILITY', message: `${i.id}: no acceptance` });
    if (!i.recommended) out.push({ code: 'ACTIONABILITY', message: `${i.id}: no recommended option` });
    for (const u of i.ui ?? []) if (!uiIds.has(u)) out.push({ code: 'REF_DANGLING', message: `${i.id}: ui ref ${u} unknown` });
    for (const f of i.fn ?? []) if (!fnIds.has(f)) out.push({ code: 'REF_DANGLING', message: `${i.id}: fn ref ${f} unknown` });
    for (const b of i.blocks ?? []) if (!issueIds.has(b) && !resolvedIds.has(b)) out.push({ code: 'REF_DANGLING', message: `${i.id}: blocks ${b} unknown` });
    // both-side evidence where both sides exist
    if ((i.ui ?? []).length > 0 && (i.fn ?? []).length > 0) {
      const ev = i.evidence ?? {};
      if (!(ev.ui ?? []).length) out.push({ code: 'ACTIONABILITY', message: `${i.id}: references UI and FN but has no ui-side evidence` });
      if (!(ev.logic ?? []).length) out.push({ code: 'ACTIONABILITY', message: `${i.id}: references UI and FN but has no logic-side evidence` });
    }
  }
  for (const r of resolved.entries) {
    if (resolvedIds.has(r.id)) out.push({ code: 'ID_DUP', message: `duplicate resolved id ${r.id}` });
    if (!isResolvedId(r.id)) out.push({ code: 'ID_FORMAT', message: `bad resolved id ${r.id}` });
    resolvedIds.add(r.id);
    if (r.type === 'CLOSED' && !r.closes) out.push({ code: 'SCHEMA', message: `${r.id}: CLOSED without closes` });
    if (r.type === 'MATCHED' && r.closes) out.push({ code: 'SCHEMA', message: `${r.id}: MATCHED must not close an issue` });
    if (r.type === 'MATCHED' && (!r.verifiedBy || r.verifiedBy.length === 0)) out.push({ code: 'MATCHED_PROOF', message: `${r.id}: MATCHED without verifiedBy` });
    if (r.type === 'MATCHED' && ((r.ui ?? []).length === 0 || (r.fn ?? []).length === 0)) out.push({ code: 'MATCHED_PROOF', message: `${r.id}: MATCHED needs both ui and fn sides` });
    for (const u of r.ui ?? []) if (!uiIds.has(u)) out.push({ code: 'REF_DANGLING', message: `${r.id}: ui ref ${u} unknown` });
    for (const f of r.fn ?? []) if (!fnIds.has(f)) out.push({ code: 'REF_DANGLING', message: `${r.id}: fn ref ${f} unknown` });
    if (r.closes) {
      // closes targets a retired (dismissed/verified) issue id — it is recorded
      // here exactly because it no longer appears in UNRESOLVED. Ids are
      // permanent: the U-id must be well-formed but never reused.
      if (!isIssueId(r.closes)) out.push({ code: 'ID_FORMAT', message: `${r.id}: closes ${r.closes} is not a U- id` });
      if (issueIds.has(r.closes)) out.push({ code: 'ID_OVERLAP', message: `${r.id}: closes ${r.closes} but that id is still open in UNRESOLVED` });
    }
  }

  // --- coverage (S2) — active once the respective artifact has content (Phase 2+) ---
  if (functionality.entries.length > 0) {
  const fnCommandIds = new Set(functionality.entries.filter((e) => e.kind === 'command').map((e) => e.entryPoint?.type ?? ''));
  for (const t of facts.commandTypes) if (!fnCommandIds.has(t)) out.push({ code: 'COVERAGE_CMD', message: `command type "${t}" has no FN-command entry` });
  const fnErrorIds = new Set(functionality.entries.filter((e) => e.kind === 'error-catalog').map((e) => e.entryPoint?.type ?? ''));
  for (const c of facts.errorCodes) if (!fnErrorIds.has(c)) out.push({ code: 'COVERAGE_ERR', message: `error code "${c}" has no FN-error-catalog entry` });
  const fnStateIds = new Set(functionality.entries.filter((e) => e.kind === 'state').map((e) => e.entryPoint?.type ?? ''));
  for (const f of facts.stateFields) if (!fnStateIds.has(f)) out.push({ code: 'COVERAGE_STATE', message: `ProjectState field "${f}" has no FN-state entry` });
  const fnEngineIds = new Set(functionality.entries.flatMap((e) => (e.kind === 'use-case' || e.kind === 'query' || e.kind === 'config' || e.kind === 'event' || e.kind === 'lifecycle' ? e.symbols ?? [] : [])));
  for (const x of facts.engineExports) if (!fnEngineIds.has(x)) out.push({ code: 'COVERAGE_ENGINE', message: `engine export "${x}" is not covered by any FN entry` });
  for (const c of facts.uiIds) if (!uiIds.has(c.id)) out.push({ code: 'COVERAGE_UI', message: `component ${c.symbol} (${c.file}) has no UI entry` });
  }

  // --- closed world (S5) — active once reconciliation has content (Phase 4+) ---
  if (functionality.entries.length > 0 || ui.entries.length > 0) {
  const openIssue = new Set(unresolved.issues.filter((i) => i.status !== 'verified').map((i) => i.id));
  const coveredFn = new Set<string>();
  const coveredUi = new Set<string>();
  for (const r of resolved.entries) {
    for (const f of r.fn ?? []) coveredFn.add(f);
    for (const u of r.ui ?? []) coveredUi.add(u);
  }
  for (const i of unresolved.issues) {
    if (!openIssue.has(i.id)) continue;
    for (const f of i.fn ?? []) coveredFn.add(f);
    for (const u of i.ui ?? []) coveredUi.add(u);
  }
  for (const e of functionality.entries) {
    if (!coveredFn.has(e.id)) out.push({ code: 'CLOSED_WORLD', message: `capability ${e.id} is in neither RESOLVED nor an open UNRESOLVED entry` });
  }
  const satisfiedNeeds = new Set<string>();
  for (const e of ui.entries) {
    if (e.needs.length === 0 && !coveredUi.has(e.id) && e.status !== 'planned') {
      out.push({ code: 'CLOSED_WORLD', message: `surface ${e.id} has no needs and no reconciliation coverage` });
    }
    for (const n of e.needs) {
      if (n.satisfiedBy) satisfiedNeeds.add(n.id);
      else {
        const refd = unresolved.issues.some((i) => openIssue.has(i.id) && (i as unknown as { needs?: string[] }).needs?.includes(n.id));
        if (!refd) out.push({ code: 'CLOSED_WORLD', message: `need ${n.id} (unmet) is not referenced by an open UNRESOLVED entry` });
      }
    }
  }
  for (const r of resolved.entries) {
    if (r.type !== 'MATCHED') continue;
    for (const u of r.ui ?? []) {
      const entry = ui.entries.find((x) => x.id === u);
      if (!entry) continue;
      for (const n of entry.needs) if (n.satisfiedBy) satisfiedNeeds.add(n.id);
    }
  }
  void satisfiedNeeds;

  }
  // --- redaction over everything ---
  redactionScan(functionality, 'QUIL_FUNCTIONALITY', out);
  redactionScan(ui, 'QUIL_UI_PROPS', out);
  redactionScan(unresolved, 'QUIL_UNRESOLVED', out);
  redactionScan(resolved, 'QUIL_RESOLVED', out);

  return out;
}
