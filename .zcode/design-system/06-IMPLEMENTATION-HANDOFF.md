# Stage 6 — Implementation Handoff

**Stage:** 6 of 6 · **Status:** `APPROVED` (as a plan; reconciled to Deep Obsidian, IMP-001, 2026-12-04) · **Depends on:** Stages 1–5 · **Feeds:** execution
**Machine-readable backlog:** `json/implementation-backlog.json` (canonical task data; this document is the human narrative — generated from the same data and consistency-checked).

---

## 1. Objective

Convert the five design stages into an implementation-ready execution plan: a dependency graph, a task-level backlog with stable IDs, engineering safeguards, a layered test strategy, visual-regression and debugging procedures, and completion criteria. Execution began gated on the decision gate (IMP-001), which is **now closed** (2026-12-04 authority reconciliation); execution itself remains `NOT_STARTED` and additionally requires the IMP-002 token sheet.

## 2. Dependency graph

```
IMP-001 (decision gate — CLOSED 2026-12-04: DEC-002/003/004/014/018 `APPROVED` via the authority reconciliation)
   └► IMP-002 token sheet migration ─► IMP-003 token lint + Tailwind mapping
         └► IMP-012 primitives restyle
               └► IMP-004 shell grid re-composition ─► IMP-005 header decomposition
                     └► IMP-006 controller contract
                           ├► IMP-007 left panel ─► IMP-011 narrow subscriptions (ongoing per surface)
                           ├► IMP-008 right dock
                           ├► IMP-009 activity strip
                           └► IMP-010 responsive + focus mode
                                 └► screen phase (parallelizable within file-ownership limits):
                                     IMP-013 Landing   IMP-014 Projects   IMP-015 Discovery
                                     IMP-016 Blueprint  IMP-017 Canvas chrome  IMP-018 Inspect
                                     IMP-019 Build ─► IMP-020 Review ─► IMP-021 Rules
                                     IMP-022 Settings/recovery
                                     IMP-023 palette + keyboard completion
                                           └► IMP-024 hardening (a11y, perf, screenshots, golden flow)
```

- **Blocking:** IMP-001 is closed (2026-12-04 reconciliation) and no longer blocks; the active style gate is the IMP-002 token sheet; IMP-006 blocks all re-parenting; IMP-019 blocks IMP-020 (candidates must exist to review).
- **Parallelizable (2–3 active implementation agents max, explicit file ownership per `design-plan-report.md` §7):** {IMP-013, IMP-014, IMP-015}, {IMP-007, IMP-008}, {IMP-018, IMP-019}, {IMP-021, IMP-022}.
- **Shared dependencies:** tokens (IMP-002) and the controller (IMP-006) are shared — changes after downstream work starts require orchestration approval.
- **High-risk tasks:** IMP-002 (every surface depends on it), IMP-006 (state consolidation — regression-prone), IMP-020 (scope/approval semantics), IMP-011 (subscription narrowing can change render timing).

## 3. Task backlog (IMP-001 … IMP-024)

Field key per task: **Obj**ective · **Src** files · **Dep**ends · **Chg**anges · **Con**straints · **Tst**ests · **Acc**eptance · **Fail**ure modes · **Dbg** · **Rb** rollback. Traceability (DEC/CMP/SCR/TOK/INT refs) is in the JSON.

