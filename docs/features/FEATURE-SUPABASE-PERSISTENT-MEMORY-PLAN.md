# Plan: Supabase persistent memory for Quil

**Status:** foundation implemented. Authentication is **mandatory** — there is no guest workspace, no anonymous project creation, and no signed-out editing mode. Clerk is the preferred identity provider when configured; Supabase Auth remains the fallback. Supabase is the durable cross-device persistence layer, and the local IndexedDB repository is the offline cache in front of it.

## Product decision: authentication is mandatory

Unauthenticated users may reach public marketing pages and the sign-in/sign-up experience only. They cannot create a workspace or project, open or edit an existing project, generate pages or design candidates, access project-management functionality, or persist/sync project data. There is no guest workspace, no anonymous project creation, and no signed-out editing mode — project creation is impossible before sign-in (the route guard blocks workspace surfaces and the engine fails closed with a typed `AuthError`). Local IndexedDB data is retained on sign-out for recovery after the same user signs back in; it is not an unauthenticated workspace.

After successful authentication the user can create projects and access their own projects across devices. All project data is isolated by authenticated ownership: the database owner is the verified JWT subject (`sub`) supplied by Clerk or Supabase Auth. RLS and security-definer RPCs re-check ownership server-side, and no client-supplied owner id is ever trusted.

## Runtime shape (implemented)

A small Supabase client module lives in the logic-owned persistence boundary. It uses the public Vite URL and anon key only — a service-role key never reaches the browser. The gateway layer is created only when the environment is complete and exposes typed, bounded operations.

The `AuthGateway` boundary selects Clerk when Clerk is configured, otherwise Supabase Auth; the explicitly-labelled `FakeAuthGateway` is only for tests and `VITE_TEST_FAKE_AUTH=true` demo configuration (SCR-003: never a silent fallback). Both real providers authenticate to Supabase using a JWT whose subject is the owner identity. IndexedDB remains the fast local cache and offline queue; Supabase is the authenticated cross-device copy and recovery source. This preserves the performance contract and keeps a temporary network outage from blocking editing for an already-authenticated session.

Team membership and shared projects remain out of scope until the product has an explicit collaboration contract.

## Finding and recommendation

Quil already has a strong local persistence boundary. `ProjectRepository` defines loading, append-only committed operations, snapshots, flushing, project listing, deletion, save status, and single-writer leadership. `DexieProjectRepository` implements that contract with IndexedDB, checksummed snapshots, numbered recovery snapshots, schema migration, a 300 ms write-behind queue, bounded retries, visibility/pagehide flushing, Web Locks, and BroadcastChannel notifications. `QuilStore` applies commands in memory first and persists them outside the interaction path.

Supabase should be added as a cloud synchronization layer around this boundary. It should not replace IndexedDB with request-time network persistence. IndexedDB remains the fast local cache and offline queue. Supabase becomes the authenticated cross-device copy and recovery source. This preserves the current performance contract and keeps a temporary network outage from blocking editing.

The first release should support one authenticated user owning their own projects. Team membership and shared projects should remain out of scope until the product has an explicit collaboration contract.

## Ownership and collaboration decision

The change is logic/backend-owned because it affects `src/persistence`, `src/engine`, migrations, schemas, security, and failure handling. It is also a contract change because cloud auth state, sync state, recovery actions, or new engine functions would cross the public barrel.

The work must follow the existing sequence:

1. Record the unmet UI demand in the contract annotations and check `docs/contract/QUIL_UNRESOLVED.md` for an existing issue.
2. Draft `docs/templates/FEATURE_CONTRACT.md` for the cloud persistence and auth surface.
3. Obtain logic-owner and UI-owner approval before implementation.
4. Land the types, strict schemas, fixtures, and stub first.
5. Implement the backend/persistence path test-first while the UI owner builds against the stub.
6. Regenerate and check the generated contract, then add one end-to-end UI test.

The Manus task list contains no separate accessible task for Quil, Supabase, persistence, or frontend ownership. The only match is this current task. Therefore there is no existing frontend job to hand off to, and no new job should be created for this planning request. A frontend handoff becomes necessary only after the contract is approved and the UI surface is known. The repository documents are also inconsistent about ownership: `docs/COLLABORATION.md` currently names `@EO7dev` for both roles, while `docs/ARCHITECTURE.md` names `@ImperioKDB` for the UI layer. Resolve that ownership record before assigning review responsibility.

## Proposed runtime shape

Add a small Supabase client module in the logic-owned infrastructure boundary. It may use the public Vite URL and anon key, but it must never contain a service-role key. The client must be created only when the environment is complete and must expose typed, bounded operations to the repository layer.

