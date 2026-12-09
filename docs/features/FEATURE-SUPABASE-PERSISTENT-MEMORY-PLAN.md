# Plan: Supabase persistent memory for Quil

**Status:** foundation implemented in the accompanying PR. Auth UX, local-project claiming, and UI sync recovery remain follow-up work.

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

Use Supabase Auth for the durable identity. The database owner is `auth.uid()`. Local unauthenticated mode can continue to use IndexedDB only. When a user signs in, the app should offer an explicit “sync this local project” or “keep local copy” decision rather than silently uploading browser data. Signing out must stop remote writes and leave the local cache intact.

Keep BYOK behavior unchanged. Provider keys remain session-only, are never included in project snapshots or operation payloads, and are never sent to Supabase, auth metadata, logs, analytics, URLs, or error reports.

## Database design

Create versioned Supabase migrations for these tables:

- `projects`: `id`, `owner_id`, `name`, `schema_version`, `rev`, serialized `state`, `updated_at`, `created_at`, and a server-maintained `deleted_at` only if soft deletion is required.
- `project_ops`: `project_id`, `owner_id`, monotonically increasing `seq`, `command_id`, `base_rev`, validated command JSON, and client timestamp. Enforce uniqueness on `(project_id, command_id)` and `(project_id, seq)`.
- `project_snapshots`: `project_id`, `owner_id`, `rev`, serialized state, schema version, checksum, and creation time. Retain the latest bounded recovery snapshots.

Every table must have RLS enabled. Policies must require `owner_id = auth.uid()` for select, insert, update, and delete. Foreign keys should tie child rows to the project and owner. Add indexes on `(owner_id, updated_at desc)`, `(project_id, seq)`, and `(project_id, rev)`. Test policies with two users, including attempts to read, mutate, delete, and inject operations into another user’s project.

Use a Postgres function/RPC for an append batch. The function must authenticate the caller through `auth.uid()`, verify ownership, compare the supplied expected revision with the stored revision, reject malformed or oversized payloads, deduplicate `command_id`, apply or record the batch atomically, and return the new revision. Do not expose a service-role endpoint to the browser.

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

Add the Supabase URL and anon key to local and Vercel environments. The anon key is client-visible and safe only because RLS is correct. Never add a service-role key to `VITE_*` variables or the browser bundle. Configure the Supabase redirect URLs for local development and the deployed Vercel origin.

Do not migrate existing IndexedDB projects implicitly. Provide an explicit one-time claim/import flow that authenticates the user, checks project ownership state, uploads a validated snapshot and its operation history, and records the remote revision. Keep the current backup/restore path as a fallback. The existing `SCHEMA_VERSION` remains the project-state version; Supabase migrations have their own migration history and must not be conflated with it.

No persistent worker or separate VM is required for this design. Supabase supplies the database/auth service and Vercel serves the Vite client. A server-side Vercel function is optional for operations that cannot safely run through the browser, but the preferred first design uses the Supabase client plus RLS and RPCs without a service-role proxy.

## Files likely to change after approval

Logic/backend: `src/persistence/repository.ts`, a Supabase client/config module, a sync adapter/coordinator, local outbox schema and migration, `src/persistence/serialize.ts` only if the remote wire schema needs a shared strict envelope, `src/persistence/migration.ts`, `src/engine/store.ts`, `src/engine/projects.ts`, and possibly `src/engine/index.ts`.

Shared: `package.json` and lockfile for the Supabase dependency, `.env.example`, the feature contract, contract annotations/generated artifacts, architecture or ADR documentation, and Supabase SQL migrations. These require the approvals specified in `docs/COLLABORATION.md`.

UI owner: auth/session entry points, sign-in/sign-out and local-only states, sync status and conflict/recovery actions, copy for every typed error, accessibility announcements, read-only/offline affordances, and one end-to-end flow in `tests/ui/`. UI code must call only the stable engine barrel.

## Test plan and acceptance gates

Logic tests should cover malformed remote rows, unknown fields, future schemas, checksum failures, cross-user RLS access, duplicate command IDs, stale revisions, partial batch failure, timeout/abort, offline retry, bounded retries, sign-out during an upload, local edits during a download, explicit import, deletion, and BYOK exclusion. Preserve the current IndexedDB round-trip, lifecycle, locking, corruption-recovery, and performance tests.

Add integration tests against a disposable Supabase project or local Supabase stack for RPC atomicity and RLS. Add a contract test for the stub and regenerate with `npm run contract:generate && npm run contract:check`. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run bench`. The existing cold-load target remains under one second for the 2,000-element fixture, and no network call may be added to the command interaction path.

Implementation should not start until the contract answers the auth UX, local-project claim behavior, conflict treatment, sync status vocabulary, retention limits, and whether remote operation history is a product requirement or only a recovery mechanism.
