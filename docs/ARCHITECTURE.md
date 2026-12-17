# Architecture

Source of truth for engineering rules: [`AGENTS.md`](../AGENTS.md). UI contract: [`design_plan (2).md`](../design_plan%20(2).md). Workspace state contract: [`.zcode/workspace/WORKSPACE_STATE_CONTRACT.md`](../.zcode/workspace/WORKSPACE_STATE_CONTRACT.md).

Introduced by ENG-EXTRACT-001 (2026-12-07): `src/engine/` is the framework-free application layer and the only door the UI uses.

## Layer diagram

```mermaid
flowchart TD
  subgraph UI["UI layer (owned by @ImperioKDB)"]
    pages["src/pages, src/router.tsx"]
    app["src/app: workspace, intake-flow, settings, gestures, pan, resize, keymap, overlay-box, colour"]
    ui["src/ui: primitives, tokens"]
  end
  engine["src/engine: application layer (public barrel: engine/index.ts)"]
  modules["src/modules: intake, variants"]
  persistence["src/persistence"]
  core["src/core: pure domain"]
  pages --> app --> ui
  pages --> engine
  app --> engine
  engine --> modules
  engine --> persistence
  engine --> core
  modules --> core
  persistence --> core
  app -. "types, schemas, pure read helpers only" .-> core
```

## Dependency matrix

✓ allowed, ✗ forbidden. Enforced by `tests/lint/layers.test.ts` **and** `eslint.config.js` (`no-restricted-imports` blocks, proved by `tests/lint/eslint-boundaries.test.ts`).

| from ↓ / to → | core | modules | persistence | engine | app | pages | ui |
|---|---|---|---|---|---|---|---|
| core | – | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ |
| modules | ✓ | ✗ (incl. siblings) | ✗ | ✗ | ✗ | ✗ | ✗ |
| persistence | ✓ | ✗ | – | ✗ | ✗ | ✗ | ✗ |
| engine | ✓ | ✓ | ✓ | – (barrel is public; internals import siblings directly) | ✗ | ✗ | ✗ |
| app | ✓ (not `applyCommand`) | ✗ | ✗ | ✓ barrel only | – | ✗ | ✓ |
| pages | ✓ (not `applyCommand`) | ✗ | ✗ | ✓ barrel only | ✓ | – | ✓ |
| ui | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | – |

External bans: `engine` ✗ `react`, `react-dom`, `react-router*`, `app/`, `pages/`, `ui/`. `app`/`pages`/`ui` ✗ `dexie`, `modules/`, `persistence/`, deep `engine/*` paths. The engine may use browser platform APIs (`fetch`, `AbortController`, `globalThis.localStorage`, Web Locks) but must not import React or render anything.

## Where does a piece of code go?

| If it… | Put it in |
|---|---|
| is a pure domain rule, deterministic, no IO, no ids/time/random | `core` (logic owner; rare) |
| builds or validates commands, reads/writes the store, calls a provider, touches storage, orchestrates several of those, or maps provider output to domain input | `engine` |
| needs React, DOM, pointer/keyboard events, layout, user-facing copy, or UI preferences | `app` / `pages` / `ui` |
| is user-visible text for an error code | `app` (UI owner decides wording; engine returns typed errors with codes) |
| is a deterministic provider stand-in for a test | the test file itself (SCR-003 revised: scripted fixtures live in `tests/`, never in `src/`) |

## Engine public API

Exported from `src/engine/index.ts` (generated from the barrel; nothing else is public):

| Export | Source | Purpose |
|---|---|---|
| `QuilStore`, `type StoreLifecycle` | `store.ts` | the one command bus + write-behind store per workspace/intake |
| `newCommandId`, `newId` | `command-id.ts` | branded ids; module-level counter singleton |
| `insertParent`, `defaultPropsFor`, `insertableKinds` | `element-ops.ts` | typed command factories for tree edits |
| `complete`, types `LlmConfig`, `LlmProtocol`, `ProviderCapabilities`, `ProviderKind`, `TokenLimitField`, `TransportRoute` | `ai/llm-transport.ts` | LLM transport with provider identity separated from wire protocol and route capabilities |
| `DEFAULT_BASE_URLS`, `getPersistedProviderPrefs`, `getStoredProviderConfig`, `setStoredProviderConfig`, `validateProviderConfig`, `getStoredByokKey` | `ai/byok.ts` | BYOK session-key storage and config validation (DEC-010: memory only) |
| `isByokConfigured`, `resolveIntakeProvider`, `resolveVariantProvider` | `ai/provider-config.ts` | BYOK-only provider resolution (SCR-003 revised): a real adapter is constructed only when a full config (provider kind, key, model, http(s) endpoint) is stored for the session; otherwise null — no mock, no demo, no offline fallback. The workspace only starts when BYOK is set |
| `VERIFIED_MODELS` | `ai/verified-models.ts` | verified per-provider model lists |
| `PersistenceError`, `type ProjectSummary` | re-export from `persistence` | UI error handling keeps `instanceof` without importing persistence |
| `listProjects`, `deleteProject`, `persistNewProject`, `createWorkspaceStore`, `createIntakeStore` | `projects.ts` | the persistence door |
| `buildProjectFromIntake` | `usecases/create-project.ts` | intake → project state (the only sanctioned second write path) |
| `runIntakeTurn` | `usecases/intake-turn.ts` | one intake turn (project or page scope); provider injected |
| `buildPageSpecFromSuggestion` | `usecases/page-spec.ts` | provider suggestion → validated page-spec input |
| `exportReact` | `export-react.ts` | DEF-012 v1 standalone static TSX from committed page trees and resolved decisions |
| `recoverConflict` | `cloud.ts` | keep a separate local project before installing a verified cloud revision |
| `QuilStore.drain` | `store.ts` | await the active account's local transaction before leaving |
| `proposeCandidates`, `approveCandidate`, `GENERATION_TIMEOUT_MS` | `usecases/variants.ts` | variant proposal (timeout/abort inside) and approval |
| `initSession`, `signIn`, `signUp`, `signOut`, `getAuthState`, `subscribeAuth`, `AuthError` | `session.ts` | authenticated session contract; auth is mandatory, typed results, no Supabase types |
| `getSyncStatus`, `subscribeSyncStatus`, `retryProjectSync`, `SyncError` | `cloud.ts` | cloud sync vocabulary (save ≠ synced); outbox retained on failure |
| `createIntakeSession`, `type IntakeSession`, `type TurnQuestion`, `type VariantProvider` | re-export from `modules` | session construction and provider types the UI keeps typed |