| ID | Task (Obj) | Src | Dep | Chg / Con / Tst / Acc / Fail / Dbg / Rb |
|---|---|---|---|---|
| IMP-001 | Decision gate: obtain user sign-off on DEC-002/003/004/014/018; amend authority docs per register §2 | `.zcode/design-system/*`, authority docs | — | Chg: none (documents). Con: authority docs amended only after approval, never silently. Tst: register statuses updated. Acc: all five decisions APPROVED. Fail: silent divergence. Dbg: diff register vs docs. Rb: revert doc amendments. **Status: `COMPLETED` via the documentation reconciliation (2026-12-04)** — all five decisions `APPROVED` (user approval, IMP-001 mandate); register §2 amendments executed (see `AUTHORITY-RECONCILIATION-REPORT.md`); documentation only, no source changes |
| IMP-002 | Re-issue `tokens.css` + `base.css` to the approved Deep Obsidian token sheet (01 §5.1); fix 4 undefined-token usages; remove mechanical press; remove light media block | `src/ui/tokens.css`, `src/ui/base.css`, `src/ui/primitives/ToggleGroup.tsx`, `Input.tsx`, `src/pages/Landing.tsx`, `Projects.tsx`, `Settings.tsx`, `src/app/intake-flow/IntakeFlow.tsx` | IMP-001 (closed) | Chg: token values per Stage 1 §5–8. Con: no component-API changes; reduced-motion block preserved. Tst: TST-001. Acc: token lint green; contrast script passes; typecheck/lint/test green. Fail: missed raw-value consumer → visible style break. Dbg: grep `var(--` and raw hex. Rb: git revert single commit |
| IMP-003 | Token lint + Tailwind mapping (fail on undefined tokens/raw hex in `src/ui`, `src/app`, `src/pages`; map or prune shadcn HSL block) | `tailwind.config.js`, eslint config | IMP-002 | Tst: TST-002. Acc: lint fails on seeded violation. Fail: lint too broad → false positives. Dbg: run on one file. Rb: disable rule, file issue |
| IMP-004 | Shell grid re-composition (52/48/272/788/332; separators; breathing; scroll independence) | `src/app/workspace/Shell.tsx` | IMP-002, IMP-003 | Con: layout numbers ±2px; no absolute structural positioning. Tst: TST-012. Acc: DOM measurements + screenshot. Fail: double offsets/gaps persist. Dbg: inspect computed grid. Rb: revert |
| IMP-005 | Header decomposition: TopBar → AppHeader (CMP-002..006); un-fix; mode switch; no export; Preview inert | `TopBar.tsx` | IMP-004, IMP-006(partial) | Con: save-status source unchanged (repository only); hit areas per DEC-004 (`APPROVED`): 28px desktop min hit area, 44px touch only. Tst: TST-013/019. Acc: header fields match authority; hit areas per DEC-004. Fail: no-op controls appear. Dbg: capability-honesty audit. Rb: revert |
| IMP-006 | Controller contract: consolidate `activePageId, selectedId, mode, dockVisibility, zoom, tool, candidatePreview, requestState`; selector hooks; consolidate AIRail/CanvasCol local states | `Shell.tsx`, `CanvasCol.tsx`, `AIRail.tsx` | IMP-004 | Con: no second controller; no document copies; Object.is-stable selectors. Tst: TST-012/014/016. Acc: single ownership grep passes. Fail: infinite re-render (fresh-allocation selector — PRE_UI_AUDIT C1 pattern). Dbg: React profile + selector memo. Rb: revert controller, restore local state |
| IMP-007 | Left panel: PagesList (ScreenTabs re-composition + commands + coverage text semantics), LayersTree re-parent, Rules entry | `ScreenTabs.tsx`, `LayersPanel.tsx`, `Shell.tsx` | IMP-006 | Con: only real commands surfaced; handlerless "+" fixed or removed. Tst: TST-014/015. Acc: F-12/F-03 pass. Fail: duplicate page state. Dbg: grep `useState.*page`. Rb: revert |
| IMP-008 | Right dock: Build/Inspect re-host (GeneratePanel engine, Inspector), DesignRail dissolution, no-op button removed | `GeneratePanel.tsx`, `Inspector.tsx`, `DesignRail.tsx`, `Shell.tsx` | IMP-006 | Con: proposal lifecycle unchanged (F-13); Zod commit path unchanged (F-10). Tst: TST-023/024/025. Acc: dock tabs authoritative; width 280–400. Fail: silent error swallow. Dbg: assert ApplyResult handling. Rb: revert |
| IMP-009 | Activity strip with honest derivation (7-row priority table verbatim) | new + `Shell.tsx` | IMP-004, IMP-006 | Con: DEC-007 (`APPROVED`) contents — a contextual strip (AI generation/processing status, relevant save/approval feedback, context-specific warnings and errors), never a permanent event log or general-purpose notification feed; never shrinks canvas; no fake progress. Tst: TST-021. Acc: each row of the table maps to a reachable UI state in tests. Fail: fabricated status. Dbg: trace signal source. Rb: remove strip (mode still functional) |
| IMP-010 | Responsive breakpoints + focus mode + overlay docks (<1100), sheets (<768), coarse-pointer targets | `Shell.tsx`, tokens | IMP-004 | Con: no false mobile-precision claims; no horizontal overflow. Tst: TST-012/027. Acc: viewport matrix 1920/1440/1280/1024/768/390 clean. Fail: breakpoint thrash. Dbg: resize screenshots. Rb: revert |
| IMP-011 | Narrow the 12 full-state subscriptions to slice selectors | 12 files (behaviour §22 list) | per-surface after re-parent | Con: stable selectors; no render-timing regressions. Tst: TST-028. Acc: 0 full-state subscriptions outside root. Fail: stale UI (selector too narrow). Dbg: state-vs-UI diff. Rb: revert file |
| IMP-012 | Primitives restyle (Button variants retire quiet/ghost; Switch tokens; Tooltip/Popover fixes; first-use Select/Dialog/Collapsible) | `src/ui/primitives/*` | IMP-002 | Con: API-level a11y fixes kept; FND-COMP (`APPROVED`) — shadcn/ui foundation customized to Deep Obsidian, never the default shadcn appearance, no one-off implementations, preserve existing working components/architecture; FND-ICON (`APPROVED`) — Lucide React exclusively, consistent outline styling, verify icon names against the installed `lucide-react` version. Tst: TST-003/022. Acc: keyboard + focus tests pass. Fail: variant consumers break. Dbg: typecheck. Rb: revert |
| IMP-013 | Landing redesign (SCR-001) | `src/pages/Landing.tsx` | IMP-002 | Con: no fabricated proof; fixture marked. Tst: TST-004. Acc: SCR-001 acceptance. Fail: marketing drift. Dbg: copy audit. Rb: revert |
| IMP-014 | Projects screen (SCR-002): five states + honest delete gating | `src/pages/Projects.tsx` | IMP-002 | Con: delete only per DEC-009. Tst: TST-005. Acc: all states tested. Fail: create-on-visit regression. Dbg: route test. Rb: revert |
| IMP-015 | Discovery polish (SCR-003): confirmed/inferred semantics, provider-failure honesty, draft preservation | `src/app/intake-flow/IntakeFlow.tsx`, `SpecFlow.tsx` | IMP-002 | Con: persist-before-navigate preserved (F-15). Tst: TST-006. Acc: SCR-003 acceptance. Fail: data loss on back. Dbg: state snapshot test. Rb: revert |
| IMP-016 | Blueprint mode (SCR-004): SpecPanel re-host + page list + stale surfacing | `src/app/intake-flow/SpecPanel.tsx`, new centre layout | IMP-006, IMP-007 | Con: spec-op guards unchanged (F-14). Tst: TST-007. Acc: SCR-004 acceptance. Fail: STALE_SPEC mishandled. Dbg: error-code assertion. Rb: revert |
| IMP-017 | Canvas chrome: top bar, floating toolbar wired/trimmed, selection layer, keyboard canvas a11y | `CanvasCol.tsx`, `CanvasCard.tsx`, `ZoomRow.tsx`, `ToolStrip.tsx` | IMP-006 | Con: renderer purity; coordinate consistency; no decorative handles. Tst: TST-008/016. Acc: SCR-005 acceptance + F-05/06. Fail: overlay drift at zoom. Dbg: transform audit. Rb: revert |
| IMP-018 | Inspect panel (SCR-005 right): groups, provenance, change-rule vs override | `Inspector.tsx` | IMP-006, IMP-008 | Con: omit interactions/responsive fields; colour swatch dispatch fixed or omitted. Tst: TST-023. Acc: provenance matches resolver. Fail: provenance invented. Dbg: resolver cross-check. Rb: revert |
| IMP-019 | Build panel (SCR-005 right): breadcrumb, stage list, constraints, composer, per-target draft, cancellation | `GeneratePanel.tsx` | IMP-006, IMP-008 | Con: "Generate alternatives" label; hero/button only. Tst: TST-024. Acc: honest stage list. Fail: page generation implied. Dbg: copy + capability audit. Rb: revert |
| IMP-020 | Review mode (SCR-006): comparison, ScopeSheet, ImpactDiff, stale gating | `DecisionDock.tsx`, `DecisionList.tsx`, new centre layout | IMP-019 | Con: preview never mutates; resolver-only impact; scope schema real. Tst: TST-025. Acc: SCR-006 acceptance. Fail: silent stale approval. Dbg: rev assertions. Rb: revert |
| IMP-021 | Rules surface (SCR-007): table, filters, precedence detail, contradiction fixes | new + `contradictions.ts` consumers | IMP-006 | Con: revocation control only per DEF-001/DEC-005. Tst: TST-009. Acc: SCR-007 acceptance. Fail: precedence mis-rendered. Dbg: resolver diff. Rb: revert |
| IMP-022 | Settings/recovery (SCR-008): honest capabilities, banner behaviour, retry | `src/pages/Settings.tsx`, `Shell.tsx` recovery | IMP-002 | Con: DEC-010 (`APPROVED`) session-only BYOK keys — memory only, never plaintext in `localStorage`, cleared at session end; no fake connection test; block mutations not navigation. Tst: TST-010. Acc: SCR-008 acceptance. Fail: key leakage. Dbg: grep logs. Rb: revert |
| IMP-023 | Command palette + keyboard completion (Cmd/Ctrl+K, Space pan, Esc, Delete safeguards) | `Shell.tsx`, new CMP-044 | IMP-006 | Con: real commands only; ignored in editable fields. Tst: TST-011/021. Acc: keyboard-only flow possible. Fail: shortcut conflicts. Dbg: keymap table. Rb: revert |
| IMP-024 | Hardening: screenshot matrix (1440×900, 1280×800, 1920×1080, 390×844), reduced-motion, contrast, golden flow, typecheck/lint/test/bench | all | IMP-013..023 | Tst: TST-001..028 full pass. Acc: visual review ≥18/20 no zero (heuristic); golden flow green; no baseline regressions. Fail: any gate red → fix before release. Dbg: per-defect protocol §8.5. Rb: per-task reverts |

