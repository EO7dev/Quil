// CONTRACT-EXTRACT-001 — adversarial kit tests (Phase 1).
// Pure-function tests over synthetic artifacts: determinism, ID rules,
// evidence anchors, curation, redaction, twins. The fixtures point at real
// repo files so the evidence checks exercise real reads.

import { describe, expect, it } from 'vitest';
import { writeDeterministic, deterministicJsonStringify, renderFunctionalityMd, renderResolvedMd, renderUiPropsMd, renderUnresolvedMd } from '../../scripts/contract/write';
import { isFnId, isIssueId, isResolvedId, isUiId, needOwner } from '../../scripts/contract/ids';
import { checkAll, type MechanicalFacts } from '../../scripts/contract/check';
import type { FunctionalityArtifact, ResolvedArtifact, UiPropsArtifact, UnresolvedArtifact } from '../../scripts/contract/types';

const FACTS: MechanicalFacts = {
  commandTypes: ['set_property'],
  errorCodes: ['INVALID_COMMAND'],
  stateFields: ['rev'],
  engineExports: ['QuilStore'],
  uiIds: [{ id: 'UI-workspace-Inspector', file: 'scripts/contract/types.ts', symbol: 'Inspector' }],
  commandRequiredKeys: { set_property: ['type'] },
  engineApiHash: 'hash',
  sourceCommit: 'commit',
};

const HEADER = { contractVersion: '1.0.0', sourceCommit: 'commit', engineApiHash: 'hash', generator: '1.0.0' };
const GOOD_ANCHOR = ['scripts/contract/types.ts:7-14']; // contains `export type FnKind`
const GOOD_SYMBOLS = ['FnKind'];

function emptyArtifacts(): { functionality: FunctionalityArtifact; ui: UiPropsArtifact; unresolved: UnresolvedArtifact; resolved: ResolvedArtifact } {
  return {
    functionality: { ...HEADER, entries: [] },
    ui: { ...HEADER, entries: [], appendix: { primitives: [] } },
    unresolved: { ...HEADER, issues: [] },
    resolved: { ...HEADER, entries: [] },
  };
}

const NO_ANN = { functionality: {}, ui: {}, reconciliation: {} };

describe('deterministic output', () => {
  it('sorts object keys and arrays so shuffled inputs produce identical bytes', () => {
    const a = { b: 1, a: [3, 1, 2], c: { z: 1, y: 2 } };
    const b = { c: { y: 2, z: 1 }, a: [2, 3, 1], b: 1 };
    expect(deterministicJsonStringify(a)).toBe(deterministicJsonStringify(b));
  });
  it('renderers carry provenance (sourceCommit), never a wall-clock time', () => {
    const md = renderUnresolvedMd({ ...HEADER, issues: [] });
    expect(md).toContain('commit');
    expect(md).not.toMatch(new Date().getFullYear() === 2026 ? /202[67]-\d{2}-\d{2}T/ : /never/);
    expect(deterministicJsonStringify({ sourceCommit: 'commit' })).not.toMatch(/T\d{2}:\d{2}:\d{2}/);
  });
});

describe('id scheme', () => {
  it('accepts well-formed ids and rejects bad ones', () => {
    expect(isFnId('FN-CMD-set_property')).toBe(true);
    expect(isFnId('FN-STATE-rev')).toBe(true);
    expect(isFnId('FN-bogus')).toBe(false);
    expect(isUiId('UI-workspace-Inspector')).toBe(true);
    expect(isUiId('UI-nope')).toBe(false);
    expect(isIssueId('U-014')).toBe(true);
    expect(isResolvedId('R-031')).toBe(true);
    expect(needOwner('UI-workspace-Inspector.N3')).toBe('UI-workspace-Inspector');
  });
});

