# Feature contract: Clerk authentication and Supabase persistence

- **Feature:** Clerk authentication with Supabase project persistence
- **User outcome:** An authenticated Quil user can securely store and retrieve their own projects across devices. Signed-out users cannot access or edit projects; local IndexedDB data is retained for recovery after the same user signs in again.
- **Status:** approved

## Scope and ownership

This is a logic/data-affecting slice owned by the logic owner under `docs/COLLABORATION.md`. Clerk is the preferred identity provider when configured; Supabase Auth remains the fallback. Both providers authenticate requests to Supabase Postgres, which owns cloud project data. The browser never receives a service-role key. IndexedDB remains the local/offline cache, but an active session is required for workspace access; cloud sync is not added to the document interaction path.

The auth UI uses Clerk widgets when Clerk is configured and retains the credential form for the Supabase Auth fallback. Signed-out workspace routes fail closed; there is no guest/local-only editing or project-claim flow. Sync status and conflict recovery remain follow-up work against the stable engine/persistence APIs. This implementation adds no visual redesign.

## Commands added / changed

No document commands are added or changed. Cloud writes use two typed RPC boundaries rather than document commands:

```ts
create_project(p_project_id: string, p_name: string, p_schema_version: number, p_state: object)
append_project_ops(p_project_id: string, p_expected_rev: number, p_ops: object[], p_snapshot: object)
```

The database derives `owner_id` from the verified JWT `sub` claim for either provider (Clerk subject strings and Supabase Auth UUID subjects are both supported). The browser cannot choose or change ownership. Client operations are validated with the strict `designCommandSchema`, but client validation is defense-in-depth only: every RPC must independently validate its caller, payload shape, supported command type, command/operation ID and revision consistency, and 100-operation / 200 KB bounds. Any malformed, unauthorized, oversized, or stale request must reject atomically without partial table or revision changes.

Every cloud table must have RLS enabled, anonymous table/function access revoked, and authenticated reads scoped to the verified JWT subject. Authorization tests must exercise anonymous, owning-user, and cross-user access for `projects`, `project_ops`, and `project_snapshots`, plus both write RPCs. The owner must succeed only for their own project; cross-user reads must be hidden and cross-user writes rejected.

## State slices the UI reads

This foundation does not add a public engine state slice. `SupabaseRemoteGateway` exposes typed remote operations; auth and sync status become a follow-up contract once the UI flow is approved.

## Error codes and proposed UX per code

| Code | When | UI treatment |
|---|---|---|
| `NOT_CONFIGURED` | Supabase URL/key or selected provider configuration is absent | Fail closed for cloud-backed workspace actions; explain setup is incomplete without exposing secrets |
| `UNAUTHENTICATED` | No valid session from the configured provider reaches Supabase | Ask the user to sign in; do not discard retained local data |
| `FORBIDDEN` | RLS rejects access to another user's project | Show access denied; never retry as another owner |
| `TIMEOUT` | Supabase request exceeds the bounded deadline | Retain local state/outbox and offer retry |
| `PAYLOAD_TOO_LARGE` | Remote payload exceeds the 200 KB boundary | Keep local state; offer export or recovery |
| `STALE_BASE` | Remote revision changed before append | Keep both states; require explicit conflict/recovery handling |
| `SCHEMA_INCOMPATIBLE` | Remote row/RPC response fails strict parsing | Stop cloud sync and preserve the local copy |
| `REMOTE_FAILURE` | Other Supabase/database failure | Preserve local state and expose retry |

## Engine API added

```ts
export interface ClerkTokenProvider {
  getToken(): Promise<string | null>
}

export interface SupabaseRemoteConfig {
  url: string
  anonKey: string
  getToken?: ClerkTokenProvider['getToken']
  timeoutMs?: number
}

export function createSupabaseRemote(config?: SupabaseRemoteConfig | null): SupabaseRemoteGateway | null
```

The Supabase client injects the current session token through the official Supabase `accessToken` option. The Clerk bridge mirrors Clerk session/token/sign-out state into the engine; the Supabase Auth gateway remains available as the fallback. No React or Clerk UI hook is imported by the engine or persistence layer.

## Fixtures / mock behaviour

Unit tests inject fake Supabase clients and token providers; the committed database integration suite at `supabase/tests/database/persistent_memory_rls.sql` exercises the RLS/RPC boundary against a migrated local Supabase database (`supabase test db`). Missing cloud configuration returns `null` from the factory; the workspace remains gated by the active-auth requirement rather than entering a guest/local-only mode.

## Budgets touched

- **Security:** RLS on every cloud table; verified JWT `sub` is the ownership source for either identity provider; RPCs derive ownership server-side, validate requests and roll back atomically; no service-role key in client code; BYOK keys remain session-only and never enter cloud snapshots or remote payloads.
- **Payload:** 100 operations per append and 200 KB combined payload limit.
- **Reliability:** every remote operation has an `AbortController` timeout; stale revisions fail closed; local persistence remains immediate/offline.
- **Performance:** no Supabase request is added to the command interaction path.

## A11y notes

Auth UI and route integration are part of this slice. Controls must remain keyboard-operable with loading/error announcements; signed-out status must clearly explain that workspace access requires authentication.

## Test plan

- Logic owner: strict remote-row/RPC parsing, missing provider token, malformed/oversized operations, 100-op boundary, timeout/abort, stale-base mapping, and BYOK exclusion from transmitted payloads.
- Database: run `supabase test db` after migrations; cover anon/owner/cross-user reads on every table, unauthenticated/owner/cross-user RPC calls, JWT-derived ownership, operation limits, stale revisions, and rollback when a later operation in a batch is invalid.
- UI owner: Clerk loading/sign-in/sign-out plus the Supabase Auth fallback, signed-out route gating, sync status, conflict recovery, and one end-to-end authenticated flow.
- Verification: `npm run typecheck`, `npm run lint`, focused Supabase tests, `npm test`, `npm run contract:generate`, and `npm run contract:check`.

## Open questions

1. Signed-out project claim/import is out of scope because workspace/project creation requires authentication; any future import must be an explicit user action and never silently upload local data.
2. Should the first release expose remote operation history to users, or use it only for recovery? Default: recovery only.
3. Should signed-out workspace access remain blocked? Decision: yes; signed-out users may access public/auth routes only, while their existing local cache is retained for later recovery.
