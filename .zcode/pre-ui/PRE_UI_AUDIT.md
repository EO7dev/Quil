# Pre-UI Engineering Audit — Quil

**Date:** 2026-12-03 · **Branch:** `chore/pre-ui-readiness` · **Baseline:** pristine archive commit `6a974b3`

Scope: engineering, state-management, persistence, data-integrity and specification blockers that would contaminate the Stage 7 UI build. No UI was implemented. `design_plan (2).md` is treated as the canonical visual/interface specification and Stage 6/7 reports as targets, not as evidence of implementation.

---

## 1. Confirmed blockers and fixes

### CRITICAL

#### C1. Infinite re-render loop in the workspace route (crashes `/p/:projectId`)
- **Files:** `src/app/workspace/LayersPanel.tsx`
- **Root cause:** `useSyncExternalStore` snapshot `pageId ? pages.get(pageId)?.sectionIds ?? [] : []` allocates a fresh array on every `getSnapshot` call. React never sees a stable value and re-renders until it aborts with "Maximum update depth exceeded".
- **Evidence:** baseline `tests/ui/workspace.test.tsx > workspace route > accepts a well-formed project id` failed with exactly this error (422-pass/5-fail baseline).
- **Fix:** the subscription snapshot is now a value-stable string (section ids joined); the panel reads `page.sectionIds` for rendering.
- **Regression test:** the route test now passes; full suite 438/438.

#### C2. Failed persistence flush silently drops applied ops (data loss on reload)
- **Files:** `src/persistence/indexeddb-repository.ts`
- **Root cause:** `flush()` caught a failed transaction and requeued only `batch.filter(i >= opsToStore.length)`. A rejected Dexie transaction commits *nothing*, so the applied prefix of the batch was removed from the queue and never persisted — the edits existed in memory only and vanished on reload.
- **Fix:** the catch path requeues the **whole** batch before rethrowing.
- **Regression test:** `store-lifecycle.test.ts > a failed transaction does not drop ops that were folded into the batch`.

#### C3. Visiting `/p/<valid-but-unknown-id>` silently created and persisted an empty project
- **Files:** `src/app/store.ts`, `src/app/workspace/Shell.tsx`
- **Root cause:** `init()` wrote a snapshot whenever `load()` returned null. Creation is the intake flow's explicit job (`IntakeFlow` writes the snapshot before navigating); this path fabricated projects from URL typos, violating `design_plan (2).md` §5 ("Do not create a project simply by visiting a missing URL").
- **Fix:** `init()` no longer writes on miss; the store reports a `not-found` lifecycle and Shell renders a typed "Project not found" recovery screen. Nothing is persisted.
- **Regression test:** `store-lifecycle.test.ts > reports not-found … and creates NOTHING`.

### HIGH

#### H1. No store initialization lifecycle; failures invisible; duplicate init unsafe
- **Files:** `src/app/store.ts`, `src/app/workspace/Shell.tsx`
- **Root cause:** Shell called `void store.init()` — errors were unhandled promise rejections; `initialized` was set but never read; two concurrent inits each ran the full load path; components could dispatch against an uninitialized or failed store; the store never released its write lock on unmount (SPA navigation between two projects could permanently lock out the second).
- **Fix:** explicit lifecycle (`uninitialized | initializing | ready | not-found | error`), one shared in-flight init promise, Shell renders loading/not-found/error states so panels only mount on `ready`, keyboard shortcuts no-op unless ready+leader, and `dispose()` releases the lock and timers on unmount.
- **Regression tests:** `is safe to call init() concurrently and repeatedly`, `reports a typed error lifecycle when the stored project is unreadable`, `dispose releases the write lock…`.

#### H2. `dispatch()` did not enforce the single-writer policy
- **Files:** `src/app/store.ts`, `src/core/commands.ts`
- **Root cause:** `isLeader()` existed but nothing called it. A non-leader tab mutated local state, queued ops, and `appendOps` then silently dropped them — invisible divergence between tabs. AGENTS.md requires one writer per project with other tabs read-only.
- **Fix:** `dispatch()` fails closed with a typed `READ_ONLY` error when the tab holds no write lock in `ready`, and `BLOCKED` in `not-found`/`error`. New command error codes added to the existing typed union.
- **Regression test:** `rejects commands with READ_ONLY when the tab lost the write lock` (asserts zero mutation).