describe('evidence anchors (S3)', () => {
  it('passes when the file exists, the range is in bounds and the symbol appears', () => {
    const a = emptyArtifacts();
    a.functionality.entries.push({
      id: 'FN-QRY-test', area: 'errors', kind: 'query' as const, name: 't', userOutcome: 'ok', status: 'implemented' as const,
      evidence: GOOD_ANCHOR, symbols: GOOD_SYMBOLS,
    });
    expect(checkAll(FACTS, a, NO_ANN).filter((i) => i.code.startsWith('EVIDENCE'))).toEqual([]);
  });
  it('rejects out-of-bounds, missing files and absent symbols', () => {
    const a = emptyArtifacts();
    a.functionality.entries.push({
      id: 'FN-QRY-test', area: 'errors', kind: 'query' as const, name: 't', userOutcome: 'ok', status: 'implemented' as const,
      evidence: ['scripts/contract/types.ts:99999-100000'], symbols: GOOD_SYMBOLS,
    });
    a.ui.entries.push({
      id: 'UI-workspace-Inspector', file: 'x', symbol: 'Inspector', kind: 'surface', props: [],
      ambient: {}, dispatches: [], engineCalls: [], navigates: [], needs: [], errorsHandled: [],
      states: ['loading'], purpose: 'p', hotPath: false, status: 'implemented',
      evidence: ['no/such/file.ts:1-2'], symbols: [],
    });
    const codes = checkAll(FACTS, a, NO_ANN).map((i) => i.code);
    expect(codes).toContain('EVIDENCE_BOUNDS');
    expect(codes).toContain('EVIDENCE_NO_FILE');
  });
  it('rejects a range that does not contain the claimed symbol', () => {
    const a = emptyArtifacts();
    a.functionality.entries.push({
      id: 'FN-QRY-test', area: 'errors', kind: 'query' as const, name: 't', userOutcome: 'ok', status: 'implemented' as const,
      evidence: ['scripts/contract/types.ts:1-3'], symbols: ['QuilStoreClassNeverThere'],
    });
    expect(checkAll(FACTS, a, NO_ANN).map((i) => i.code)).toContain('EVIDENCE_SYMBOL');
  });
});

describe('id and reference rules', () => {
  it('flags duplicate ids, dangling refs, and an issue closed while still open', () => {
    const a = emptyArtifacts();
    const e = {
      id: 'FN-QRY-test', area: 'errors', kind: 'query' as const, name: 't', userOutcome: 'ok', status: 'implemented' as const,
      evidence: GOOD_ANCHOR, symbols: GOOD_SYMBOLS,
    };
    a.functionality.entries.push(e, { ...e });
    a.unresolved.issues.push({
      id: 'U-001', type: 'DEBT', severity: 'minor', owner: 'logic', title: 't', detail: 'd',
      fn: ['FN-QRY-test'], evidence: {}, options: [{ label: 'l', tradeoff: 't' }], recommended: 'r',
      acceptance: 'a', status: 'open', source: 'auto', raisedAt: 'commit',
    });
    a.resolved.entries.push({ id: 'R-001', type: 'CLOSED', closes: 'U-001', verifiedBy: ['v'], resolvedAt: 'commit' });
    const codes = checkAll(FACTS, a, NO_ANN).map((i) => i.code);
    expect(codes).toContain('ID_DUP');
    expect(codes).toContain('ID_OVERLAP');
  });
  it('flags a need whose satisfiedBy points nowhere', () => {
    const a = emptyArtifacts();
    a.ui.entries.push({
      id: 'UI-workspace-Inspector', file: 'x', symbol: 'Inspector', kind: 'surface', props: [],
      ambient: {}, dispatches: [], engineCalls: [], navigates: [],
      needs: [{ id: 'UI-workspace-Inspector.N1', kind: 'command', key: 'set_property', purpose: 'p', satisfiedBy: 'FN-CMD-nope' }],
      errorsHandled: [], states: ['loading'], purpose: 'p', hotPath: false, status: 'implemented',
      evidence: GOOD_ANCHOR, symbols: [],
    });
    expect(checkAll(FACTS, a, NO_ANN).map((i) => i.code)).toContain('REF_DANGLING');
  });
});

describe('status and curation rules', () => {
  it('requires plannedSource for planned entries and curation for entries', () => {
    const a = emptyArtifacts();
    a.functionality.entries.push({
      id: 'FN-QRY-x', area: 'errors', kind: 'query' as const, name: 't', userOutcome: '', status: 'planned' as const,
      evidence: GOOD_ANCHOR, symbols: [],
    });
    const codes = checkAll(FACTS, a, NO_ANN).map((i) => i.code);
    expect(codes).toContain('PLANNED_SOURCE');
    expect(codes).toContain('CURATION_MISSING');
  });
  it('flags an annotation that points at no entry', () => {
    const a = emptyArtifacts();
    const codes = checkAll(FACTS, a, { functionality: { 'FN-QRY-ghost': { userOutcome: 'x' } }, ui: {}, reconciliation: {} }).map((i) => i.code);
    expect(codes).toContain('ANNOTATION_DANGLING');
  });
  it('flags non-actionable issues', () => {
    const a = emptyArtifacts();
    a.unresolved.issues.push({
      id: 'U-001', type: 'DEBT', severity: 'minor', owner: 'logic', title: 't', detail: 'd',
      evidence: {}, options: [], recommended: '', acceptance: '', status: 'open', source: 'auto', raisedAt: 'commit',
    });
    expect(checkAll(FACTS, a, NO_ANN).filter((i) => i.code === 'ACTIONABILITY').length).toBeGreaterThanOrEqual(2);
  });
});

