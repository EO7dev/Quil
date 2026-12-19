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

export { exportReact } from './export-react'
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
export { resolveIntakeProvider, resolveVariantProvider, isByokConfigured } from './ai/provider-config'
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

// Authenticated session contract (Supabase persistent memory). The UI never
// imports Supabase or persistence internals: auth state, typed results and
// typed errors only. Auth is mandatory — there is no guest workspace.
export { initSession, signIn, signUp, signOut, getAuthState, subscribeAuth, syncClerkSession } from './session'
export type { AuthState, AuthStatus, AuthResult, AuthProviderKind } from './session'
export { AuthError } from '../persistence/auth-gateway'
export type { AuthErrorCode, AuthUser } from '../persistence/auth-gateway'

// Cloud sync contract (Supabase persistent memory). Local save status keeps
// its existing semantics; sync status is a separate, honest vocabulary.
export { getSyncStatus, subscribeSyncStatus, retryProjectSync, recoverConflict } from './cloud'
export type { SyncSnapshot, SyncStatus, SyncConflict, RetrySyncResult } from './cloud'
export { SyncError } from '../persistence/sync'

// Intake session construction and provider types the UI needs to keep its
// call sites typed (session creation is part of the intake orchestration
// domain; the UI must not import src/modules directly).
export { createIntakeSession } from '../modules/intake'
export type { IntakeSession, TurnQuestion } from '../modules/intake'
export type { VariantProvider } from '../modules/variants/provider'

export {typography,typographyConflicts,type TypographyEdit} from '../core/typography'
export {templates} from '../core/apply-design'
export {blueprints} from './usecases/blueprints'
export {designContext} from './usecases/design-context'
export {variationChoices,restrictVariation} from './usecases/variation'
export {GenerationFailure,type FailureCode} from './usecases/request'
export {readProjectImage,importImage,exportPackage,exportReadiness,type ExportFinding} from './package'
export {runGeneration,retryGeneration,discardGeneration,type GenerationInput} from './usecases/recovery'
