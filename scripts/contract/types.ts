// CONTRACT-EXTRACT-001 — shared artifact types (Phase 0-approved schema).
// See .zcode/plans/contract-extraction-prompt.md §5 and the ledger for the
// two approved diffs: FN kind gains "state"; needs[].expects is optional.
// Every entry carries auto-extracted `symbols` so the evidence test can check
// that the named symbol really appears inside the cited line range (S3).

export type FnKind =
  | 'command'
  | 'query'
  | 'use-case'
  | 'lifecycle'
  | 'config'
  | 'event'
  | 'error-catalog'
  | 'limit'
  | 'state';

export type FnStatus = 'implemented' | 'partial' | 'mock-only' | 'stub' | 'planned';

export interface FnInputShapeField {
  name: string;
  type: string;
  required: boolean;
  bounds?: string;
  enumValues?: string[];
  unverified?: boolean;
}

export interface FnEntryPoint {
  via: string;
  type?: string;
  schemaRef?: string;
}

export interface FnEntry {
  id: string;
  area: string;
  kind: FnKind;
  name: string;
  userOutcome: string; // curated (annotations/functionality.json)
  entryPoint?: FnEntryPoint;
  input?: { shape: FnInputShapeField[]; unverified?: boolean };
  result?: { ok: string; errors: string[] };
  preconditions?: string[];
  reads?: string[];
  writes?: string[];
  sideEffects?: string[];
  uiGuidance?: UiGuidance; // curated
  perf?: string;
  status: FnStatus;
  plannedSource?: string | null;
  unverified?: string[]; // list of fields the extractor could not derive
  tests?: string[];
  consumers?: string[]; // auto-filled reverse index from UI_PROPS
  evidence: string[];
  symbols: string[]; // auto-extracted; must appear inside evidence ranges
  refs?: string[];
}

export interface UiGuidance {
  loading?: string;
  empty?: string;
  error?: string;
  readOnly?: string;
  stale?: string;
}

export type UiKind = 'surface' | 'presentational' | 'primitive' | 'hook';

export type UiStatus = 'implemented' | 'partial' | 'planned';

export interface UiProp {
  name: string;
  type: string;
  required: boolean;
  default: string | null;
  direction: 'in' | 'out';
}

export interface UiNeed {
  id: string; // UI-…N1
  kind: 'command' | 'slice' | 'engine-call' | 'error' | 'config' | 'event';
  key: string;
  purpose: string; // curated or auto-default, refined in annotations/ui.json
  expects?: {
    latency?: string;
    idempotent?: boolean;
    errorShape?: string;
  };
  satisfiedBy: string | null; // FN id or null
}

export interface UiDispatch {
  type: string;
  site: string;
  staticCheck: 'ok' | 'missing-keys' | 'unknown-keys' | 'dynamic' | 'cast-bypass';
  keys?: string[] | null;
  missing?: string[];
  unknown?: string[];
}

export interface UiErrorHandled {
  code: string;
  surface: string;
  copyRef: string;
}

export interface UiEntry {
  id: string;
  file: string;
  symbol: string;
  kind: UiKind;
  mountedIn?: string[]; // curated
  props: UiProp[];
  ambient: {
    controller?: string[];
    slices?: string[];
    route?: string[];
    hooks?: string[];
  };
  dispatches: UiDispatch[];
  engineCalls: string[];
  navigates: string[];
  needs: UiNeed[];
  errorsHandled: UiErrorHandled[];
  states: string[]; // curated
  hotPath: boolean;
  purpose: string; // curated
  status: UiStatus;
  plannedSource?: string | null;
  evidence: string[];
  symbols: string[];
}

export type IssueType =
  | 'GAP-LOGIC'
  | 'GAP-UI'
  | 'MISMATCH'
  | 'UNHANDLED-ERROR'
  | 'UNTYPED-BOUNDARY'
  | 'AMBIGUOUS'
  | 'DRIFT'
  | 'DEBT';

export type Severity = 'blocker' | 'major' | 'minor' | 'info';
export type IssueOwner = 'logic' | 'ui' | 'both' | 'product';

export interface UnresolvedIssue {
  id: string; // U-NNN
  type: IssueType;
  severity: Severity;
  owner: IssueOwner;
  title: string;
  detail: string;
  ui?: string[];
  fn?: string[];
  evidence: { ui?: string[]; logic?: string[]; spec?: string[] };
  sites?: string[];
  options: { label: string; tradeoff: string }[];
  recommended: string;
  acceptance: string;
  blocks?: string[];
  needs?: string[];
  status: 'open' | 'proposed' | 'agreed' | 'in-progress' | 'verified';
  source: 'auto' | 'curated';
  raisedAt: string; // sourceCommit
}

export interface ResolvedEntry {
  id: string; // R-NNN
  type: 'MATCHED' | 'CLOSED';
  ui?: string[];
  fn?: string[];
  closes: string | null;
  verifiedBy: string[];
  resolvedAt: string;
}

export interface ContractHeader {
  contractVersion: string;
  sourceCommit: string;
  engineApiHash: string;
  generator: string;
}

export interface FunctionalityArtifact extends ContractHeader {
  entries: FnEntry[];
}

export interface UiPropsArtifact extends ContractHeader {
  entries: UiEntry[];
  appendix: { primitives: { symbol: string; file: string; count: number }[] };
}

export interface UnresolvedArtifact extends ContractHeader {
  issues: UnresolvedIssue[];
}

export interface ResolvedArtifact extends ContractHeader {
  entries: ResolvedEntry[];
}

export type IssueSide = 'ui' | 'logic' | 'spec';

export const CURATED_REQUIRED_FN = ['userOutcome'] as const;
export const CURATED_GUIDANCE_KINDS = ['command', 'use-case', 'lifecycle', 'config', 'query', 'event'] as const;
export const GENERATOR_VERSION = '1.0.0';
export const CONTRACT_VERSION = '1.0.0';
