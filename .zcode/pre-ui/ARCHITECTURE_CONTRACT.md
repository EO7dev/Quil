# Architecture Contract — what the UI may build against

**Status:** authoritative for the Stage 7 UI implementation. Engineering authority: `AGENTS.md`. Visual authority: `design_plan (2).md` (see DESIGN_IMPLEMENTATION_CONTRACT.md).

The UI must be a presentation and interaction layer over the capabilities below. If the UI needs something that is not here, the correct move is to add a domain command or repository capability — never a second store, a second command path, or a parallel persistence mechanism.

---

## 1. Module boundaries (enforced by lint and tests/lint/layers.test.ts; do not weaken)

```
src/core/          pure domain: commands, apply, state, decisions, specs, intake-schema, validation
src/modules/       intake/, variants/: AI orchestration, adapters, schemas (import core, never each other)
src/persistence/   Dexie repository, migration, serialize, save-status (imports core only)
src/engine/        application layer (ENG-EXTRACT-001): QuilStore, command ids, element ops, AI transport + BYOK config, persistence door, use cases
src/ui/            token-styled primitives (Button, Card, …) — no domain logic
src/app/           UI composition: workspace modules, intake flow, settings
src/pages/         route components (Landing, Projects, Workspace, Settings)
```

- `core/` imports nothing from app/modules/persistence; no React, DOM, network, or AI-provider imports there.
- The UI may import from `app/`, `ui/`, and the **engine barrel** (`src/engine/index.ts`) — never `modules/` or `persistence/` directly, never deep `engine/*` paths, never `applyCommand` from core, never dexie. All document mutation goes through `QuilStore.dispatch` (the store itself is `src/engine/store.ts`, reached via the barrel).

## 2. State ownership

| State | Owner | Notes |
|---|---|---|
| Project document (pages/sections/elements), decisions, assets, specs, intake facts, undo/redo | `ProjectState` inside the **one** `QuilStore` per workspace | Derived from `createProjectState` or repository load. Never copy it into component state or another store. |
| Project identity | Route `/p/:projectId`, validated by `projectIdSchema` in `src/pages/Workspace.tsx` | Invalid id → typed invalid-id screen; valid but unpersisted id → store `not-found` lifecycle → recovery screen. The UI must never create a project by visiting a URL. |
| Store lifecycle | `QuilStore.getLifecycle()` → `uninitialized | initializing | ready | not-found | error` | Gate all workspace rendering on this. Panels mount only on `ready`. |
| Init failure detail | `store.getInitError()` (may be `PersistenceError` with `code`, `rule`, `target`) | Map `FUTURE_SCHEMA` / `CORRUPT_SNAPSHOT` / `STALE_BASE` to recovery copy; never show raw errors. |
| Transient UI state (active page, selection, zoom, tool, dock visibility, composer drafts) | Workspace React state | Plain `useState`/`useReducer` in the workspace controller. Persisting layout preferences separately from project state is a UI-phase decision. |
| Save status | `projectRepository` via `store.getSaveStatus()` + `store.onSaveStatus(listener)` | `saved | saving | unsaved | error`. Derive UI chrome from this; never track saves in the UI. |
| Leadership | `store.isLeader()` | Single writer per project. Non-leader tabs are read-only. |

## 3. Command flow (the only write path)

```ts
const result = store.dispatch(command)   // typed DesignCommand, zod-validated
if (!result.ok) { /* result.error: { code, rule, target, message } */ }
```

Rules the UI must obey:

1. Every document mutation is a typed command through `store.dispatch` — canvas gestures, inspector edits, AI approvals, undo/redo, spec edits. No component mutates `ProjectState`, its Maps, or any derived copy.
2. Handle `ApplyResult` errors. Expected UI-relevant codes: `READ_ONLY` (another tab owns writes → show read-only banner, disable mutation controls, keep navigation), `BLOCKED` (store not usable), `STALE_BASE` / `STALE_SPEC` (refresh and re-apply), `CONFLICT_NEEDS_CONFIRMATION` (orphaned approved decisions → explicit confirm), `PROPERTY_INVALID`, `BOUNDS_EXCEEDED`, `INVARIANT_VIOLATION`.
3. Commands carry `commandId` (use `newCommandId()` from the engine barrel `src/engine`) and `baseRev` from `store.getState().rev` at dispatch time; undo/redo take no baseRev. Replays are idempotent by commandId.
4. Interaction performance: drag/resize/scrub/typing render ephemeral state straight to the DOM; commit **one** coalesced command on release (use `gestureId` on `set_property` for coalescing). Never dispatch per pointer-move.
5. Selection/overlay layers must not re-render canvas content; subscribe per-element.