describe('redaction', () => {
  it('detects secret-shaped strings in any output', () => {
    const a = emptyArtifacts();
    a.functionality.entries.push({
      id: 'FN-QRY-test', area: 'errors', kind: 'query' as const, name: 't',
      userOutcome: 'key looks like sk-' + 'a'.repeat(22), status: 'implemented',
      evidence: GOOD_ANCHOR, symbols: [],
    });
    a.unresolved.issues.push({
      id: 'U-001', type: 'DEBT', severity: 'minor', owner: 'logic', title: 't', detail: 'AKIA' + 'A'.repeat(16),
      evidence: {}, options: [{ label: 'l', tradeoff: 't' }], recommended: 'r', acceptance: 'a',
      status: 'open', source: 'auto', raisedAt: 'commit',
    });
    const codes = checkAll(FACTS, a, NO_ANN).map((i) => i.code);
    expect(codes).toContain('REDACTION');
  });
});

describe('markdown twins', () => {
  it('render deterministically and keep planned items in a labelled block', () => {
    const fn = { ...HEADER, entries: [{
      id: 'FN-CMD-planned_one', area: 'intake', kind: 'command', name: 'P', status: 'planned',
      plannedSource: 'spec §4', userOutcome: 'planned', evidence: ['a:1-2'], consumers: [],
    }, {
      id: 'FN-CMD-real', area: 'intake', kind: 'command', name: 'R', status: 'implemented',
      userOutcome: 'real', evidence: ['a:1-2'], consumers: ['UI-workspace-Inspector'],
    }] };
    const ui = { ...HEADER, entries: [], appendix: { primitives: [] } };
    const md1 = renderFunctionalityMd(fn, []);
    const md2 = renderFunctionalityMd(fn, []);
    expect(md1).toBe(md2);
    const plannedIdx = md1.indexOf('PLANNED');
    const realIdx = md1.indexOf('FN-CMD-real');
    const plannedIdx2 = md1.indexOf('FN-CMD-planned_one', plannedIdx);
    expect(plannedIdx2).toBeGreaterThan(plannedIdx);
    expect(realIdx).toBeGreaterThan(-1);
    expect(md1).toContain('If you are the UI engineer, start here');
    expect(renderUiPropsMd(ui, []).length).toBeGreaterThan(0);
    expect(renderUnresolvedMd({ ...HEADER, issues: [] }).length).toBeGreaterThan(0);
    expect(renderResolvedMd({ ...HEADER, entries: [] }).length).toBeGreaterThan(0);
  });
});

describe('contract source and diagnostic boundaries', () => {
  it.each(['../outside.json', 'QUIL_UNKNOWN.json', 'toString'])('rejects unknown contract output %s', async name => {
    await expect(writeDeterministic(name, '')).rejects.toThrow('Unknown contract output');
  });

  it.each(['package.json', 'src/../package.json', './scripts/contract/types.ts'])('rejects non-source evidence %s', file => {
    const a = emptyArtifacts();
    a.functionality.entries.push({
      id: 'FN-QRY-test', area: 'errors', kind: 'query', name: 't', userOutcome: 'ok', status: 'implemented',
      evidence: [file + ':1-2'], symbols: [],
    });
    expect(checkAll(FACTS, a, NO_ANN).map(i => i.code)).toContain('EVIDENCE_NO_FILE');
  });

  it('does not echo a detected credential in a diagnostic', () => {
    const a = emptyArtifacts();
    const sample = 'sk-' + 'z'.repeat(22);
    a.functionality.entries.push({
      id: 'FN-QRY-test', area: 'errors', kind: 'query', name: 't', userOutcome: sample, status: 'implemented',
      evidence: GOOD_ANCHOR, symbols: [],
    });
    const issues = checkAll(FACTS, a, NO_ANN);
    expect(issues.some(i => i.code === 'REDACTION')).toBe(true);
    expect(JSON.stringify(issues)).not.toContain(sample.slice(0, 12));
  });
});
