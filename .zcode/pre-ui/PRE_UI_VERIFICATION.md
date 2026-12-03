# Pre-UI Verification Log

**Date:** 2026-12-03 · **Branch:** `chore/pre-ui-readiness` · Working directory: repository root.

Every row records a command that was actually executed and its observed result. Nothing here is projected or assumed.

| # | Command | Result | Notes / limitations |
|---|---|---|---|
| 1 | `npm ci --no-audit --no-fund` | Installed from the existing `package-lock.json`; no lockfile or version changes | Network available in this environment |
| 2 | `npm run typecheck` (baseline, pristine tree) | **Exit 0** — clean | — |
| 3 | `npm run lint` (baseline) | **Exit 0** — 0 errors, 33 warnings (all pre-existing `no-unused-vars`-class warnings in tests) | Warnings left untouched: suppressing them was out of scope |
| 4 | `npm test` (baseline) | **5 failed / 422 passed** (2 files failing: `tests/ui/workspace.test.tsx`, `tests/ui/SpecPanel.test.tsx`) | Failures diagnosed, not suppressed; root causes in PRE_UI_AUDIT C1, M1, M2 |
| 5 | `npx vite build` (baseline not run separately) | **Success** in 3.54 s | There is no `build` npm script (`scripts: bench, dev, lint, test, typecheck`); the production build was run directly via `npx vite build`. Warning: single 745 kB JS chunk — pre-existing |
| 6 | `npm run bench` (after fixes) | p50 4.6 ms / p95 15.8 ms (invariant validation on) · **p50 0.44 ms / p95 0.52 ms (production path, budget PASS)** · budget FAIL for the validated path | Budget FAIL is **pre-existing**: re-verified on the pristine tree via `git stash` → p95 17.3 ms (same FAIL, within noise of 15.8 ms) |
| 7 | `node -e "JSON.parse(...)"` per file for `.zcode/plans/*.json` (after repair) | **5/5 OK** (`behaviour-state-report`, `design-constitution-report`, `design-plan`, `raw-surface-report`, `ui-surface-graph`) | Baseline: `behaviour-state-report.json` failed to parse (11 single-quoted values, first at line 150) — repaired |
| 8 | `npm test` (after fixes) | **438 passed / 0 failed**, 47 files | Includes 11 new regression tests in `tests/persistence/store-lifecycle.test.ts` |
| 9 | `npm run typecheck` (after fixes) | **Exit 0** — clean, no `any`/`@ts-ignore` introduced | — |
| 10 | `npm run lint` (after fixes) | **Exit 0** — 0 errors, same 33 pre-existing warnings | No lint rules weakened |
| 11 | `npx vite build` (after fixes) | **Success** | Same pre-existing chunk-size warning |
| 12 | `git diff` review per changed file | 11 files changed, +506/−149; reviewed hunk-by-hunk | History: baseline `6a974b3` → `e14d662` store → `877cfb9` persistence → `c284314` workspace → `a668845` docs → `100c095` tests |

### Environment limitations

- No browser-level multi-tab test run: Web Locks and BroadcastChannel behaviour is exercised via the in-process `FallbackLock` and unit tests (jsdom has neither API). True two-tab integration needs a Playwright run, which is a UI-phase verification item per design_plan §9.
- `npm run bench` measures the resolver/dispatch path on a 2000-element fixture in Node (tsx), not in-browser frame timing.
- The repository archive contained no committed `.env` (verified via `git ls-files`); `.env.example` is present with placeholders. Rotation check: no credentials exist in the repository, so nothing required rotation. The sandbox workspace outside this repo has an unrelated `.env` with a local SQLite path (`DATABASE_URL=file:...`), which is not part of Quil and was not copied, printed beyond this factual note, or modified.

### Baseline failing tests → resolution map

| Baseline failure | Root cause | Status after fixes |
|---|---|---|
| `workspace.test.tsx > workspace route > accepts a well-formed project id` | Infinite re-render: `LayersPanel` unstable `?? []` snapshot (C1) | Passes |
| `workspace.test.tsx > canvas renders the document > renders resolved element content` | `aria-label` masked accessible names (M1) | Passes |
| `SpecPanel.test.tsx > Edit spec toggles into inline editing mode` | `<a href="#">` instead of button (M2) | Passes |
| `SpecPanel.test.tsx > updating a section purpose dispatches edit_page_spec` | Same (M2) | Passes |
| `SpecPanel.test.tsx > shows an error when the spec command is rejected (stale version)` | Same (M2) | Passes |
