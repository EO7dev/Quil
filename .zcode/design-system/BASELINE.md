# Phase 0 Baseline — Quil build status before DEC-019 work

**Date:** 2026-12-05 · **Branch:** `phase-0-baseline-dec019` (from `main` @ `c44228f`) · **Node:** sandbox linux x64
**Purpose:** record the true baseline of the five gating commands before any DEC-019 / anti-slop enforcement work (fulfils ASM-005 and PLAN-VALIDATION-REPORT §6: "Phase 0 of implementation re-runs and records the true baseline").

## Command results (exact output summaries)

| # | Command | Result | Exit | Output summary |
|---|---|---|---|---|
| 1 | `npm run typecheck` | **PASS** | 0 | `tsc --noEmit` — no output, no errors. |
| 2 | `npm run lint` | **PASS** (0 errors) | 0 | `✖ 28 problems (0 errors, 28 warnings)` — all 28 are `@typescript-eslint/no-unused-vars` warnings (`Button`/`Chip`/`ToggleGroup`/`ScopePickerProps`/`useMediaQuery`/`current`/`captured`/`appliesTo`/unused args). No errors. |
| 3 | `npm run lint:tokens` | **PASS** | 0 | `token-lint: OK (103 tokens, chrome sources clean)` |
| 4 | `npm test` | **PASS** | 0 | `Test Files  47 passed (47)`, `Tests  446 passed (446)`, duration ~62 s. No failures. |
| 5 | `npm run bench` | **PASS on the budgeted path** | 0 | Phase 1 bench, 500 × `set_property` on 2,000-element fixture: with invariant validation p50 4.988 ms / p95 17.509 ms / max 32.263 ms; without validation p50 0.581 ms / p95 0.637 ms / max 9.177 ms. `Budget p95 < 2 ms (no validation): PASS`; `Budget p95 < 2 ms (with validation): FAIL` — see "Known pre-existing conditions" below. |

## Known pre-existing failures / conditions (by name)

1. **Bench "with validation" row exceeds the 2 ms budget (p95 17.509 ms).** Not a regression and not counted as a budget violation by the contract: `docs/PERF.md` states the 2 ms budget "applies to the command path (production configuration)" and full invariant validation "is intentionally O(n) and runs only in dev/tests" — the with-validation row is marked `n/a` in PERF.md's own tables. Recorded here verbatim because the bench script prints the FAIL line.
2. **28 pre-existing lint warnings** (0 errors) from `@typescript-eslint/no-unused-vars`. Files include `src/app/workspace/Lock.tsx`, `QuestionCard.tsx`, `ScopePicker.tsx`, `ScreenTabs.tsx`, `Shell.tsx`, `src/core/contradictions.ts`, `tests/modules/llm-adapters.test.ts` and others. `ScopePicker.tsx` is already retired per CNF-010 but still on disk — warnings, not errors; left untouched by Phase 0.
3. **Anti-slop violations present in chrome sources (DEC-019 class violations, currently unenforced).** Survey before this phase (grep of `src/ui`, `src/app`, `src/pages`): `src/ui/base.css:70` `opacity: 0.5`; `src/ui/primitives/Button.tsx:65` `filter: hoverFilter` (brightness filter); `src/ui/primitives/Toast.tsx:66` and `Tooltip.tsx:103` fractional opacity; `src/app/workspace/DecisionList.tsx:192` `opacity: dimmed ? 0.55 : 1`; `src/app/workspace/ScreenTabs.tsx:44` raw `zIndex: 50` (z tokens `--z-*` exist in `tokens.css` L142–151); `src/ui/tokens.css:135–136` shadow tokens `--shadow-1`/`--shadow-2` via rgba(). These become findings of `token-lint` report mode; they are NOT enforced (exit 1) until DEC-019 is approved — see DEC-019 §1.1 in `DECISION-AND-RISK-REGISTER.md`.
4. **No failing test suites, no typecheck errors, no lint errors** — nothing else pre-existing.

## Relation to the register

- Resolves ASM-005 ("All existing tests pass at planning time — baseline not re-run"): re-run on 2026-12-05, all green.
- Confirms PLAN-VALIDATION-REPORT §6's expectation that Phase 0 records the true baseline before IMP-002.
