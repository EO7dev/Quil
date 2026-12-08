# CONTRACT-EXTRACT-001 ledger

Task: extract QUIL_FUNCTIONALITY + QUIL_UI_PROPS contracts and reconcile them.
Prompt: `.zcode/plans/contract-extraction-prompt.md`. Branch: `contract/extract-001` (from `main` @ a1fce71).
Operators: [LOGIC_OWNER]=@EO7dev, [UI_OWNER]=@EO7dev (single-owner phase per docs/COLLABORATION.md).

## Phase 0 — survey (2026-12-08)

- Step 0.1 clone+branch: cloned EO7dev/Quil, `main` @ a1fce71, branch `contract/extract-001`; prompt saved to `.zcode/plans/contract-extraction-prompt.md` (operator-supplied text, committed with Phase 1). `npm ci` OK.
- Step 0.2 baseline: `tsc --noEmit` clean; `eslint` 0 errors / 57 warnings (baseline warnings = 57, no-new-warnings gate uses this); `lint:tokens` clean (104 tokens); vitest full run #1: 1 failed / 744 passed (flake in tests/ui/phase6-responsive.test.tsx "left drawer elevated", passes in isolation ×2 and in full-run #2); run #2: 745/745 passed. layers.test.ts 11/11 ✓. Baseline test multiset = 745 tests / 73 files.
- Step 0.3 inventory (script /tmp/zcode-inv.tsx, runtime zod walk + regex survey):
  - Commands: `designCommandSchema` union = 25 types (24 leaf + `batch`); set == WORKSPACE_STATE_CONTRACT §2.1 list exactly.
  - Error codes: `commandErrorCodes` = 25 (23 core + READ_ONLY, BLOCKED store-lifecycle).
  - `ProjectState`: 28 top-level fields (state.ts:124-155); `bounds` in state.ts:156+.
  - Engine barrel: 48 exports (≈25 fn, 2 class, 3 const, 18 type) — Phase 2 verifies mechanically.
  - UI: 39 exported components in src/app+src/pages, 5 hooks in controller.tsx, 21 primitives in src/ui; 9 files declare named `*Props`; 23 files read engine/hooks ambiently; 42 dispatch call lines in 16 files; 50 `as never` lines (0 `as any`).
- Step 0.4 hypotheses: H1 CONFIRMED (dispatch(command: unknown) store.ts:164; counts 50 casts / 42 sites vs prompt's ≈66/≈49 — lower, direction confirmed). H2 REFUTED (union = 25, §2.1 = same 25 by name; payload-level drift still possible → D4 in Phase 4). H3 PARTIAL (apply-messages.ts self-declares compile-time exhaustive, covers 25; wiring check deferred to D1/Phase 4). H4 CONFIRMED (9 named *Props vs ≈12 claimed; ambient hooks dominate: 15 files via useWorkspace*/controller).
- Step 0.5 risks: flaky responsive test (recorded, not fixed — task changes no product code); lint has 57 pre-existing warnings (gate = no NEW warnings).

## Phase 1 — (not started)
- Step 1.1 kit: types/ids/write/check/annotations TS modules; deterministic JSON (sorted keys+arrays, LF, no timestamps); MD twin renderers with planned-block separation; package.json += contract:generate, contract:check (SHARED FILE EDIT, reported). Skeleton mode `--skeleton` for bootstrap artifacts.
- Step 1.2 adversarial tests tests/contract/kit.test.ts: 13 tests (determinism, id scheme, evidence bounds/symbol, dup ids, dangling refs, closed-while-open, planned-source, curation, annotation dangling, actionability, redaction incl. git-sha exclusion from base64 pattern, twin separation). All pass.
- Step 1.3 gate G: tsc clean; lint 57 warnings == baseline; lint:tokens clean; vitest 758/758 (74 files; baseline 745 + 13 contract); G5 diff empty; generate --skeleton twice byte-identical; contract:check green (bootstrap gating: coverage/closed-world activate when artifacts have content — documented in check.ts).
- Step 1.4 commit phase 1 (kit + skeleton artifacts + plans). Deviation noted: generate.ts/check-main.ts committed with Phase 2/3 (they import builders); package.json scripts reference check-main (CI runs `npm test` only — no impact on CI).
