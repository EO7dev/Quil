// CONTRACT-EXTRACT-001 — curated annotation loader.
// Annotations are the ONLY hand-edited inputs: mechanical facts come from
// the extractors, judgment (userOutcome, uiGuidance, purpose, expects,
// issue judgement) lives here. The checker fails on missing required
// curation and on annotations that point at no entry.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { ROOT } from './check';

export interface FnAnnotation {
  userOutcome?: string;
  uiGuidance?: { loading?: string; empty?: string; error?: string; readOnly?: string; stale?: string };
  status?: 'implemented' | 'partial' | 'mock-only' | 'stub' | 'planned';
  plannedSource?: string;
  refs?: string[];
  sideEffects?: string[];
  preconditions?: string[];
  uiAccess?: 'read-only slice' | 'via command only' | 'internal';
  perf?: string;
  meaning?: string; // error-catalog
  uiRecoverable?: boolean; // error-catalog
  raiseSites?: string[]; // error-catalog supplements
}

export interface UiAnnotation {
  purpose?: string;
  states?: string[];
  mountedIn?: string[];
  hotPath?: boolean;
  needs?: Record<string, { purpose?: string; expects?: { latency?: string; idempotent?: boolean; errorShape?: string } }>;
  status?: 'implemented' | 'partial' | 'planned';
  plannedSource?: string;
  slices?: string[];
  controller?: string[];
}

export interface IssueAnnotation {
  // full curated issue (for issues the auto pass did not produce)
  type?: string;
  severity?: string;
  owner?: string;
  title?: string;
  detail?: string;
  ui?: string[];
  fn?: string[];
  evidence?: { ui?: string[]; logic?: string[]; spec?: string[] };
  options?: { label: string; tradeoff: string }[];
  recommended?: string;
  acceptance?: string;
  status?: 'open' | 'proposed' | 'agreed' | 'in-progress' | 'verified';
  blocks?: string[];
  sites?: string[];
  needs?: string[];
  // dismiss an auto issue (moves to RESOLVED as CLOSED with the reason)
  dismiss?: string;
  // mark an auto issue verified (moves to RESOLVED with these proofs)
  verifiedBy?: string[];
}

export interface Annotations {
  functionality: Record<string, FnAnnotation>;
  ui: Record<string, UiAnnotation>;
  reconciliation: Record<string, IssueAnnotation>;
}

export function loadAnnotations(): Annotations {
  const dir = path.join(ROOT, 'docs/contract/annotations');
  const read = (f: string): Record<string, unknown> => {
    const p = path.join(dir, f);
    if (!fs.existsSync(p)) return {};
    return JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
  };
  return {
    functionality: read('functionality.json') as Record<string, FnAnnotation>,
    ui: read('ui.json') as Record<string, UiAnnotation>,
    reconciliation: read('reconciliation.json') as Record<string, IssueAnnotation>,
  };
}
