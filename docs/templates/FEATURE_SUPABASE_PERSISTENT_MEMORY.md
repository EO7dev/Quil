# Feature contract: Supabase persistent memory

- **Feature:** Authenticated Supabase persistence with IndexedDB offline cache
- **User outcome:** A signed-in user can recover Quil projects across devices while local editing remains available offline.
- **Status:** approved

## Commands added / changed

None. Existing `DesignCommand` values remain the only mutation protocol. Cloud persistence stores validated committed operations and never accepts a second write path.

## State slices the UI reads

| Slice | Selector / subscribeSlice | Stability |
|---|---|---|
| Local save status | `QuilStore.getSaveStatus()` / `onSaveStatus()` | primitive |
| Cloud availability | future engine sync API | primitive |
| Cloud conflict/error | future engine sync API | stable typed result |

## Error codes and proposed UX per code

| Code | When | UI treatment |
|---|---|---|
| `UNAUTHENTICATED` | No Supabase session | Keep local-only mode and offer sign-in |
| `FORBIDDEN` | RLS rejects access | Stop remote writes and offer local export |
| `TIMEOUT` | Remote request exceeds timeout | Keep local edits and offer retry |
| `PAYLOAD_TOO_LARGE` | Batch or state exceeds bound | Keep local edits and offer export/recovery |
| `STALE_BASE` | Another device advanced the project | Preserve local queue and show conflict recovery |
| `SCHEMA_INCOMPATIBLE` | Remote row or response is invalid/future | Keep local copy and block unsafe import |
| `REMOTE_FAILURE` | Other remote failure | Keep local edits and offer retry |

## Engine API added

The first implementation exposes no new UI API. The remote gateway is persistence-internal until the UI auth and conflict flow is approved.

```ts
export function createSupabaseRemote(config?: SupabaseRemoteConfig | null): SupabaseRemoteGateway | null
```

## Fixtures / mock behaviour

Tests inject a Supabase client-shaped fake or use the gateway boundary. Missing environment variables return `null`, so local IndexedDB mode remains deterministic and network-free.

## Budgets touched

No network call is added to command dispatch. Remote requests are bounded to 10 seconds and 200 KB per batch. A batch contains at most 100 operations. BYOK keys remain session-only and are excluded from serialized state and remote payloads.

## A11y notes

The UI follow-up must announce cloud save/conflict states through `aria-live`, preserve keyboard access to retry/export actions, and respect reduced motion. The backend PR does not change UI rendering.

## Test plan

- Logic owner: strict remote row/response parsing, payload limits, duplicate IDs, stale revision mapping, timeout mapping, missing configuration, and BYOK exclusion.
- UI owner: sign-in/local-only flow, sync status, conflict recovery, error copy, accessibility, and one end-to-end authenticated recovery flow.

## Open questions

- Which auth provider and sign-in UX should the UI owner implement?
- Should remote operation history be user-visible, or only a recovery mechanism?
- What retention limit should apply to numbered remote snapshots?
- Should a stale base offer manual export only in the first release, or a reviewed rebase flow?
