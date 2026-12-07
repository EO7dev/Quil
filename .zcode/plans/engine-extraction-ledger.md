# Engine-extraction ledger (ENG-EXTRACT-001)

Append 3-6 lines per step: step, files, commands + results, decisions, open risks.
This ledger lets a fresh session resume without re-reading the repo.

## Phase 0 — baseline and plan (2026-12-07)

**Operator placeholders not yet filled:** [LOGIC_OWNER], [UI_OWNER], [GITHUB_LOGIC_HANDLE], [GITHUB_UI_HANDLE]. MAIN_BRANCH resolved to `main`.

**Branch:** `refactor/engine-layer` created from `main` @ ef6110b (Merge PR #21 feat/byok-real-models). Tree clean.

**Baseline commands (all exit 0):**
- `npx tsc --noEmit`: 0 errors.
- `npm run lint`: 0 errors, **57 warnings** (baseline count to compare against).
- `npm run lint:tokens`: OK (104 tokens, chrome sources clean).
- `npm run lint:contrast`: OK (e.g. `--accent on --panel` 7.68:1; all pairs pass).
- `npx vitest run --reporter=json`: 261 suites, **683/683 passed**, 0 failed, 0 skipped. JSON at `/tmp/zcode-tests-baseline.json` (sandbox-local; regenerate if the session is recycled).
- `npm run bench` ×3 (set_property, 2000-element fixture, 500 iters):
  - production config (no invariant validation): p95 = 0.529 / 0.510 / 0.491 ms → budget p95 < 2 ms **PASS**.
  - dev config (with invariant validation): p95 = 15.5 / 17.7 / 15.7 ms → bench script prints FAIL for its own "with validation < 2 ms" line, but `docs/PERF.md` explicitly marks that config "n/a (full validate is O(n))"; the 2 ms budget applies to the production configuration. Recorded as pre-existing, not a regression.
- `npx vite build`: exit 0, built in 4.5 s.

**F1–F6 re-verification (all confirmed, with deltas):**
- F1 ✓ all 8 non-React logic files (`store`, `command-id`, `resolve`, `element-ops`, `llm-transport`, `byok`, `provider-config`, `verified-models`) import no React.
- F2 ✓ UI→infrastructure edges found: IntakeFlow→modules/intake + mock-provider + persistence (L13–15); SpecFlow→modules/intake + variants/provider (L27,29); Projects.tsx→persistence (L13–14); Shell→persistence/repository (L43) + constructs store (L552); load-errors→persistence (L5); Settings→app/byok (L17–23) + llm-transport (L24) + verified-models (L26). **Delta:** `app/provider-config.ts` also imports `modules/*` (4 edges) — legal after it moves to `engine/ai/`.
- F4 ✓ IntakeFlow applies `applyCommand` at L230 on a locally built state. **Delta:** `SpecFlow.tsx` L22 imports `applyCommand` but never uses it (unused import; removal is a no-behaviour-change fix, flagged for Phase 2).
- F5 ✓ test import counts: command-id 25, store 19, byok 6, llm-transport 4, element-ops 1, verified-models 1 (provider-config referenced by 4 test files). Six `vi.mock` sites confirmed: phase10-review, phase12-golden-flow, GeneratePanel, phase7-screens (`provider-config`), settings-provider, settings-model-combobox (`llm-transport`).
- F6 ✓ `scripts/token-lint.mjs` hard-codes `src/app/colour.ts` + `src/app/element-ops.ts` exclusions (L66–67), scans `['src/ui','src/app','src/pages']` (L73, 166), and references `src/app/workspace/DecisionList.tsx` (L137); `tests/lint/token-lint-*.test.ts` reference `src/app/workspace/*` paths (2 sites).

**Import graph (src/**, static import edges by layer):**
app→app 125, app→core 50, app→modules 8, app→persistence 5, app→ui 38, pages→app 5, pages→core 1, pages→persistence 2, pages→ui 6, modules→core 14, modules→modules 37 (self/sibling — sibling imports are within-module files; modules import core only across modules), persistence→core 8, ui→ui 20, core→core 73. **`src/ui` imports nothing outside `ui`** — matrix-clean already.

**Delta:** `src/app/resolve.ts` is imported by **no file in src/ or tests/** (dead code; wraps `createResolverMemo`/`resolveElement`). Move map says move it to `engine/resolve.ts`; operator question recorded — move as instructed (zero risk) or delete.

**Component audit (Phase 0 step 4, report only):**
- Known F3 six confirmed with corrected ranges: IntakeFlow `handleUserTurn` 87–141, `handleApproveStack` 200–280 (deterministic core 215–265); SpecFlow `handlePageTurn` 117–150, `suggestSpec` 152–~217 (pure mapping 170–196); GeneratePanel `generate` 183–268, `approve` 270–318 (`scopeFor` 276–280 pure). All PARTIAL: extract the deterministic core; UI keeps setState/timers/navigate/strings.
- Additional candidates passing all three rubric criteria (operator approval required before extraction — prompt §12): LeftNav `coverageOf` 45–53, `frameStatusText` 63–73; Inspector `sourceOf` 163–169, duplicate-command builder 540–556; RulesSurface `representativeElement` 34–44, filter pipeline 88–103; ReviewBoard `isStale` 94–99, `validationLabel` 28–40, `reject` 60–79; SpecPanel `nextMoveSectionOp` (from `moveSection` 168–181); ToolStrip insert-target resolution (core of `insertElement` 41–67).
- Duplications observed (candidates for one engine function each, out of scope unless approved): contradiction-fix dispatch pattern ×3 (RulesSurface 115–130, DecisionList 55–91, ReviewBoard 247–258); `instantiate_spec_skeleton` ×2 (CanvasCol 52–61 = SpecPanel 184–194); `record_candidate` construction ×2-3 (GeneratePanel 167–181, ReviewBoard 61–73); repeated `err instanceof Error ? err.message : fallback` mapping.
- NO verdicts (stay UI): Shell Escape/overlay/persistPanel, CanvasCard resolver wrapper + DOM overlay, formatting helpers, controller-preview `select`, TopBar undo/redo wrappers.

**Decisions:** MAIN_BRANCH = `main`. Branch created before baseline so baseline belongs to the branch. Ledger committed on the branch (docs-only; keeps tree clean).

**Open risks:** none blocking Phase 0. Phase 2 must regenerate the vitest baseline JSON if the sandbox was recycled (path above is /tmp).

## Phase 1 — guardrails (2026-12-07)
- Added tests/lint/layers.test.ts (zero-dep import scan; matrix incl. applyCommand ban, engine cycle check, allowlist ratchet with stale-entry check). 11/11 pass.
- layers.allowlist.json: 17 live violations recorded (store→persistence, provider-config→modules, IntakeFlow/SpecFlow/Shell/load-errors/Projects edges).
- Gate G: tsc 0; lint 0 errors/57 warnings (=baseline); tokens/contrast OK; full suite 694 passed (683 baseline + 11 new), multiset compare: 0 missing, 0 changed, 11 added. G5 diff empty.
- Ops note: sandbox recycle flips tracked files to mode 100755 with zero content diff; `git restore .` fixes. /tmp is volatile — baseline JSON moved to /home/z/my-project/zcode-tests-baseline.json (reconstructed by filtering layers.test.ts out of the Phase-1 run; original ef6110b run died with /tmp loss). git worktree + symlink/copy of node_modules blocked by sandbox (symlinks forbidden) — use the reconstruction method.
- Commit: test(lint) layer-boundary ratchet.

## Phase 2 — mechanical move (2026-12-07)
- Commit A: git mv 8 src files (4 -> engine/, 4 -> engine/ai/) + 4 test files -> tests/engine/; 116 import/vi.mock specifier rewrites via /home/z/my-project/scripts/zcode/move.mjs (dry-run -> oracle tsc). token-lint.mjs: element-ops hex exemption removed, SCAN_ROOTS/HEX_EXEMPT exported, tests/lint/token-lint-paths.test.ts added (2 tests).
- Commit B: src/engine/index.ts barrel (exact UI symbols + PersistenceError/ProjectSummary re-exports); 25 UI files -> barrel (52 rewrites + merge); SpecFlow unused applyCommand import removed, allowlist 17->10 entries.
- Sabotage check: vi.mock('../../src/engine/ai/llm-transport-SABOTAGE') -> test FAILS; revert -> passes. Mocks intercept.
- Gates: tsc 0; vitest full green, multiset 0 missing/0 changed/13 added; lint:tokens OK; bench x3 production p95 0.518ms (baseline 0.491-0.529, within 10%). G5 lower-layer diff empty.
- Script lessons (for rerun): resolveSpec must treat MOVE keys as resolvable after mv; moved files need INVERSE-map re-depthing of their own relative imports; 'from' regex needs \s* before quote; head capture must exclude the old string.

## Phases 3-4 (2026-12-07)
- Phase 3: engine/projects.ts door (listProjects/deleteProject/persistNewProject/createWorkspaceStore/createIntakeStore); Shell, Projects, IntakeFlow, load-errors on the barrel; allowlist 10->5.
- Phase 4a: engine/usecases/create-project.ts buildProjectFromIntake (Result union); 14 tests; allowlist 5->4. Test findings: command schema rejects page names with control chars (fail closed); slug runs collapse to '-'; intakeRev +2 (set_slot+confirm).
- Phase 4b: engine/usecases/intake-turn.ts runIntakeTurn (DI provider, scope re-scoping, byok classification); IntakeFlow/SpecFlow keep their own fallback strings ('Intake turn failed' vs 'Page question failed') via provider-throw raw error; SpecFlow modules imports gone via barrel re-exports (createIntakeSession, TurnQuestion, VariantProvider); 7 tests (step mocked); allowlist 4->1. Note: page-scope set_intake_slot requires the page to exist ('missing page' rejection).
- Phase 4c: engine/usecases/page-spec.ts buildPageSpecFromSuggestion; validation errors as data (UI keeps 'Suggested spec failed validation: '); 7 tests. Real validatePageSpec rules: duplicate section key, singleton hero, header-first/footer-last, custom-roleLabel coupling; empty sections/elements are VALID.
- Phase 4d: engine/usecases/variants.ts proposeCandidates (GENERATION_TIMEOUT_MS + AbortController moved in; caller signal merged) + approveCandidate (scope mapping, apply_candidate, record approved); ControllerCandidate = VariantCandidate alias in controller.tsx; 10 tests. Findings: button def allows ONLY bgColor/textColor/radius/fontWeight (label not allowed; all required); apply_candidate records DECISIONS (node.props unchanged; resolution derives) and cleanly REBASES stale baseRev onto disjoint props (ok:true).
- Lint deviation caught + fixed: unused newId import in IntakeFlow (+1 warning) removed -> exactly 57 (= baseline). Bench x3: p95 0.494ms (baseline 0.491-0.529). Multiset: 0 missing/0 changed/51 added (all new engine tests). Remaining allowlist: 1 entry (IntakeFlow -> modules/intake/mock-provider, demo-provider choice at call site).
- Commits: Phase 3 persistence door; 4a create-project; 4b intake-turn; 4c page-spec; 4d variants.

## Phases 5-6 + final (2026-12-07)
- Phase 5: ESLint boundary blocks (engine framework-free; UI = barrel only + no applyCommand; ui = ui only). Last allowlist entry cleared by moving the labelled demo fallback into engine/ai/provider-config.ts (resolveIntakeProviderOrDemo); phase7-screens vi.mock extended with importOriginal + the new export. layers.allowlist.json now []. 11 ESLint boundary tests (violate+clean per rule). Minimatch lesson: bare specifier '../persistence' needs both '**/persistence' and '**/persistence/**' patterns; deep engine ban = '**/engine/*' + '**/engine/*/**'.
- Phase 6: docs/ARCHITECTURE.md, docs/COLLABORATION.md, docs/templates/FEATURE_CONTRACT.md, docs/adr/0001-engine-layer.md, src/engine/README.md, .github/CODEOWNERS (both owners @EO7dev), .github/pull_request_template.md, AGENTS.md module-boundary + stop-and-ask amendments, pre-ui/workspace contract repath (incl. removing the stale src/app/editor.tsx reference), README layout section, changelog entry. Doc path check passes (all backticked paths exist).
- Final S1-S7: S4 (lower layers diff vs main) EMPTY; S6 (package.json/lock diff) EMPTY; S1 multiset 0 missing/0 changed/62 added (all new engine/lint tests), UI user-facing strings byte-identical (only import specifiers + error-code discriminators + moved comments differ); S2/S3 proven by empty-allowlist layers test + ESLint boundary tests; S5 bench x3 production p95 0.494-0.508 ms vs baseline 0.491-0.529 (within 10%); S7 doc check green.
- Final suite: 745 tests passing (683 baseline + 62 added), 0 failed, 0 skipped. Lint 57 warnings = baseline, 0 errors. tokens/contrast clean. vite build green.
- Operator TODOs: enable "Require review from Code Owners" in branch protection; announce the path map before merging; rebase-merge (not squash) to keep rename history.