## 4. Reading state (subscriptions)

- `useSyncExternalStore(store.subscribe, () => store.getSnapshot())` — whole-state, only for roots (CanvasCard, SpecFlow).
- `store.subscribeSlice(selector, onChange)` — narrow slices. **The selector's return value must be referentially or primitively stable**; return primitives or stable references, never freshly-allocated arrays/objects (this exact bug caused an infinite re-render loop — see PRE_UI_AUDIT C1).
- Components must not read the store once and cache it across renders.

## 5. Persistence boundaries

- Write-behind only: ops queue in `QuilStore`, flush after a 300 ms debounce; the repository coalesces into snapshot + op log atomically with checksums and numbered snapshot fallbacks.
- Persistence is never on the interaction path; failures surface only through save status (`error`) and are retried bounded (5 attempts, 0.5 s→8 s backoff). After the cap, ops stay queued and recover on the next dispatch or visibility flush. UI recovery actions available today: read status, show banner, keep editing (ops are not lost).
- `projectRepository` capabilities the UI may use directly (read/list/explicit creation/deletion): `listProjects()`, `load()`, `writeSnapshot()` (project creation only — as the intake flow does), `delete()`, `flush()`, `subscribe()`. Deletion UI requires confirmed-delete UX (design_plan §5).
- Do not create a second persistence mechanism (no localStorage mirrors of project state, no service-worker cache of documents).

## 6. Multi-tab policy (implemented, enforced in code)

- One writer per project via Web Locks (`quil-<projectId>`, exclusive) with an in-process fallback lock.
- Leader: dispatch persists. Non-leader: `dispatch` returns `READ_ONLY` before any state change; UI must render read-only (banner + disabled mutation controls), never hide the state.
- Leadership loss: `isLeader()` becomes false; the next dispatch fails closed. The workspace should re-check leadership when save status flips to `unsaved` via the broadcast channel.
- A non-leader tab that receives the `flush` broadcast holds stale state; the UI phase must add a "project changed in another tab — reload" prompt. Auto-reload is a product decision, not yet implemented.

## 7. AI data path (untrusted input)

- Provider output is schema-validated at the boundary (`src/modules/*/schemas.ts`); `apply_candidate` re-validates against the ComponentDef and active context at apply time.
- Proposals (`record_candidate`) never touch the document; only explicit user approval (`apply_candidate`, which creates a decision at the chosen scope) does. Reject/dismiss is trail metadata only.
- Candidates carry `baseRev`; stale candidates are marked, not applied. Untrusted text renders as text only, length-capped.
- Design rules are structured decision records (registry + resolver), not prompt context. Do not weaken this.

## 8. Errors, loading, and cleanup — UI obligations

1. Route-level states to implement for every screen: loading, empty, error/retry, not-found. Workspace already provides lifecycle screens; other routes must match.
2. Save status chip/banner derives from `onSaveStatus`; show a persistent read-only banner when `READ_ONLY` is received (design_plan §5 requires blocking mutation controls, not navigation).
3. Async status (saving, generating, loading) is announced via `aria-live="polite"`; errors assertive only when necessary (WCAG 2.2 AA, AGENTS UI contract).
4. Every subscription (`subscribe`, `subscribeSlice`, `onSaveStatus`) must be unsubscribed in the effect cleanup. Effects that start async work take a `cancelled` flag.
5. Unmount of the workspace calls `store.dispose()` (already wired in Shell) — do not bypass it.
6. Every `await` crossing a boundary (AI provider, storage) gets a timeout + `AbortController`; retries only idempotent operations with capped backoff.

## 9. Services the UI may call

- `newCommandId()`, `newId()` (engine barrel `src/engine`, from `src/engine/command-id.ts`; `newId()` also in `src/core/ids.ts`)
- Resolver (`src/core/decisions`) for rendering resolved props — read-only, memoized (`createResolverMemo`)
- gestures/pan/resize modules for canvas interaction
- Intake orchestrator (`src/modules/intake`) and variants module (`src/modules/variants`) with injected provider (explicitly-labelled demo vs BYOK real adapter; resolved via the engine barrel — `src/engine/ai/provider-config.ts`); never label the mock as live AI
- Element ops helpers (`src/engine/element-ops.ts`, via the engine barrel) that build typed commands

Nothing in `src/ui/` or `src/pages/` may import Dexie, BroadcastChannel, or navigator.locks directly.

## 10. Definition of done for the UI phase (carried from AGENTS.md)

Acceptance criteria met; adversarial tests present; typecheck/lint/full suite green; no second editor implementation (reuse the workspace editing behaviour, not a fork); no TODO hiding a missing failure path; docs updated when a contract changes.