## 4. Engineering safeguards (binding, from AGENTS.md + contracts)

1. Project state remains the single source of truth; canvas is a projection; **no second store/editor/persistence** (F-rules in Stage 3 §6).
2. Mutations only via the typed command bus (`store.dispatch`, Zod-strict, `commandId`+`baseRev`); handle all 23 `ApplyResult` codes visibly; batches undo atomically.
3. AI outputs are untrusted proposals: schema-validated; `record_candidate` never touches the document; stale candidates cannot be approved silently; impact from the deterministic resolver, never AI.
4. Runtime validation mandatory (`validateProject` after every command in dev/tests); invariant violation rolls back.
5. Core stays pure (`core/` no React/DOM/network imports — lint-enforced; do not weaken).
6. Persistence never on the interaction path; write-behind semantics untouched; allowed repository calls only.
7. No broad state subscriptions (IMP-011); no document state in component state; no localStorage mirrors of project state.
8. Secrets: BYOK keys never in logs/screenshots/prompts; untrusted text renders as text only, length-capped.
9. Existing tests remain valid — no deleting or weakening tests to pass (AGENTS.md process).
10. Parse-don't-validate at boundaries; allowlists; fail closed; bound everything; timeouts + AbortController on every boundary await.

## 5. Testing strategy (TST-001 … TST-028)

