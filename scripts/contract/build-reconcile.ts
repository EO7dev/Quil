import * as fs from 'node:fs';
import ts from 'typescript';
import { assertContractDirectory } from './directories';
import { sourceNames, readSource } from '../source-files';
// CONTRACT-EXTRACT-001 — reconcile needs ↔ capabilities, run detectors
// D1–D11, apply the curated pass, and emit UNRESOLVED + RESOLVED.
// Deterministic: detector order is fixed, ids stay tied to their detector.
// The curated pass (annotations/reconciliation.json) may dismiss an auto
// issue (moves to RESOLVED as CLOSED with the reason — the world stays
// closed), mark it verified, or add fully-curated issues.

import type { ContractHeader, FnEntry, UiEntry, UnresolvedIssue, ResolvedEntry, IssueType, Severity, IssueOwner } from './types';
import type { FunctionalityFacts } from './extract-facts';
import type { UiFacts } from './extract-ui';
import type { IssueAnnotation } from './annotations';

interface DraftIssue {
  id: string;
  type: IssueType;
  severity: Severity;
  owner: IssueOwner;
  title: string;
  detail: string;
  ui?: string[];
  fn?: string[];
  evidence?: { ui?: string[]; logic?: string[]; spec?: string[] };
  sites?: string[];
  needs?: string[];
  options: { label: string; tradeoff: string }[];
  recommended: string;
  acceptance: string;
  blocks?: string[];
  source: 'auto' | 'curated';
}