Use the configured Clerk or Supabase Auth session for durable identity. The database owner is the verified JWT `sub` claim (Clerk IDs are text; Supabase Auth UUID subjects remain supported). There is no unauthenticated mode: project capabilities require an active session. Signing out stops remote writes and retains the local cache for that device without touching cloud projects.

Keep BYOK behavior unchanged. Provider keys remain session-only, are never included in project snapshots or operation payloads, and are never sent to Supabase, auth metadata, logs, analytics, URLs, or error reports.

## Database design

Create versioned Supabase migrations for these tables:

- `projects`: `id`, `owner_id`, `name`, `schema_version`, `rev`, serialized `state`, `updated_at`, `created_at`, and a server-maintained `deleted_at` only if soft deletion is required.
- `project_ops`: `project_id`, `owner_id`, monotonically increasing `seq`, `command_id`, `base_rev`, validated command JSON, and client timestamp. Enforce uniqueness on `(project_id, command_id)` and `(project_id, seq)`.
- `project_snapshots`: `project_id`, `owner_id`, `rev`, serialized state, schema version, checksum, and creation time. Retain the latest bounded recovery snapshots.

Every table must have RLS enabled. Policies must require `owner_id = (auth.jwt() ->> 'sub')` for select, insert, update, and delete. Foreign keys should tie child rows to the project and owner. Add indexes on `(owner_id, updated_at desc)`, `(project_id, seq)`, and `(project_id, rev)`. Test policies with two users, including attempts to read, mutate, delete, and inject operations into another user’s project.

Use a Postgres function/RPC for an append batch. The function must authenticate the caller through the verified JWT `sub`, verify ownership, compare the supplied expected revision with the stored revision, reject malformed or oversized payloads, deduplicate `command_id`, apply or record the batch atomically, and return the new revision. Do not expose a service-role endpoint to the browser.

## Adapter and synchronization boundary

Do not make `SupabaseProjectRepository` the only repository immediately. Introduce a local repository plus a sync coordinator, or a `SyncingProjectRepository` that implements the existing `ProjectRepository` contract while delegating local reads and writes to Dexie.

The local path remains authoritative for immediate interaction. Each successful local command is stored in the existing local op queue. A separate sync outbox records the cloud status and last acknowledged remote revision. The coordinator uploads idempotent batches after the local flush, downloads remote snapshots/ops during initialization and on explicit retry, and updates save/sync status without changing command semantics.

The current repository interface lacks identity and sync concepts. Keep those internal until a user-visible capability requires them. If the UI needs auth or sync state, add narrow typed engine APIs through `src/engine/index.ts`; do not expose the Supabase client or persistence internals. Any new error code or return type needs both-owner approval.

## Offline behavior and conflicts

A local edit must succeed while offline. Remote failures must leave the local state and outbox intact, set a typed sync error, and offer retry/export/recovery rather than pretending the cloud copy is current.

Cross-device concurrency is not covered by the current browser lock. The server must therefore use compare-and-swap on `rev`. The first implementation should fail closed on a stale base: download the current remote state, retain the local pending operations, and present a conflict/recovery result. Automatic merge is safe only when the core can prove that commands are disjoint and deterministic. Do not silently use last-write-wins for the whole project.

If automatic rebase is later approved, it should replay only idempotent commands against the latest state, preserve `commandId` and `baseRev` provenance, run `validateProject`, and mark unrebasable operations stale. A conflict must never overwrite the newer remote state.

## Failure and recovery semantics

Apply the existing boundaries to network calls: `AbortController`, a fixed timeout, bounded retries with capped jitter, and retries only for idempotent reads or safely deduplicated writes. Retain pending local operations after a failed upload. Reset retry counters only after an acknowledged server revision.

Map remote failures to typed persistence/sync outcomes for the UI: unauthenticated, forbidden/not-owned, offline/timeout, rate-limited, payload-too-large, schema-incompatible, stale-base/conflict, and server failure. Decide whether these extend `PersistenceError` or use a separate `SyncError` before the contract PR. Preserve the existing `saved`, `saving`, `unsaved`, and `error` semantics for local durability; add a separate sync status rather than making `saved` mean “uploaded to Supabase.”

Remote snapshots must be validated with the same strict schema and passed through migration before entering the store. Reject future schemas. Verify checksums and bound project size, operation count, history length, string lengths, and network payload bytes. The server must revalidate all data and commands with shared validation rules; client validation is not a security boundary.

## Auth, migration, and deployment