| Level | What | Tests |
|---|---|---|
| L1 Static | typecheck, lint, token lint, JSON schema validation, build | TST-001, TST-002 |
| L2 Component | render, variants, states, keyboard, a11y (primitives, rows, tabs) | TST-003, TST-022, TST-023 |
| L3 Integration | workspace layout, navigation, state sync, canvas↔inspector, persistence, AI proposal flows | TST-004–TST-010, TST-012–TST-019, TST-024–TST-026 |
| L4 Visual | screenshot matrix (4 viewports), overflow, contrast, spacing consistency, focus states, reduced motion | TST-012, TST-027 + review scoring |
| L5 Regression | selection, gestures, undo/redo, resize, inspector, scope, drift, renderer, persistence, golden flow | TST-008, TST-011, TST-016–TST-019, TST-028 |

Existing suites (`npm run typecheck`, `npm run lint`, `npm test`, `npm run bench`) run at every task; baseline recorded at Phase 0 (pre-existing failures listed in `PLAN-VALIDATION-REPORT.md` §6). Full TST-* definitions live in `json/traceability-matrix.json` and Stage 3 §6 (F-01…F-18).

## 6. Visual regression and defect classification

Defect classes (each fix must name its class): **token** (wrong/missing token value), **component** (raw value, wrong variant, missing state), **layout** (grid/breakpoint/overflow), **state** (stale/wrong controller data), **interaction** (dead-end feedback, wrong transition), **responsive** (breakpoint behavior), **rendering** (canvas/transform), **regression** (previously passing behavior broken). Required per defect: reproduction steps, expected, actual, component, source file, severity, root cause, fix, regression test. Debugging order: classify → localize to token/component/layout layer → minimal fix → add regression test. Prefer narrow, local fixes; never patch tokens to hide component defects (Stage 1 §11 rule).