export function buildReconciliation(
  facts: FunctionalityFacts,
  uiFacts: UiFacts,
  functionality: { entries: FnEntry[] },
  ui: { entries: UiEntry[] },
  annRec: Record<string, IssueAnnotation>,
  header: ContractHeader,
): { unresolved: { contractVersion: string; sourceCommit: string; engineApiHash: string; generator: string; issues: UnresolvedIssue[] }; resolved: { contractVersion: string; sourceCommit: string; engineApiHash: string; generator: string; entries: ResolvedEntry[] } } {
  const fnBySymbolKey = new Map<string, FnEntry>();
  for (const e of functionality.entries) fnBySymbolKey.set(e.id, e);
  const fnByEntryPoint = new Map<string, FnEntry>();
  for (const e of functionality.entries) if (e.entryPoint?.type) fnByEntryPoint.set(`${e.kind}:${e.entryPoint.type}`, e);

  // join needs ↔ FN by (kind, key); fill satisfiedBy
  const needsCovered = new Map<string, string>(); // uiId -> FN
  for (const u of ui.entries) {
    for (const n of u.needs) {
      if (n.kind === 'command') n.satisfiedBy = fnByEntryPoint.get(`command:${n.key}`)?.id ?? null;
      else if (n.kind === 'engine-call') n.satisfiedBy = functionality.entries.find((e) => e.symbols.includes(n.key) && e.kind !== 'command' && e.kind !== 'state')?.id ?? null;
      else if (n.kind === 'slice') n.satisfiedBy = fnByEntryPoint.get(`state:${n.key.replace(/^controller\./, '')}`)?.id ?? (n.key.startsWith('controller.') ? 'FN-LC-controller' : null);
      else if (n.kind === 'error') n.satisfiedBy = 'FN-EVT-apply-error-surface';
      if (n.satisfiedBy) needsCovered.set(n.id, n.satisfiedBy);
    }
  }
  // reverse index: consumers on FN
  const consumersByFn = new Map<string, string[]>();
  for (const u of ui.entries) {
    for (const n of u.needs) {
      if (!n.satisfiedBy) continue;
      const arr = consumersByFn.get(n.satisfiedBy) ?? [];
      if (!arr.includes(u.id)) arr.push(u.id);
      consumersByFn.set(n.satisfiedBy, arr);
    }
  }
  for (const e of functionality.entries) e.consumers = [...(consumersByFn.get(e.id) ?? [])].sort();

  // --- detectors (auto) -----------------------------------------------------
  const drafts: DraftIssue[] = [];
  const have = (arr: DraftIssue[], t: string) => arr.find((i) => i.title.startsWith(t));

  // D1: error codes whose apply-messages surface is not actually wired.
  // Mechanical: parse APPLY_MESSAGES[code].where, map to the surface kind, and
  // require a UI entry of that kind whose file reads commandError.
  const amSrc = readSource('src/app/workspace/apply-messages.ts');
  const whereByCode = new Map<string, string>();
  for (const m of amSrc.matchAll(/([A-Z_]+): \{\n    message: '([^']*)',\n    remedy: '([^']*)',\n    where: '([\w-]+)',/g)) whereByCode.set(m[1]!, m[4]!);
  const readers = ui.entries.filter((u) => u.errorsHandled.length > 0);
  const stripReaders = readers.filter((u) => /ActivityStrip/.test(u.file)).map((u) => u.id);
  const bannerReaders = readers.filter((u) => /StaleBanner|Lock|RecoveryScreen|Shell/.test(u.file)).map((u) => u.id);
  const inlineReaders = readers.filter((u) => !stripReaders.includes(u.id) && !bannerReaders.includes(u.id)).map((u) => u.id);
  const wiredByCode = new Map<string, string[]>();
  const unwiredCodes: string[] = [];
  for (const code of facts.errorCodes) {
    const where = whereByCode.get(code) ?? 'inline';
    const surfaces = where === 'activity-strip' ? stripReaders : where === 'banner' ? bannerReaders : inlineReaders;
    if (surfaces.length > 0) wiredByCode.set(code, surfaces);
    else unwiredCodes.push(code);
  }
  if (readers.length === 0) {
    drafts.push({
      id: 'U-011',
      type: 'UNHANDLED-ERROR', severity: 'major', owner: 'ui',
      title: 'D1: commandError is not rendered by any surface',
      detail: 'No UI component reads controller.commandError / describeApplyError. The exhaustive copy table in apply-messages.ts exists but is not wired into any surface, so command failures would be silent.',
      evidence: { logic: ['src/app/workspace/apply-messages.ts:1-40'], ui: ['src/app/workspace/controller.tsx:70-90'] },
      fn: facts.errorCodes.map((c) => `FN-ERR-${c}`),
      options: [
        { label: 'Wire the activity-strip row to controller.commandError', tradeoff: 'global feedback for every failure; smallest change' },
        { label: 'Wire per-surface inline rendering', tradeoff: 'better UX, more components to touch' },
      ],
      recommended: 'Wire the activity-strip row first (it already exists as a designed surface), then add inline handling on the highest-traffic surfaces.',
      acceptance: 'contract:check rule D1: at least one UI entry has errorsHandled non-empty and its file cites commandError.',
      source: 'auto',
    });
  } else if (unwiredCodes.length > 0) {
    drafts.push({
      id: 'U-007',
      type: 'UNHANDLED-ERROR', severity: 'major', owner: 'ui',
      title: 'D1: error codes whose copy surface is not wired',
      detail: `These codes render on a surface kind that does not read controller.commandError today: ${unwiredCodes.join(', ')}.`,
      fn: unwiredCodes.map((c) => `FN-ERR-${c}`),
      evidence: { logic: ['src/app/workspace/apply-messages.ts:1-40'], ui: ['src/app/workspace/controller.tsx:70-90'] },
      options: [{ label: 'Render on the intended surface', tradeoff: 'matches the designed UX' }, { label: 'Re-route to the activity strip', tradeoff: 'quick, but generic feedback' }],
      recommended: 'Render on the intended surface (inline codes need inline handling).',
      acceptance: 'contract:check rule D1: every FN-ERR code has a wired surface or appears here.',
      source: 'auto',
    });
  }

  // D2: commands never dispatched by UI or engine use cases
  const dispatchedTypes = new Set<string>();
  for (const u of ui.entries) for (const d of u.dispatches) if (d.type) dispatchedTypes.add(d.type);
  const engineDispatched = scanEngineDispatchTypes();
  const orphanCommands = facts.commands.filter((c) => !dispatchedTypes.has(c.type)).map((c) => c.type);
  const engineOnly = orphanCommands.filter((t) => engineDispatched.has(t));
  if (orphanCommands.length > 0) {
    drafts.push({
      id: 'U-004',
      type: 'GAP-UI', severity: 'info', owner: 'ui',
      title: 'D2: command types never dispatched from the UI',
      detail: `These schema-union members have no dispatch site in src/app or src/pages: ${orphanCommands.join(', ')}.${engineOnly.length ? ` Of these, engine use cases dispatch (engine-internal): ${engineOnly.join(', ')}.` : ''}`,
      fn: orphanCommands.map((t) => `FN-CMD-${t}`),
      sites: orphanCommands.map((t) => `FN-CMD-${t}`),
      evidence: { logic: ['src/core/commands.ts'] },
      options: [{ label: 'Keep as engine-internal / reserved', tradeoff: 'no UI work now, dead schema surface remains' }, { label: 'Add a UI affordance', tradeoff: 'only worth it for user-facing commands' }],
      recommended: 'Classify each: engine-internal (fine) vs user-facing (GAP-UI for the UI owner).',
      acceptance: 'contract:check rule D2: every FN-CMD id has ≥1 consumer or is listed here.',
      source: 'auto',
    });
  }

  // D3: unmet needs
  const unmet = ui.entries.flatMap((u) => u.needs.filter((n) => !n.satisfiedBy).map((n) => ({ u: u.id, n })));
  if (unmet.length > 0) {
    drafts.push({
      id: 'U-012',
      type: 'GAP-LOGIC', severity: 'major', owner: 'logic',
      title: 'D3: UI needs with no matching engine capability',
      detail: `Needs satisfiedBy=null: ${unmet.map((x) => `${x.n.id} (${x.n.kind} ${x.n.key})`).join(', ')}.`,
      ui: [...new Set(unmet.map((x) => x.u))],
      needs: unmet.map((x) => x.n.id),
      evidence: { ui: [...new Set(unmet.map((x) => `src/${x.u.replace('UI-', '')}.tsx`))] },
      options: [{ label: 'Add the capability to the engine barrel', tradeoff: 'contract change — both owners approve' }, { label: 'Drop the UI demand', tradeoff: 'may lose behaviour' }],
      recommended: 'Triage per need; contract-change workflow per docs/COLLABORATION.md.',
      acceptance: 'contract:check rule D3: every need has satisfiedBy or is referenced here.',
      source: 'auto',
    });
  }

  // D4: schema mismatches at dispatch sites
  const mismatches = ui.entries.flatMap((u) => u.dispatches.filter((d) => d.staticCheck === 'missing-keys' || d.staticCheck === 'unknown-keys').map((d) => ({ u: u.id, d })));
  if (mismatches.length > 0) {
    drafts.push({
      id: 'U-006',
      type: 'MISMATCH', severity: 'major', owner: 'both',
      title: 'D4: dispatch payload does not match the zod schema',
      detail: mismatches.map((x) => `${x.d.site} (${x.d.type}): ${x.d.staticCheck}${x.d.staticCheck === 'missing-keys' ? ` missing ${(x.d as { missing?: string[] }).missing?.join(',')}` : ''}${x.d.staticCheck === 'unknown-keys' ? ` unknown ${(x.d as { unknown?: string[] }).unknown?.join(',')}` : ''}`).join('; '),
      ui: [...new Set(mismatches.map((x) => x.u))],
      fn: [...new Set(mismatches.map((x) => `FN-CMD-${x.d.type}`))],
      evidence: { ui: mismatches.map((x) => x.d.site), logic: ['src/core/commands.ts'] },
      sites: mismatches.map((x) => x.d.site),
      options: [{ label: 'Fix the payload at the site', tradeoff: 'runtime failure today — this is a real bug' }, { label: 'Fix the schema', tradeoff: 'if the schema is wrong (both owners decide)' }],
      recommended: 'Fix the payload; schemas are the contract.',
      acceptance: 'contract:check rule D4: zero dispatch sites with missing/unknown keys.',
      source: 'auto',
    });
  }

  // D5: untyped boundary
  const castSites = ui.entries.flatMap((u) => u.dispatches.filter((d) => d.staticCheck === 'cast-bypass').map((d) => `${d.site} (${d.type ?? 'unknown'})`));
  if (castSites.length > 0) {
    drafts.push({
      id: 'U-008',
      type: 'UNTYPED-BOUNDARY', severity: 'major', owner: 'logic',
      title: 'D5: UI→engine boundary is runtime-only (as never casts at dispatch)',
      detail: `QuilStore.dispatch(command: unknown) plus payload casts bypass compile-time checking at ${castSites.length} sites. Recommendation: add typed command builders to the engine barrel (NOT implemented in this task).`,
      sites: castSites,
      fn: [...new Set(ui.entries.flatMap((u) => u.dispatches.filter((d) => d.staticCheck === 'cast-bypass' && d.type && d.type !== 'unknown').map((d) => `FN-CMD-${d.type}`)))].sort(),
      ui: [...new Set(castSites.map((s) => s.split(':')[0]).map((f) => ui.entries.find((u) => u.file === f)?.id).filter((x): x is string => !!x))],
      evidence: { logic: ['src/engine/store.ts:164-166'], ui: castSites.slice(0, 5) },
      options: [
        { label: 'Typed builders exported from engine (e.g. engine.cmd.setProperty(...))', tradeoff: 'best safety; contract change; touches many call sites' },
        { label: 'Overload dispatch with a Command union type', tradeoff: 'smaller change; UI still hand-builds payloads' },
        { label: 'Keep runtime-only validation', tradeoff: 'no work; errors surface only at dispatch time' },
      ],
      recommended: 'Typed command builders in engine (contract change first).',
      acceptance: 'contract:check rule D5: zero cast-bypass dispatch sites, or the issue is agreed with a dated plan.',
      source: 'auto',
    });
  }

  // D6: engine capabilities with no consumer
  const dead = functionality.entries.filter((e) => (e.consumers ?? []).length === 0 && (e.kind === 'use-case' || e.kind === 'query' || e.kind === 'config' || e.kind === 'lifecycle' || e.kind === 'event')).map((e) => e.id);
  if (dead.length > 0) {
    drafts.push({
      id: 'U-005',
      type: 'GAP-UI', severity: 'info', owner: 'both',
      title: 'D6: engine barrel exports with no UI consumer',
      detail: `Exports (or grouped entries) nothing in src/app / src/pages consumes: ${dead.join(', ')}.`,
      fn: dead,
      evidence: { logic: ['src/engine/index.ts'] },
      options: [{ label: 'Remove from the barrel', tradeoff: 'smaller public API; breaks future planned use' }, { label: 'Keep as contract-approved API', tradeoff: 'docs must say why' }],
      recommended: 'Keep only contract-approved exports; annotate each in the reconciliation notes.',
      acceptance: 'contract:check rule D6: every FN id has a consumer or appears here.',
      source: 'auto',
    });
  }

  // D7: UI imports from core beyond types
  const coreDebt = ui.entries.filter((u) => u.props.length >= 0 && u.ambient && !importsTypesOnly(u.file)).map((u) => u.file);
  const debtFiles = [...new Set(coreDebt)];
  if (debtFiles.length > 0) {
    drafts.push({
      id: 'U-001',
      type: 'DEBT', severity: 'minor', owner: 'ui',
      title: 'D7: UI files import from src/core beyond types',
      detail: `Files importing core symbols that are not type-only (lint allows types/schemas/pure reads; this flags the rest): ${debtFiles.join(', ')}.`,
      ui: debtFiles.map((f) => ui.entries.find((u) => u.file === f)?.id).filter((x): x is string => !!x),
      evidence: { ui: debtFiles },
      options: [{ label: 'Move the value into engine exports', tradeoff: 'grow the barrel' }, { label: 'Accept (schema imports are sanctioned)', tradeoff: 'keep layer rule as-is' }],
      recommended: 'Verify each import is a schema/type/pure read; move the rest behind the barrel.',
      acceptance: 'contract:check rule D7: list is empty or each file is classified as sanctioned.',
      source: 'auto',
    });
  }

  // D11: state slices + limits with no UI read; surfaces with no engine needs
  const unread = functionality.entries.filter((e) => (e.kind === 'state' || e.kind === 'limit') && (e.consumers ?? []).length === 0).map((e) => e.id);
  const noNeedSurfaces = ui.entries.filter((u) => u.needs.length === 0).map((u) => u.id);
  if (unread.length > 0 || noNeedSurfaces.length > 0) {
    drafts.push({
      id: 'U-003',
      type: 'GAP-UI', severity: 'info', owner: 'ui',
      title: 'D11: capabilities and surfaces with no engine-side link',
      detail: `State slices / bounds constants no selector reads: ${unread.join(', ') || 'none'}. Presentational or wrapper surfaces with no needs: ${noNeedSurfaces.join(', ') || 'none'}.`,
      fn: unread,
      ui: noNeedSurfaces,
      evidence: {
        logic: ['src/core/state.ts:124-155'],
        ui: ui.entries.filter((u) => noNeedSurfaces.includes(u.id)).map((u) => u.evidence[0] ?? u.file),
      },
      options: [{ label: 'Classify as internal / presentational', tradeoff: 'documents reality' }, { label: 'Expose to UI if a feature needs it', tradeoff: 'feature work' }],
      recommended: 'Classify in the annotation files (uiAccess for state; presentational surfaces need no capability).',
      acceptance: 'contract:check rule D11: every FN-STATE/FN-LIM id and every UI id has a consumer or appears here.',
      source: 'auto',
    });
  }

  // D10: doc drift — ARCHITECTURE.md export table vs barrel
  assertContractDirectory();
  const archSrc = fs.readFileSync('docs/ARCHITECTURE.md', 'utf8');
  const tableRows = [...archSrc.matchAll(/^\| `([^`]+)`/gm)].map((m) => m[1]!);
  const missingFromTable = facts.engineExports.filter((e) => e.kind !== 'type' && !tableRows.includes(e.name)).map((e) => e.name);
  if (missingFromTable.length > 0) {
    drafts.push({
      id: 'U-002',
      type: 'DRIFT', severity: 'minor', owner: 'logic',
      title: 'D10: docs/ARCHITECTURE.md engine API table lags the barrel',
      detail: `Barrel exports not listed in the API table: ${missingFromTable.join(', ')}.`,
      fn: missingFromTable.map((nm) => functionality.entries.find((e) => e.symbols.includes(nm))?.id ?? '').filter(Boolean),
      evidence: { logic: ['docs/ARCHITECTURE.md'], spec: ['docs/ARCHITECTURE.md §Engine public API'] },
      options: [{ label: 'Update the table', tradeoff: 'docs churn each barrel change' }, { label: 'Generate the table from the barrel', tradeoff: 'one-time change to the doc workflow' }],
      recommended: 'Update the table; consider generating it in a follow-up.',
      acceptance: 'contract:check rule D10: table lists every non-type barrel export.',
      source: 'auto',
    });
  }

  // --- apply curated pass ---------------------------------------------------
  const resolvedEntries: ResolvedEntry[] = [];
  const openIssues: UnresolvedIssue[] = [];

  // Closing a detector must never move another detector into its annotation slot.
  const autoIds = new Set<string>();
  const autoSorted = drafts.slice().sort((a, b) => a.id.localeCompare(b.id));
  for (const d of autoSorted) {
    const uId = d.id;
    autoIds.add(uId);
    // A past duplication fix cannot excuse a new invalid dispatch.
    const a = d.type === 'MISMATCH' ? undefined : annRec[uId];
    if (a?.dismiss) {
      resolvedEntries.push({
        id: 'R-TMP',
        type: 'CLOSED',
        closes: uId,
        verifiedBy: [`curated dismissal: ${a.dismiss}`],
        resolvedAt: header.sourceCommit,
        fn: d.fn,
        ui: d.ui,
      });
      continue;
    }
    if (a?.verifiedBy) {
      resolvedEntries.push({
        id: 'R-TMP',
        type: 'CLOSED',
        closes: uId,
        verifiedBy: a.verifiedBy,
        resolvedAt: header.sourceCommit,
        fn: d.fn,
        ui: d.ui,
      });
      continue;
    }
    openIssues.push({
      id: uId,
      type: (a?.type as IssueType) ?? d.type,
      severity: (a?.severity as Severity) ?? d.severity,
      owner: (a?.owner as IssueOwner) ?? d.owner,
      title: a?.title ?? d.title,
      detail: a?.detail ?? d.detail,
      ui: a?.ui ?? d.ui ?? [],
      fn: a?.fn ?? d.fn ?? [],
      evidence: a?.evidence ?? d.evidence ?? {},
      sites: a?.sites ?? d.sites,
      needs: a?.needs ?? d.needs ?? [],
      options: a?.options ?? d.options,
      recommended: a?.recommended ?? d.recommended,
      acceptance: a?.acceptance ?? d.acceptance,
      blocks: a?.blocks ?? d.blocks,
      status: a?.status ?? 'open',
      source: d.source,
      raisedAt: header.sourceCommit,
    });
  }

  const duplicateProof = annRec['U-006']?.verifiedBy;
  if (!mismatches.length && duplicateProof?.length) {
    resolvedEntries.push({
      id: 'R-TMP', type: 'CLOSED', closes: 'U-006', verifiedBy: duplicateProof,
      resolvedAt: header.sourceCommit, fn: ['FN-CMD-batch'], ui: ['UI-workspace-Inspector'],
    });
  }

  for (const [uId, v] of Object.entries(annRec)) {
    if (autoIds.has(uId) || !v.title) continue;
    openIssues.push({
      id: uId,
      type: (v.type as IssueType) ?? 'AMBIGUOUS',
      severity: (v.severity as Severity) ?? 'minor',
      owner: (v.owner as IssueOwner) ?? 'both',
      title: v.title,
      detail: v.detail ?? '',
      ui: v.ui ?? [],
      fn: v.fn ?? [],
      evidence: v.evidence ?? {},
      sites: v.sites,
      needs: v.needs ?? [],
      options: v.options ?? [],
      recommended: v.recommended ?? '',
      acceptance: v.acceptance ?? '',
      blocks: v.blocks,
      status: v.status ?? 'open',
      source: 'curated',
      raisedAt: header.sourceCommit,
    });
  }

  // MATCHED entries: every satisfied need pair with static proof or non-command kind
  const matchedPairs = new Set<string>();
  for (const u of ui.entries) {
    for (const n of u.needs) {
      if (!n.satisfiedBy) continue;
      if (n.kind === 'command') {
        const dispatches = u.dispatches.filter((d) => d.type === n.key);
        const allOk = dispatches.length > 0 && dispatches.every((d) => d.staticCheck === 'ok');
        if (!allOk) continue; // cast/dynamic sites stay unmatched (issue covers them)
      }
      const pairKey = `${u.id}|${n.satisfiedBy}`;
      if (matchedPairs.has(pairKey)) continue;
      matchedPairs.add(pairKey);
      resolvedEntries.push({
        id: `R-${String(resolvedEntries.length + 1).padStart(3, '0')}`,
        type: 'MATCHED',
        ui: [u.id],
        fn: [n.satisfiedBy],
        closes: null,
        verifiedBy: [
          n.kind === 'command' ? 'static: dispatch payload keys ⊆ zod schema keys' : 'static: symbol consumed via the engine barrel',
          ...(readers.length > 0 ? ['wiring: surface renders commandError via apply-messages'] : []),
        ],
        resolvedAt: header.sourceCommit,
      });
    }
  }

  // error-catalog MATCHED entries: wired codes are verified by the exhaustive
  // table + a surface of the right kind reading commandError.
  for (const code of [...wiredByCode.keys()].sort()) {
    resolvedEntries.push({
      id: 'R-TMP',
      type: 'MATCHED',
      ui: wiredByCode.get(code) ?? [],
      fn: [`FN-ERR-${code}`],
      closes: null,
      verifiedBy: ['static: APPLY_MESSAGES table is exhaustive over CommandErrorCode (compile-time Record)', 'wiring: surface of the intended kind reads controller.commandError'],
      resolvedAt: header.sourceCommit,
    });
  }

  // stable sort + renumber RESOLVED
  resolvedEntries.sort((a, b) => (a.type + (a.ui?.join(',') ?? '') + (a.fn?.join(',') ?? '')).localeCompare(b.type + (b.ui?.join(',') ?? '') + (b.fn?.join(',') ?? '')));
  resolvedEntries.forEach((r, i) => {
    r.id = `R-${String(i + 1).padStart(3, '0')}`;
  });
  openIssues.sort((a, b) => a.id.localeCompare(b.id));

  void have;
  void uiFacts;
  return {
    unresolved: { ...header, issues: openIssues },
    resolved: { ...header, entries: resolvedEntries },
  };
}

// --- helpers ---------------------------------------------------------------

function scanEngineDispatchTypes(): Set<string> {
  const types = new Set<string>();
  for (const file of sourceNames) {
    if (!file.startsWith('src/engine/') || !/\.tsx?$/.test(file)) continue;
    for (const [, type] of readSource(file).matchAll(/type:\s*'([a-z_]+)'/g)) {
      if (type) types.add(type);
    }
  }
  return types;
}

function importsTypesOnly(file: string): boolean {
  const source = ts.createSourceFile(file, readSource(file), ts.ScriptTarget.Latest);
  for (const node of source.statements) {
    if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
    if (!node.moduleSpecifier.text.split('/').includes('core') || node.importClause?.isTypeOnly) continue;
    const bindings = node.importClause?.namedBindings;
    if (!bindings || !ts.isNamedImports(bindings)) continue;
    for (const item of bindings.elements) {
      const name = (item.propertyName ?? item.name).text;
      if (!item.isTypeOnly && !/(Schema|bounds|commandErrorCodes|factTopics)/.test(name)) return false;
    }
  }
  return true;
}