Rules: the barrel exports exactly what the UI needs — nothing speculative. Engine internals import siblings directly (never `./index`); `tests/lint/layers.test.ts` includes an import-cycle check.

## Provider policy (SCR-003 revised)

There is no mock provider in `src/`. Every AI surface — `IntakeFlow`, `SpecFlow`, `GeneratePanel`, and the `/p/:projectId` route — gates on the BYOK resolvers:

- **Unconfigured:** the resolvers return null; entry points render an explicit Connect-a-model state linking to Settings, and the workspace route never mounts the Shell. The saved project is untouched — it opens once a provider is configured and the route is revisited.
- **Configured:** the real BYOK adapter is constructed per call; nothing auto-runs until the user drives it.
- **Failure:** provider throws are returned raw (`provider-throw`) and provider-reported failures (`result.error`) are surfaced with Retry — never silently swallowed, even when the orchestrator produced a fallback question. There is no demo mode and no offline fallback.
- **Tests:** deterministic provider stand-ins are scripted fixture providers defined inside the test files (`tests/intake/*`, `tests/ui/*`), never imported by `src/`.

## Request lifecycle walkthrough (user approves a candidate)

1. The user clicks Approve in `GeneratePanel` (`src/app/workspace/GeneratePanel.tsx`).
2. The panel calls the engine barrel: `approveCandidate({ store, candidate, scope, confirmedRules })` (`src/engine/usecases/variants.ts`).
3. `approveCandidate` maps the scope choice (`global` / `screen` / `instance`) and dispatches `apply_candidate` through `store.dispatch`.
4. `QuilStore.dispatch` (`src/engine/store.ts`) validates the command (zod), applies it via `core/applyCommand` (`src/core/apply.ts`), checks invariants, and enqueues the write-behind persist.
5. The apply result (typed `ApplyResult`) returns; on failure the engine returns `{ ok: false, error }` and the panel maps the code to user-facing copy via `describeApplyError`.
6. On success the engine records `record_candidate` with `outcome: 'approved'` — the candidate trail documents what became of every proposal.
7. Persistence flushes write-behind (300 ms debounce, `src/persistence`), never on the interaction path. Slice subscribers re-render the narrow state they own.

## Old → new path map (ENG-EXTRACT-001)

Historical reports, plans and ledgers (`.zcode/plans/*`, `.zcode/archive/*`, `changelog.md`) reference the old locations. They are historical; use this map.

| Old path | New path |
|---|---|
| `src/app/store.ts` | `src/engine/store.ts` |
| `src/app/command-id.ts` | `src/engine/command-id.ts` |
| `src/app/resolve.ts` | `src/engine/resolve.ts` (unreferenced; moved as mapped) |
| `src/app/element-ops.ts` | `src/engine/element-ops.ts` |
| `src/app/llm-transport.ts` | `src/engine/ai/llm-transport.ts` |
| `src/app/byok.ts` | `src/engine/ai/byok.ts` |
| `src/app/provider-config.ts` | `src/engine/ai/provider-config.ts` |
| `src/app/verified-models.ts` | `src/engine/ai/verified-models.ts` |
| `src/modules/intake/mock-provider.ts` | removed (SCR-003 revised) — scripted fixture providers in test files |
| `src/modules/variants/mock-provider.ts` | removed (SCR-003 revised) — scripted fixture providers in test files |
| `tests/app/byok.test.ts` | `tests/engine/byok.test.ts` |
| `tests/app/command-id.test.ts` | `tests/engine/command-id.test.ts` |
| `tests/app/element-ops.test.ts` | `tests/engine/element-ops.test.ts` |
| `tests/app/llm-transport.test.ts` | `tests/engine/llm-transport.test.ts` |
| `src/app/command-id` (in contracts/docs) | `src/engine/command-id` via the engine barrel |
| `src/app/store` (in contracts/docs) | `src/engine/store` via the engine barrel |

Everything else in `src/app/` stayed UI-owned on purpose (`workspace/*`, `intake-flow/*`, `settings/*`, `gestures.ts`, `pan.ts`, `resize.ts`, `keymap.ts`, `overlay-box.ts`, `colour.ts`, `index.tsx`).

## Cross-cutting invariants (links)

- AGENTS.md §"Architecture you must preserve" — one command bus, no second store.
- AGENTS.md §"Performance contract" — hot path budgets in [`docs/PERF.md`](./PERF.md); `npm run bench` gates every phase.
- AGENTS.md §"Defensive coding standard" — parse don't validate, fail closed, typed errors.
- SCR-003 revised — no mock provider in `src/`; BYOK-only startup; provider failures surface with Retry (see §Provider policy above).
- `.zcode/pre-ui/ARCHITECTURE_CONTRACT.md` — the UI/engine contract (updated for the engine layer).
