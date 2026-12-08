// CONTRACT-EXTRACT-001 — ID scheme and reference-graph helpers.
// IDs are permanent and never reused; contract:check enforces no overlap
// between UNRESOLVED and RESOLVED ids and no dangling references.

import type { FnEntry, UiEntry } from './types';

const FN_ID_RE = /^FN-(CMD|UC|LC|CFG|QRY|EVT|STATE|ERR|LIM)-[A-Za-z0-9_.-]+$/;
const UI_ID_RE = /^UI-(workspace|intake-flow|settings|pages|root)-[A-Za-z0-9_-]+$/;
const NEED_ID_RE = /^(UI-[A-Za-z0-9_-]+)\.N(\d+)$/;
const ISSUE_ID_RE = /^U-\d{3,}$/;
const RESOLVED_ID_RE = /^R-\d{3,}$/;

export function isFnId(id: string): boolean {
  return FN_ID_RE.test(id);
}
export function isUiId(id: string): boolean {
  return UI_ID_RE.test(id);
}
export function isIssueId(id: string): boolean {
  return ISSUE_ID_RE.test(id);
}
export function isResolvedId(id: string): boolean {
  return RESOLVED_ID_RE.test(id);
}
export function needOwner(needId: string): string | null {
  const m = NEED_ID_RE.exec(needId);
  return m?.[1] ?? null;
}

export function needId(uiId: string, n: number): string {
  return `${uiId}.N${n}`;
}

/** Collect every id referenced anywhere in an artifact set. */
export function allReferencedIds(
  fn: FnEntry[],
  ui: UiEntry[],
  issues: { ui?: string[]; fn?: string[]; closes?: string | null; blocks?: string[] }[],
  resolved: { ui?: string[]; fn?: string[]; closes: string | null }[],
): { uiIds: Set<string>; fnIds: Set<string>; issueIds: Set<string> } {
  const uiIds = new Set<string>();
  const fnIds = new Set<string>();
  const issueIds = new Set<string>();
  for (const e of ui) {
    uiIds.add(e.id);
    for (const n of e.needs) if (n.satisfiedBy) fnIds.add(n.satisfiedBy);
  }
  for (const e of fn) for (const c of e.consumers ?? []) uiIds.add(c);
  for (const i of issues) {
    for (const u of i.ui ?? []) uiIds.add(u);
    for (const f of i.fn ?? []) fnIds.add(f);
    for (const b of i.blocks ?? []) issueIds.add(b);
    if (i.closes) issueIds.add(i.closes);
  }
  for (const r of resolved) {
    for (const u of r.ui ?? []) uiIds.add(u);
    for (const f of r.fn ?? []) fnIds.add(f);
    if (r.closes) issueIds.add(r.closes);
  }
  return { uiIds, fnIds, issueIds };
}
