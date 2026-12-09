# Feature contract: Supabase persistent memory

- **Feature:** Authenticated Supabase persistence with IndexedDB offline cache
- **User outcome:** A signed-in user can recover Quil projects across devices while local editing remains available offline. Authentication is mandatory before workspace access; unauthenticated users see marketing pages and the sign-in/sign-up experience only.
- **Status:** approved and implemented (engine + persistence; sync-status UI affordances are follow-up work for the UI owner)

## Commands added / changed

None. Existing `DesignCommand` values remain the only mutation protocol. Cloud persistence stores validated committed operations and never accepts a second write path.

## State slices the UI reads

| Slice | Selector / subscribeSlice | Stability |
|---|---|---|
| Local save status | `QuilStore.getSaveStatus()` / `onSaveStatus()` | primitive |
| Cloud sync snapshot | `getSyncStatus(projectId)` / `subscribeSyncStatus(projectId, listener)` | stable typed result |
| Auth state | `getAuthState()` / `subscribeAuth(listener)` | stable typed result |

## Error codes and proposed UX per code

| Code | When | UI treatment |
|---|---|---|
| `UNAUTHENTICATED` | No Supabase session | Redirect to /auth (route guard); project capabilities fail closed |
| `INVALID_CREDENTIALS` / `EMAIL_TAKEN` / `EMAIL_NOT_CONFIRMED` / `RATE_LIMITED` / `NOT_CONFIGURED` | Auth attempts | Bounded human copy on the Auth surface (no raw provider text) |
| `FORBIDDEN` | RLS rejects access | Stop remote writes and offer local export |
| `TIMEOUT` | Remote request exceeds timeout | Keep local edits and offer retry |
| `PAYLOAD_TOO_LARGE` | Batch or state exceeds bound | Keep local edits and offer export/recovery |
| `STALE_BASE` | Another device advanced the project | Preserve local queue and show conflict recovery |
| `SCHEMA_INCOMPATIBLE` | Remote row or response is invalid/future | Keep local copy and block unsafe import |
| `REMOTE_FAILURE` | Other remote failure | Keep local edits and offer retry |

## Engine API added

Exported from `src/engine/index.ts` (typed results and errors only; no Supabase client objects, no persistence internals):

```ts
// Session (authentication is mandatory)
export function initSession(): Promise<AuthState>
export function signIn(email: string, password: string): Promise<AuthResult<AuthUser>>
export function signUp(email: string, password: string): Promise<AuthResult<AuthUser>>
export function signOut(): Promise<AuthResult<null>>
export function getAuthState(): AuthState
export function subscribeAuth(listener: (state: AuthState) => void): () => void
export class AuthError extends Error { readonly code: AuthErrorCode }

// Cloud sync (save ≠ synced: separate vocabulary from local save status)
export function getSyncStatus(projectId: string): SyncSnapshot
export function subscribeSyncStatus(projectId: string, listener: (snapshot: SyncSnapshot) => void): () => void
export function retryProjectSync(projectId: string): Promise<RetrySyncResult>
export class SyncError extends Error { readonly code: SyncErrorCode; readonly target: string }
```

Project capabilities (`listProjects`, `persistNewProject`, `createWorkspaceStore`, `createIntakeStore`, `deleteProject`) require an active session and throw a typed `AuthError('UNAUTHENTICATED')` otherwise.

## Fixtures / mock behaviour

Tests inject the deterministic `FakeAuthGateway` (labelled demo identity, `VITE_TEST_FAKE_AUTH=true` only) and Supabase client-shaped fakes or the gateway boundary. Missing environment variables mean authentication is unavailable: the Auth surface reports `NOT_CONFIGURED` and workspace surfaces stay gated — the app never falls back to a silent local-only mode.

## Budgets touched

No network call is added to command dispatch. Remote requests are bounded to 10 seconds and 200 KB per batch. A batch contains at most 100 operations. BYOK keys remain session-only and are excluded from serialized state and remote payloads.

## A11y notes

The UI follow-up must announce cloud save/conflict states through `aria-live`, preserve keyboard access to retry/export actions, and respect reduced motion. The backend PR does not change UI rendering.

## Test plan

- Logic owner: strict remote row/response parsing, payload limits, duplicate IDs, stale revision mapping, timeout mapping, missing configuration, and BYOK exclusion.
- UI owner: sign-in/sign-up flow, sync status affordances, conflict recovery, error copy, accessibility, and one end-to-end authenticated recovery flow (the auth route gate and Auth surface are implemented in this contract; the sync-status and conflict surfaces are the remaining UI work).

## Open questions

- Resolved: identity provider is Supabase Auth (email + password first). The UI contract is implemented against `AuthGateway`.
- Should remote operation history be user-visible, or only a recovery mechanism? (Still open — first release treats it as recovery only.)
- What retention limit should apply to numbered remote snapshots? (Still open.)
- Should a stale base offer manual export only in the first release, or a reviewed rebase flow? (Still open — the coordinator retains the outbox and surfaces `conflict`; no automatic merge.)
