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
- Step 2/3.1 extraction engine: extract-facts.ts (zod walker + handler scan + TS Program engine-barrel hash), extract-ui.ts (props via checker on Program-attached ASTs — detached-parse bug found & fixed; helper-module dispatch attribution: shortcuts→Shell, gestures→pseudo-surface), build-functionality.ts, build-ui.ts (D4 static check), generate.ts, check-main.ts.
- Step 2/3.2 annotations: functionality.json (132 curated: outcomes from apply-messages copy table, state uiAccess, engine API, limits), ui.json (42 curated purposes/states/mountedIn/hotPath).
- Step 2/3.3 coverage numbers: 131 FN entries (25 CMD, 25 ERR, 26 STATE, 24 LIM, 31 engine API + error-surface event), 42 UI entries, 94 props, 131 needs, 41 dispatch sites, 23 primitives.
- Step 4.1 reconcile: stable auto-id allocation; curated pass by id (dismiss U-001 D7 sanctioned imports; verify U-007 D1 via controller.readOnly/lifecycle gating); runtime-verified U-006 batch/baseRev bug (safeParse fails: "Unrecognized key 'baseRev'"); new curated U-009 (flaky responsive test), U-010 (gestures.ts dead module).
- Step 4.2 result: 8 open issues (2 major: D4 batch bug, D5 untyped boundary; 3 minor; 3 info), 147 MATCHED + 2 CLOSED.
- Step G (phases 2-4): tsc clean; lint 57 == baseline; tokens OK; vitest 763/763 (745 baseline + 13 kit + 5 D4); G5 empty; generate deterministic; contract:check OK.
- Deviation note: phases 2/3 share one commit (extraction engine + both curation sets); phase 4 commit = reconciliation. Intermediate commits reference later files only via untracked working-tree state (documented at step 1.4).
- Step 5.1 docs/contract/README.md (usage, rules, workflow, generator map; written pre-pause, verified against final design).
- Step 5.2 shared-file amendments (all flagged): AGENTS.md += product-contract section; docs/COLLABORATION.md += contract-kit steps in change classes + workflow; docs/templates/FEATURE_CONTRACT.md += provenance note; .github/pull_request_template.md += generate/check checklist item; .github/CODEOWNERS += docs/contract + scripts/contract (shared); changelog.md += entry.
- Step 5.3 CI wiring: .github/workflows/node.js.yml now runs contract:generate + contract:check before npm test; tests/contract/drift.test.ts enforces S4 byte-identity inside npm test (sourceCommit/raisedAt normalized — they track HEAD and are validated separately by HEADER_COMMIT).
- Step 5.4 gate G: tsc clean; lint 57 == baseline (dropped unused fs import); tokens OK; vitest 764/764 (745 baseline + 19 contract); G5 empty; contract:check OK.
- Correction: build-reconcile.ts was missed by the phase-4 commit (untracked) — committed here.
- Step 6.1 final record. Deliverables: docs/contract/ (8 artifacts + README.md + annotations/{functionality,ui,reconciliation}.json), scripts/contract/ (12 modules), tests/contract/ (kit 13, D4 5, drift 1), 4 shared-file amendments + CI step. Product code (src/, design/, tests/ui|app|engine|core, configs): ZERO diff across ffc66de..90eeca1.
- Final counts: FN 132 entries (25 CMD / 25 ERR / 26 STATE / 24 LIM / 31 engine API incl. error-surface event), UI 42 entries / 94 props / 131 needs / 41 dispatch sites / 23 primitives; reconciliation: 8 open issues (2 major, 3 minor, 3 info) + 149 RESOLVED (147 MATCHED, 2 CLOSED).
- Known property (documented in README §Staleness): committed artifacts record the sourceCommit they were generated at; after any commit that changes HEAD, `contract:check` flags HEADER_COMMIT locally until `npm run contract:generate` — CI always regenerates before checking, so CI is green. The S4 drift test normalizes provenance hashes and enforces byte-identity of everything else.
- Reviewer quickstart: `npm install && npm run contract:generate && npm run contract:check && npx vitest run tests/contract && npm test`.