Add the Supabase URL and anon key to local and Vercel environments, plus the Clerk publishable key when Clerk is selected. The anon key and Clerk publishable key are client-visible; authorization depends on JWT validation and RLS. Never add a service-role key to `VITE_*` variables or the browser bundle. Configure provider redirect URLs for local development and the deployed Vercel origin.

There is no implicit migration of pre-existing browser data and no claim flow: project creation requires an authenticated session, so no anonymous local project can exist to claim. The migration converts existing UUID owner IDs to text while retaining rows; existing Supabase Auth UUID subjects continue to work alongside Clerk text subjects. The existing backup/restore path remains a manual fallback. The existing `SCHEMA_VERSION` remains the project-state version; Supabase migrations have their own migration history and must not be conflated with it.

## Failure and lifecycle semantics (defined behaviour)

| Scenario | Defined behaviour |
| --- | --- |
| User signs out | Remote writes stop immediately (coordinator paused, outbox retained). Registered stores are disposed and fail closed; the BYOK provider key is dropped from memory. Cloud projects are untouched — signing back in recovers everything. The local IndexedDB cache is retained (the user's own device). |
| Session expires (server-side) | The auth-change listener flips the session to signed-out and runs the same cleanup as an explicit sign-out: no further remote writes, in-memory state cleared. Queued ops stay in the outbox and drain after the next sign-in. |
| Remote request times out | The gateway maps it to a typed `TIMEOUT` error. Local state and outbox are intact; the project's sync status becomes `error` and the UI can retry via `retryProjectSync`. |
| User opens Quil on a second device | Sign in → the projects list comes from the authenticated cloud copy. Opening a project that is not in the local cache hydrates from the cloud (validated, future schemas rejected, older ones migrated) and caches it locally for offline use. |
| Two devices modify the same project | Uploads are compare-and-swap on the remote rev. A stale base is rejected server-side and surfaces as `conflict` with the remote revision and pending-op count. The local outbox is never dropped and newer remote state is never overwritten. Reconciliation (reviewed rebase or manual export) is an explicit UI follow-up, not an automatic merge. |
| A project is deleted | With an active session the cloud copy is deleted first (authoritative); failure throws and nothing is removed — a local-only delete would silently resurrect the project on the next remote list. Offline, the local copy is removed and the cloud copy remains until an online delete. |
| A user loses access to their account | RLS keys every row to the verified JWT `sub`; rows are no longer accessible without a valid session for that same provider identity. Nothing is transferred or exposed; this is account recovery territory for the identity provider, out of Quil's scope. |

No persistent worker or separate VM is required for this design. Supabase supplies the database/auth service and Vercel serves the Vite client. A server-side Vercel function is optional for operations that cannot safely run through the browser, but the preferred first design uses the Supabase client plus RLS and RPCs without a service-role proxy.

## Files likely to change after approval

Logic/backend: `src/persistence/repository.ts`, a Supabase client/config module, a sync adapter/coordinator, local outbox schema and migration, `src/persistence/serialize.ts` only if the remote wire schema needs a shared strict envelope, `src/persistence/migration.ts`, `src/engine/store.ts`, `src/engine/projects.ts`, and possibly `src/engine/index.ts`.

Shared: `package.json` and lockfile for the Supabase dependency, `.env.example`, the feature contract, contract annotations/generated artifacts, architecture or ADR documentation, and Supabase SQL migrations. These require the approvals specified in `docs/COLLABORATION.md`.

UI owner: auth/session entry points, sign-in/sign-out and local-only states, sync status and conflict/recovery actions, copy for every typed error, accessibility announcements, read-only/offline affordances, and one end-to-end flow in `tests/ui/`. UI code must call only the stable engine barrel.

## Test plan and acceptance gates

Logic tests should cover malformed remote rows, unknown fields, future schemas, checksum failures, cross-user RLS access, duplicate command IDs, stale revisions, partial batch failure, timeout/abort, offline retry, bounded retries, sign-out during an upload, local edits during a download, explicit import, deletion, and BYOK exclusion. Preserve the current IndexedDB round-trip, lifecycle, locking, corruption-recovery, and performance tests.

Add integration tests against a disposable Supabase project or local Supabase stack for RPC atomicity and RLS. Add a contract test for the stub and regenerate with `npm run contract:generate && npm run contract:check`. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run bench`. The existing cold-load target remains under one second for the 2,000-element fixture, and no network call may be added to the command interaction path.

Implementation should not start until the contract answers the auth UX, local-project claim behavior, conflict treatment, sync status vocabulary, retention limits, and whether remote operation history is a product requirement or only a recovery mechanism.
