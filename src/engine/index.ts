// src/engine/index.ts — the public barrel of the application layer (ENG-EXTRACT-001).
//
// Policy: export exactly what the UI (src/app, src/pages, src/router.tsx) imports
// today, plus use-case functions added by contract — nothing speculative.
// UI code imports ONLY this barrel; deep `engine/*` paths are lint-banned.
// Engine internals import siblings directly (never `./index`) to avoid cycles.
//
// Exports:
// - store.ts / command-id.ts / element-ops.ts (moved from src/app)
// - ai/: llm-transport, byok, provider-config, verified-models (moved from src/app)
// - PersistenceError (class) and ProjectSummary (type) re-exported from persistence
//   so UI error handling keeps `instanceof` without importing persistence.

export { QuilStore } from './store'
export type { StoreLifecycle } from './store'
export { newCommandId, newId } from './command-id'
export { insertParent, defaultPropsFor, insertableKinds } from './element-ops'

export { complete } from './ai/llm-transport'
export type {
  LlmConfig,
  LlmProtocol,
  ProviderCapabilities,
  ProviderIdentity,
  ProviderKind,
  TokenLimitField,
  TransportRoute,
} from './ai/llm-transport'
export {
  DEFAULT_BASE_URLS,
  getPersistedProviderPrefs,
  getStoredProviderConfig,
  setStoredProviderConfig,
  validateProviderConfig,
  getStoredByokKey,
} from './ai/byok'
export { resolveIntakeProvider, resolveIntakeProviderOrDemo, resolveVariantProvider } from './ai/provider-config'
export { VERIFIED_MODELS } from './ai/verified-models'

export { PersistenceError } from '../persistence'
export type { ProjectSummary } from '../persistence'

// Persistence door and store factories (Phase 3)
export {
  listProjects,
  deleteProject,
  persistNewProject,
  createWorkspaceStore,
  createIntakeStore,
} from './projects'

// Use cases (Phase 4)
export { buildProjectFromIntake } from './usecases/create-project'
export type { IntakePageInput, CreateProjectResult } from './usecases/create-project'
export { runIntakeTurn } from './usecases/intake-turn'
export type { IntakeTurnOutcome, RunIntakeTurnArgs } from './usecases/intake-turn'
export { buildPageSpecFromSuggestion } from './usecases/page-spec'
export type { BuildPageSpecArgs, BuildPageSpecResult } from './usecases/page-spec'
export { proposeCandidates, approveCandidate, GENERATION_TIMEOUT_MS } from './usecases/variants'
export type {
  VariantCandidate,
  ProposeVariantsResult,
  ProposeCandidatesArgs,
  ApproveCandidateResult,
  ApproveCandidateArgs,
  ApproveScope,
} from './usecases/variants'

// Intake session construction and provider types the UI needs to keep its
// call sites typed (session creation is part of the intake orchestration
// domain; the UI must not import src/modules directly).
export { createIntakeSession } from '../modules/intake'
export type { IntakeSession, TurnQuestion } from '../modules/intake'
export type { VariantProvider } from '../modules/variants/provider'