## 7. Rollback discipline

Every IMP-* lands as an independent reviewable commit (or small series) so `git revert` restores it alone; the token sheet (IMP-002) and controller (IMP-006) each land as a single atomic commit; any task that breaks an existing passing test is reverted rather than patched forward. Feature flags are not used — incomplete surfaces are not merged.

## 8. Completion criteria (Stage 6 / whole plan)

1. All six stage deliverables approved; decisions traceable to sources or explicit user decisions (register).
2. Every SCR-* specified; every major CMP-* has a contract; dependencies explicit.
3. All IMP-* tasks independently verifiable with tests; functional preservation F-01…F-18 documented and tested.
4. Testing/debugging procedures defined (this document).
5. Unresolved decisions (register §3) separated from approved (§1); none silently resolved.
6. **Execution gate:** IMP-001 is closed (2026-12-04 — five visual decisions approved via the authority reconciliation); the active gate for UI implementation is the IMP-002 token sheet. No UI implementation has started.
7. **Next milestone (2026-12-04 product-positioning reconciliation):** the next development milestone is the **actual UI implementation** of the already approved specifications (IMP-002 → …, per this handoff and `IMPLEMENTATION_SEQUENCE.md`). Quil's broader product-lifecycle positioning (`PRODUCT.md`, reconciled 2026-12-04) is strategic direction only — it adds no tasks, capabilities, or infrastructure to this backlog. The custom component registry and design-skills system ideas are explicitly deferred (register DEF-017/DEF-018); do not build speculative infrastructure for them.

**Stage 6 completion status: planning `APPROVED` · execution `NOT_STARTED` (decision gate IMP-001 closed 2026-12-04; token-sheet gate IMP-002 pending).**