#### H3. Failed flushes were never retried and save status lied
- **Files:** `src/persistence/indexeddb-repository.ts`, `src/app/store.ts`
- **Root cause:** on failure both the store and the repository requeued ops but nothing ever scheduled a retry (the next flush only happened if the user kept typing). `appendOps` failures before the debounced flush left status stuck on `saving`. TopBar's "Save failed — retrying" copy described behaviour that did not exist.
- **Fix:** bounded retry with capped exponential backoff (5 attempts, 0.5 s → 8 s) at both layers; status goes to `error` on every failure path; a successful flush sets `saved` (clearing the error); ops are retained for recovery; flush is not re-entered concurrently.
- **Regression tests:** `recovers after a failed flush`, `retries are bounded…`, `persists a normal command end-to-end`.

#### H4. Repository `init()` registered duplicate page-level flush listeners
- **Files:** `src/persistence/indexeddb-repository.ts`
- **Root cause:** every store init re-added `visibilitychange`/`pagehide` listeners and re-opened the DB; a closed connection (version change, external delete) was never reopened, so later operations failed with `DataError`.
- **Fix:** idempotent `init()` (shared promise) plus transparent reconnect when the connection is closed.

### MEDIUM

#### M1. Canvas accessibility: aria-label masked real content names
- **Files:** `src/app/workspace/CanvasCard.tsx`
- **Root cause:** every rendered element carried `aria-label="<kind> element"`, so screen readers announced "heading element" instead of the heading text; it also broke role-based queries.
- **Fix:** explicit labels only on container kinds (section/card/navigation/form); content kinds derive their accessible name from content.
- **Test:** `renders resolved element content on the canvas` (baseline failure) now passes.

#### M2. "Edit spec" rendered as `<a href="#">`
- **Files:** `src/app/intake-flow/SpecPanel.tsx`
- **Root cause:** an in-page action without button semantics — no button role, no keyboard semantics, `href="#"` scroll-to-top hazard. Three baseline test failures pointed here.
- **Fix:** real `<button type="button">`. Tests: the three `SpecPanel.test.tsx` failures now pass.

#### M3. Malformed JSON artifact: `behaviour-state-report.json`
- **Files:** `.zcode/plans/behaviour-state-report.json`, `.zcode/plans/PIPELINE.md`
- **Root cause:** 11 JSON string values delimited with single quotes (first at line 150), plus two lines mixing quote styles. `PIPELINE.md` recorded the defect and blocked JSON-only orchestration on it.
- **Fix:** all 11 values repaired with no loss of content (mixed-quote lines preserved their inner quoting as literal text). All five `.zcode/plans/*.json` artifacts now parse with a real parser; `PIPELINE.md` updated.

#### M4. `AGENTS.md` contained an unrelated 78-line "AWS Agent Toolkit rules" block
- **Files:** `AGENTS.md`
- **Root cause:** pasted tooling boilerplate (AWS regions, SCPs, spend limits, `aws___search_documentation` skill routing) with zero relevance to Quil — a client-side browser app with no AWS code, config, or dependencies anywhere in the repository.
- **Fix:** block removed; every Quil-specific rule (architecture, module boundaries, performance contract, defensive coding, process, UI contract) preserved verbatim.

### LOW

