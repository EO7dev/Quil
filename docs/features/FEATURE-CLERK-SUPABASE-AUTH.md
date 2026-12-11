# Feature contract: Clerk authentication and Supabase persistence

- **Feature:** Clerk authentication with Supabase project persistence
- **User outcome:** A signed-in Quil user can securely store and retrieve their own projects across devices while signed-out local work remains available in IndexedDB.
- **Status:** approved

## Scope and ownership

This is a logic/data-affecting slice owned by the logic owner under `docs/COLLABORATION.md`. Clerk owns identity and sessions. Supabase Postgres owns cloud project data. The browser never receives a service-role key. IndexedDB remains the local/offline store; cloud sync is not added to the document interaction path.

The UI owner will later add sign-in/sign-out controls, auth loading states, local-project claim/import UX, sync status, and conflict recovery against the stable engine/persistence APIs. This implementation adds no visual redesign.

## Commands added / changed

No document commands are added or changed. Cloud writes use two typed RPC boundaries rather than document commands:

```ts
create_project(p_project_id: string, p_name: string, p_schema_version: number, p_state: object)
append_project_ops(p_project_id: string, p_expected_rev: number, p_ops: object[], p_snapshot: object)
```

The database derives `owner_id` from the Clerk JWT `sub` claim. The browser cannot choose or change ownership. Client operations are validated with the existing strict `designCommandSchema` before transmission and bounded to 100 operations / 200 KB.

## State slices the UI reads

This foundation does not add a public engine state slice. `SupabaseRemoteGateway` exposes typed remote operations; auth and sync status become a follow-up contract once the UI flow is approved.

## Error codes and proposed UX per code

| Code | When | UI treatment |
|---|---|---|
| `NOT_CONFIGURED` | Supabase URL/key or Clerk token bridge is absent | Keep local-only mode; explain cloud persistence is unavailable |
| `UNAUTHENTICATED` | No valid Clerk session reaches Supabase | Ask the user to sign in; do not discard local data |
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
  publishableKey: string
  getToken: ClerkTokenProvider['getToken']
  timeoutMs?: number
}

export function createSupabaseRemote(config?: SupabaseRemoteConfig | null): SupabaseRemoteGateway | null
```

The Supabase client injects the current Clerk session token through the official Supabase `accessToken` option. No React or Clerk UI hook is imported by the engine or persistence layer.

## Fixtures / mock behaviour

Tests inject a fake Supabase client and token provider. No network is used in unit tests. Missing configuration returns `null` from the factory and leaves the existing IndexedDB/local-only path available.

## Budgets touched

- **Security:** RLS on every cloud table; Clerk `sub` is the only ownership source; no service-role key in client code; BYOK keys remain session-only and never enter cloud snapshots.
- **Payload:** 100 operations per append and 200 KB combined payload limit.
- **Reliability:** every remote operation has an `AbortController` timeout; stale revisions fail closed; local persistence remains immediate/offline.
- **Performance:** no Supabase request is added to the command interaction path.

## A11y notes

No UI changes in this logic slice. The follow-up UI contract must provide keyboard-operable auth controls, loading/error announcements, and clear offline/local-only status.

## Test plan

- Logic owner: strict remote-row/RPC parsing, missing Clerk token, malformed operations, payload bounds, timeout/abort, RLS ownership SQL review, stale-base mapping, and no BYOK leakage.
- UI owner: Clerk loading/sign-in/sign-out, explicit local-project claim/import, sync status, conflict recovery, and one end-to-end authenticated flow.
- Verification: `npm run typecheck`, `npm run lint`, focused Supabase tests, `npm test`, `npm run contract:generate`, and `npm run contract:check`.

## Open questions

1. Should sign-in offer “claim this local project” or require an explicit export/import step? Default: explicit choice; never silently upload local data.
2. Should the first release expose remote operation history to users, or use it only for recovery? Default: recovery only.
3. Should signed-out users remain fully local? Default: yes.
