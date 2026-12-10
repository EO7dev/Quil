# Feature contract demand — authenticated application and persistence UI

**Status:** DRAFT / awaiting both owners. Not an approved executable API.  
**Owners:** UI @ImperioKDB (formalize in collaboration doc), logic/product @EO7dev.  
**User outcome:** A signed-in user can create, open, edit and recover their own projects, with truthful local-save and cloud-sync feedback.  
**Depends on:** [PR #26](https://github.com/EO7dev/Quil/pull/26), approved public engine stubs and revised mandatory-auth contract.  
**Inspection:** main `e0a52689b62dd886bd55242493a544944370be87`; PR #26 `6c7c6bccf464d8c6827eab627b6b2c2473774507`. Both barrels lack public auth/sync interfaces. Existing `listProjects`, `deleteProject`, `persistNewProject`, `createWorkspaceStore`, `createIntakeStore` use local persistence; their existence does not establish user-scoped behavior. `QuilStore.getSaveStatus()` / `onSaveStatus()` exist. No approved public cloud status or recovery API found.

## Authority reconciliation (joint decision required)

The new product brief requires mandatory authentication. The PR #26 plan and feature template currently describe guest/local-only access, explicit claim/import and unauthenticated fallback. Replace those policies with mandatory auth: no guest or anonymous workspace, no claiming or guest import, no access to creation/listing/open/edit/generation/settings without an engine-authorized session. Authenticated offline operation remains subject to agreed session validity and user-scoped cache policy. Do not silently upload legacy browser projects. Retention/disposition of legacy data is a logic/product decision; never expose it to a different user. Existing AGENTS.md prohibits unapproved workspace redesign; approve any wider visual revision separately, retaining Deep Obsidian and functional/architectural invariants. `docs/COLLABORATION.md` still names EO7dev in both roles while architecture assigns UI to ImperioKDB; formalize ownership before merge.

## Commands added / changed

None proposed. Existing validated command protocol remains the only project mutation path. Any change to command schemas, IDs, error codes or the engine barrel needs both-owner approval. UI must not invent method names, error codes, credentials, recovery semantics or a parallel auth/persistence layer.

## Required capabilities / state slices

These are UI demand descriptions, **not signatures or enum literals**. Engine owner supplies exact typed results, initial snapshot and subscriptions where relevant, error codes, cancellation and fixture semantics. State snapshots must be primitive or stable references, suitable for narrowly scoped subscriptions.

| Demand | Needed for | Present / action |
|---|---|---|
| Restore, read and subscribe to authoritative auth state and identity; distinguish unresolved, valid, absent, expired, restoration failure | Root route gate; account switch; no protected flash | Missing public API; approve typed stub |
| Start sign-up/sign-in flow; define credential model and challenge context | Auth screens; no account enumeration | Missing; approve exact input/result and challenge semantics |
| Verify email OTP and resend as supported | OTP screen; invalid/expired/rate limit/pending; safe redirect | Missing; agree expiry/retry/cooldown and error vocabulary |
| Sign out; observe expiry/revocation and identity change; define cleanup/pending-write semantics | Protected content disposal and recovery | Missing; agree failure behavior and safe sign-out |
| List, create, open, delete projects scoped to current identity; enforce authorization for intake/edit/generation and command dispatch | Dashboard and workspace | Existing local project functions; confirm or revise authenticated semantics, cancellation/stale responses, error types and ownership enforcement |
| Local save snapshot/subscription | Local save indicator | Existing getSaveStatus/onSaveStatus; confirm semantics after cloud integration |
| Cloud sync snapshot/subscription with acknowledged revision/pending information where supported | Distinct syncing/synced/offline/error/conflict UI | Missing; approve typed state, status transitions and definition of synced |
| Retry failed sync and supported conflict recovery actions; report preserved pending changes | Recovery controls | Missing; only expose approved actions; no silent overwrite/rebase or fabricated export |
| Engine lifecycle/disposal on expiry, sign-out, account switch, invalid access | Prevent stale rendering/writes and cross-account cache access | Existing store lifecycle/dispose; auth behavior needs explicit contract |

## Error handling

PR #26 persistence template documents remote codes `UNAUTHENTICATED`, `FORBIDDEN`, `TIMEOUT`, `PAYLOAD_TOO_LARGE`, `STALE_BASE`, `SCHEMA_INCOMPATIBLE`, `REMOTE_FAILURE`. These are currently persistence-internal; the UI may consume only the approved barrel's mapping. Do not treat these as new public auth codes.

| Condition | Proposed UI treatment (copy owned by UI) |
|---|---|
| No valid session / expired | Remove protected UI, retain only safe return target, sign-in prompt; no local-only fallback. |
| Invalid or expired OTP | Explain invalid/expired code; allow correction or resend only when contract permits; no invented timers. |
| Auth/network failure | Actionable safe error and retry; do not expose provider internals or whether an account exists unless explicitly approved. |
| Forbidden / not-owned | Generic unavailable-project state; never render cached content or disclose another owner's project. |
| Timeout / remote failure | Keep pending changes if confirmed by engine; announce unsynced; retry only supported actions. |
| Payload too large / incompatible schema | Block unsafe upload/import; explain issue; expose only supported recovery. |
| Stale revision / conflict | Another device changed the project. Preserve pending operations per engine guarantees; no automatic overwrite; only supported recovery controls. |

## Proposed routing and UI boundaries

`/` public; proposed `/sign-in`, `/sign-up`, `/verify-email` public auth-flow routes. Preserve `/projects`, `/new`, `/p/:projectId`, `/settings` as protected. Every new application route defaults protected unless explicitly classified public. Gate renders neutral loading state during restore; protected children must not mount until approved engine session. Use a validated same-origin internal protected return path; reject external, protocol-relative and auth-loop targets. On invalid/expired session or account change, remove old content promptly, dispose subscriptions, suppress stale async results, redirect and never render previous user's cache. A client route guard is not authorization: engine and remote policy must independently reject unauthorized operations. Confirm handling of valid offline sessions, expired offline sessions and restored identity with logic owner.

Proposed UI files (not created): `src/app/auth/` for presentation/route boundary; `src/pages/SignIn.tsx`, `SignUp.tsx`, `VerifyEmail.tsx`; `src/router.tsx`; `src/pages/Projects.tsx`; relevant workspace header/status/recovery components under `src/app/workspace/`; modular presentation primitives under `src/ui/`; focused `tests/ui/`. Exact placement and names follow source review and approved contract. No deep imports, Supabase calls or fake production auth. Reuse existing project intake, shell and command bus.

## Fixtures and engine API

No invented signatures in this draft. Required deterministic fixtures: restoring, signed out, signed in as A/B with distinct projects, successful/failed sign-in/up, invalid/expired OTP, resend outcomes, expiry while mounted, project CRUD success/failure/late responses, offline/timeout, local saving/unsaved/error independently of cloud state, acknowledged sync, stale revision with preserved pending operations, supported recovery outcomes, sign-out during pending sync. Stubs must not ship as a bypass or silent live fallback. Both owners review exact public signatures/types, fixture injection mechanism, strict schemas and error codes in a contract PR. Logic owner implements the stubs/real API; UI owner builds against approved stubs and adds demand annotations in coordination, then regenerate/check artifacts. Generated JSON/Markdown must not be manually edited.

## Budgets and accessibility

Preserve `docs/PERF.md`: no network in command hot path, narrow subscriptions, 300ms local flush, existing canvas/resolve/undo/preview budgets. PR #26 template documents 10-second remote timeout, 200 KB payload and 100-operation batches; confirm before UI relies on these. Avoid secret/OTP exposure. Use keyboard-accessible forms, native input/paste, focus/error association, accessible verification status and dialogs; status changes announced through stable live region; use reduced motion. No motion revealing protected content during auth transitions.

## Test plan (negative first)

| ID | UI acceptance test | Logic/contract evidence dependency |
|---|---|---|
| A01 | Direct unauthenticated access to every protected route redirects without mounting protected content or calling project APIs | Auth guard + engine rejection |
| A02 | Delayed restore / rejected restore / expired session never flashes old workspace | Session fixture transitions |
| A03 | Successful/failed signup/signin; OTP paste, invalid, expired, resend if supported; duplicate submit blocked | Auth typed outcomes |
| A04 | Successful verification returns to allowed intended route; external/auth-loop targets rejected | Stable session identity |
| A05 | Expiry or sign-out during workspace, pending request and account switch hide previous data; late responses ignored | Engine disposal/cancellation and cache isolation |
| P01 | List/create/open/delete projects, empty/no-results/loading/failure/retry, named confirmation, failed deletion | User-scoped project fixtures |
| P02 | Non-owned project URL and direct engine operation denied | Backend RLS/ownership and auth tests |
| S01 | Local saving/saved/unsaved/error independent of cloud syncing/synced/offline/error/conflict | Separate status sources and revision semantics |
| S02 | Retry only supported, pending preserved on stale/failed upload; no false cloud success | Approved recovery and retained queue evidence |
| X01 | Keyboard/focus/live-region announcements, responsive states, reduced motion | Approved visual contract |
| E01 | Sign up/in → dashboard → create → open → edit → observe sync → sign out → sign in → recover project | Deterministic authenticated fixture E2E; real integration tested separately with backend owner |

Logic owner verifies negative auth/authorization, cross-user RLS/cache, unauthorized intake/edit/generation, revocation/sign-out during sync, malformed/oversized responses, timeouts, idempotent writes, stale revision and pending queue preservation. UI tests do not prove server security. Real cross-device recovery requires actual backend integration evidence, not only mock E2E. Keep existing tests; run typecheck/lint/full suite/build/contract generation and check/bench where applicable, attach screenshots and results.

## Open questions / review required

1. Exact approved authentication methods and OTP challenge type/expiry/resend/error codes; session restore, subscription and expiry semantics.
2. Account-scoped cache and valid offline session policy; expired offline access; pending edits on sign-out; stale requests, ownership checks and legacy data policy.
3. Exact sync state, acknowledgement/revision semantics and supported conflict/retry/recovery actions (including whether export/rebase exists).
4. Project creation/deletion lifecycle and confirmed authentication enforcement on project operations, command dispatch, intake and generation; no parallel guest path.
5. Formal UI/logic ownership, updated guest-mode docs, and whether/where wider visual redesign is approved.
6. Existing U-006 (batch mismatch), U-008 (untyped dispatch) and U-009 (responsive test ordering) remain unresolved in inspected register; avoid conflating with auth; jointly address only if affected. New auth/sync demands must be registered through approved annotations, with IDs assigned by existing workflow rather than invented here.

**Next step:** Joint review of this draft and PR #26, then contract PR with signatures/stubs/annotations. This planning package is not approval, implementation, or proof of backend security. Do not merge without review under `docs/COLLABORATION.md`.