#### L1. Test-isolation race in persistence tests
- **Files:** `tests/persistence/store.test.ts`, `tests/persistence/store-lifecycle.test.ts`
- **Root cause:** unawaited `indexedDB.deleteDatabase('Quil')` in `beforeEach` could wipe a snapshot seeded milliseconds later (only hidden by the old tests' 700 ms sleeps).
- **Fix:** deletion is awaited (resolving on success/error, not on `blocked`).

---

## 2. Verified non-issues (checked, no fix needed)

- **Command architecture** (`src/core/apply.ts`): single zod-validated command bus, commandId/candidateId idempotency, baseRev staleness checks, bounded history, post-apply invariant checking with rollback, exhaustive reducer switch with typed errors. No direct state mutation outside the bus was found in any workspace module.
- **AI output ingestion**: provider outputs pass through `src/modules/*/schemas.ts` (zod strict), `validateCandidate` re-validates at apply time (`apply_candidate`), `record_candidate` only appends to the bounded candidate trail, rejection never creates constraints, `supersede_decision` never deletes history. Prompt-injection surface is bounded (allowlisted slots/properties, evidence-substring checks in `apply_intake_update`).
- **Scope/precedence**: resolver is derived, deterministic, and covered by `tests/decisions/*` (including fuzz).
- **Serialization**: `serializeProjectState` is exported and canonical (Maps → entry arrays); checksum verification accepts the documented legacy FNV variant to keep old snapshots readable.
- **Security hygiene**: no `.env` is committed in this repository (only `.env.example` with safe placeholders); `.gitignore` already ignores `.env`/`.env.local`; no `dangerouslySetInnerHTML`, `eval`, or `new Function` anywhere in `src/`; no `import.meta.env` server-secret exposure; BYOK key handling in `src/app/byok.ts` never logs or embeds keys (plaintext-localStorage conflict is tracked separately, see REMAINING_BLOCKERS).

---

## 3. Remaining risks (documented, not fixed here)

| Risk | Where | Why not fixed here |
|---|---|---|
| BYOK key stored in plaintext localStorage vs AGENTS.md "never plaintext storage" | `src/app/byok.ts` | Needs a product decision (session-only storage vs. acceptance); changing storage mechanics silently logs users out. See REMAINING_BLOCKERS.md. |
| Dark-theme tokens vs Paper/Ink spec | `src/ui/tokens.css`, `src/ui/base.css`, `PRODUCT.md` §Capabilities | The spec conflict is resolved on paper (design_plan (2).md is canonical; PRODUCT.md defers to it), but re-theming is UI-phase work requiring the tokens migration. See DESIGN_IMPLEMENTATION_CONTRACT.md. |
| Non-leader tabs do not live-refresh after another tab writes | `src/persistence/indexeddb-repository.ts` (BroadcastChannel handler only sets status `unsaved`) | Reload-on-broadcast is a UI behaviour decision (banner + reload prompt); deferred to the UI phase by the architecture contract. |
| Mechanical pressed-state button treatment conflicts with the new design constitution | `src/ui/base.css` (`:active { translateY(3px) }`) | Visual change — belongs to the tokens migration, not this audit. |
| Bench budget `p95 < 2 ms` fails with invariant validation on the 2000-element fixture | `scripts/bench.ts` | Pre-existing (17.3 ms baseline vs 15.8 ms after changes — noise range). The production-sampled path (0.5 ms) passes. Needs a perf work item, not a UI blocker. |
| Production bundle is one 745 kB chunk | `vite build` warning | Pre-existing; code-splitting is UI-phase work. |

---

## 4. Verification evidence

All commands were actually executed; see `PRE_UI_VERIFICATION.md` for the full table. Summary:

- `npm run typecheck` — clean (exit 0), before and after.
- `npm run lint` — 0 errors, 33 pre-existing warnings, before and after.
- `npm test` — baseline **422 passed / 5 failed** → after fixes **438 passed / 0 failed** (47 files), including 11 new regression tests.
- `npx vite build` — succeeds (no `build` npm script exists; `vite build` run directly). 745 kB chunk warning is pre-existing.
- `npm run bench` — production path PASS (p95 0.5 ms < 2 ms); validated path FAIL is pre-existing and unchanged within noise.
- JSON validation of all `.zcode/plans/*.json` — 5/5 parse OK.
- Baseline bench re-run via `git stash` to confirm no perf regression from the dispatch gate.

---

## 5. Modified files

| File | Change |
|---|---|
| `src/app/store.ts` | Lifecycle, not-found, dispatch gates, bounded retry, dispose |
| `src/persistence/indexeddb-repository.ts` | Requeue-all, bounded retry, re-entrancy guard, idempotent init, reconnect, appendOps error status |
| `src/core/commands.ts` | `READ_ONLY` / `BLOCKED` error codes |
| `src/app/workspace/Shell.tsx` | Lifecycle screens, read-only banner, dispose, shortcut gating |
| `src/app/workspace/LayersPanel.tsx` | Stable snapshot string |
| `src/app/workspace/CanvasCard.tsx` | Accessible-name fix |
| `src/app/intake-flow/SpecPanel.tsx` | Real button for Edit spec |
| `AGENTS.md` | AWS block removed (78 lines) |
| `.zcode/plans/PIPELINE.md` | JSON-repair note + pre-UI phase |
| `.zcode/plans/behaviour-state-report.json` | 11 single-quote values repaired |
| `tests/persistence/store.test.ts` | Explicit seed; awaited DB deletion |
| `tests/persistence/store-lifecycle.test.ts` | New: 11 regression tests |
