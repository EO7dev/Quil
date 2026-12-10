# Quil — frontend delivery ledger

**Status:** Proposed foundation; pending joint review.  
**UI owner:** @ImperioKDB (proposed formal assignment; see architecture/collaboration mismatch).  
**Logic/product owner:** @EO7dev.  
**Milestone:** Authenticated application and persistence experience.  
**Baseline inspected:** `EO7dev/Quil` main `e0a52689b62dd886bd55242493a544944370be87`; backend PR #26 head `6c7c6bccf464d8c6827eab627b6b2c2473774507` (2026-12-09).  
**Quality standard:** `DESIGN_STANDARD.md` and `PES_CHECKLIST.md` (draft adaptation of PES v1.0).

## Scope and authority

Quil is a professional product-design workspace for founders and developers. This milestone creates the mandatory authenticated application journey with premium craftsmanship, preserving Deep Obsidian and existing operational functionality. The broader visual rebuild is proposed, not a unilateral override of `AGENTS.md`, the canonical design plan or approved workspace specs. Obtain product/logic-owner concurrence before changing approved visual specifications or shared interfaces. The current assignment supersedes guest/claim requirements as a product brief; reconcile the published feature contract jointly before implementing.

Preserve the single command bus, deterministic scoped decisions, structured document, project lifecycle, canvas/inspector/AI/undo-redo/approval behaviour, existing persistence, security boundaries and performance budgets. No guest, anonymous workspace or local-project claiming. Offline editing is only for an engine-authorized authenticated session under an agreed identity/cache policy. No Supabase imports, migrations, backend auth, team collaboration or speculative runtime skills infrastructure in the UI PR.

## Work sequence

| ID | Deliverable | Status | Acceptance / dependency |
|---|---|---|---|
| F01 | Local and upstream baseline | PARTIAL | User reports dependency installation succeeded; record local HEAD, git status, typecheck, lint, test, build, baseline screenshots and benchmark; do not attribute pre-existing failures to new UI. |
| F02 | Engineering foundation | DRAFT | Review this ledger, design standard and checklist; reconcile AGENTS.md and ownership with both owners; no runtime dependency added. |
| F03 | Auth/sync contract | BLOCKED | Review `docs/features/FEATURE_AUTHENTICATED_UI_CONTRACT_DRAFT.md`; obtain exact typed public API, fixtures, error semantics and approved recovery actions; contract PR first. |
| F04 | Design exploration | PLANNED | Inspect actual routes; explore authentication, dashboard and sync states using Deep Obsidian and approved tokens; review responsive screenshots before replacing visual system. |
| F05 | Authentication and route boundary | BLOCKED ON F03 | Auth screens, OTP handling, fail-closed route protection, safe intended destination, restoration and expiry, sign-out, stale content prevention. |
| F06 | Authenticated dashboard | BLOCKED ON F03 | Account-scoped listing, create via existing intake, open, confirmed delete, loading/empty/no-results/error/retry, late-response protection. |
| F07 | Persistence feedback and recovery | BLOCKED ON F03 | Independent local save/cloud sync states; no invented recovery or false success; conflict retains pending changes; accessible announcements. |
| F08 | Regression and E2E | PLANNED | Test full authenticated journey against approved deterministic engine fixtures; distinguish fixture success from real cross-device integration; preserve existing tests. |
| F09 | Review and integration | PLANNED | Generate/check contract artifacts as appropriate; screenshots, evidence, known gaps; joint approval; no merge without review. |
| F10 | Broader workspace reconstruction | DEFERRED | Separate approved visual specification and small vertical PRs; do not conflate with this authentication milestone. |

## Baseline evidence

| Check | Evidence / status |
|---|---|
| Repository inspected | Main and backend branch public barrel lack auth and cloud sync exports. Current main routes public. |
| Backend PR #26 | Author reports 775 tests / 77 files, typecheck/build pass, lint 0 errors / 57 warnings, production-sampled benchmark pass and invariant-validation benchmark fail. Not independently executed; not evidence for this UI branch. |
| npm install | User reports success after targeted cache recovery. Local dependency tree and executables not independently verified. |
| Local HEAD / branch / status | NOT RUN here; record from user terminal. |
| Typecheck / lint / full tests / build | NOT RUN here. |
| Contract generation/check | NOT RUN here. Draft documents only; no generated artifacts edited. |
| Benchmark / browser screenshots / a11y | NOT RUN here. |

Commands (from project root; record exit codes and results):

```powershell
git status --short --branch
git rev-parse HEAD
node -v
npm -v
Test-Path node_modules\.bin\vite.cmd
npm ls --depth=0
npm run typecheck
npm run lint
npm test
npm run build
npm run contract:check
npm run bench
```

Existing CI and generated-contract requirements remain authoritative. Run generation after approved changes to contract annotations/API/UI surfaces, never hand-edit generated outputs. Keep credentials out of logs/screenshots. Do not upgrade packages to hide baseline failures.

## Tooling decisions

Reuse existing React, TypeScript, Vite, React Router, Tailwind, Radix primitives, Framer Motion, Lucide, Vitest and Testing Library. Evaluate design-agent skills (Impeccable), design-inspiration and CodeGraph in development tooling only; verify installations and source/version first. Playwright/axe are candidates for browser/a11y acceptance, not yet installed in Quil. React Bits or additional primitives only for specific approved needs. Any package/lockfile/shared tooling change requires joint approval. No new packages are required to review this foundation.

## Acceptance record

Complete `PES_CHECKLIST.md` with PASS / FAIL / NOT RUN / N/A and evidence, including screenshots at target viewports and named tests. No Level IV claim until gates are satisfied. No merge or deploy without review. Keep unrelated known gaps U-006 (batch payload mismatch), U-008 (untyped boundary), U-009 (responsive test order dependence) visible; do not mark fixed without proof.
