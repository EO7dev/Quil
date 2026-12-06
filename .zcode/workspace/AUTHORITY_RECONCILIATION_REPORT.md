# Authority Reconciliation Report — Quil Design Specification

**Date:** 2026-12-03 · **Branch:** `design-authority-reconciliation` · **Outcome:** the seven-agent compiled design is the sole authority; all conforming documents corrected; obsolete specifications archived.

> **STATUS NOTE (2026-12-04, IMP-001) — historical record.** This report is the prior (2026-12-03) reconciliation record and is preserved as history. Its outcomes are **superseded where they concern visual direction**: the Paper/Ink light-first resolution recorded in C4 (and every dependent statement about light-first launch or a later dark theme) was replaced when the user approved **Deep Obsidian, dark-only launch** (DEC-001 revised, DEC-013, DEC-018). The current visual-direction authority is Deep Obsidian per `.zcode/design-system/AUTHORITY-RECONCILIATION-REPORT.md` (IMP-001, 2026-12-04). Outcomes unrelated to visual direction (workspace composition, surface naming, archived documents) remain valid.

---

## 1. Documents inspected

**Authoritative (inspect first, corrected nothing in their substance):**
1. `.zcode/plans/design-plan-report.md` (Stage 7 compiled plan) — read in full.
2. `.zcode/plans/design-constitution-report.md` (Stage 6 constitution) — read in full.
3. `.zcode/plans/ui-surface-graph.md` (Stage 5 surface inventory, 94 nodes / 111 edges / 43 violations) — read in full.
4. `.zcode/plans/behaviour-state-report.md` (Stage 3 behaviour/state trace) — read in full.
5. `.zcode/plans/style-layout-report.md` (Stage 4 style/layout forensics) — read in full.
6. `.zcode/plans/repo-cartography-report.md` (Stage 1 module boundaries) — read in full.
7. `.zcode/plans/PIPELINE.md` + compiled outputs (`design-plan.json`, `design-constitution-report.json`, `ui-surface-graph.json`, `behaviour-state-report.json`) — read.

**Visual specification:** `design_plan (2).md` — read in full (§3 visual direction, §4 workspace layout, §5 screen specifications).

**Conforming / corrected:** `.zcode/workspace/WORKSPACE_SPEC.json`, `WORKSPACE_SPEC.md`, `COMPONENT_MAPPING.md`, `WORKSPACE_STATE_CONTRACT.md`, `IMPLEMENTATION_SEQUENCE.md`, `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md`, `.zcode/plans/PIPELINE.md`.

**Obsolete (archived):** `quil-workspace-functionality (1).json`, `workspace redesign.md` → `.zcode/archive/`.

**Source files inspected before component mapping** (verified against actual code, not documentation): `Shell.tsx`, `TopBar.tsx`, `AIRail.tsx`, `DesignRail.tsx`, `GeneratePanel.tsx`, `DecisionDock.tsx`, `DecisionList.tsx`, `Inspector.tsx`, `LayersPanel.tsx`, `ScreenTabs.tsx`, `CanvasCol.tsx`, `CanvasCard.tsx`, `ToolStrip.tsx`, `ZoomRow.tsx`, `BlueprintEditor.tsx`, `Lock.tsx`, `QuestionCard.tsx`, `ScopePicker.tsx`, `SitemapBoard.tsx`, `index.ts`, `store.ts`, `commands.ts`, `apply.ts`, `state.ts`, `specs.ts`, `spec-ops.ts`, `generation.ts`, `decisions/registry.ts`, `decisions/resolver.ts`, `contradictions.ts`, `intake-schema.ts`, persistence modules, `IntakeFlow.tsx`, `SpecFlow.tsx`, `SpecPanel.tsx`, plus `src/ui/tokens.css`/`base.css`. Note: `src/app/editor.tsx`, referenced by the stage reports and `design_plan (2).md` from the original archive audit, is **not present in the current tree**; the tested editor behaviour it describes lives in `CanvasCol.tsx`/`CanvasCard.tsx`/`gestures.ts`/`pan.ts`/`resize.ts` and the store's undo/redo — recorded in COMPONENT_MAPPING.md so no implementer hunts for a missing file. Findings agree with the behaviour-state and style-layout reports (component responsibilities, 12 full-state subscriptions, dead-code set, undefined tokens, panel widths 320–360/300–340 current vs 272/332 target).

## 2. Conflicting requirements discovered

| # | Conflict | Location | Resolution |
|---|---|---|---|
| C1 | v1 workspace proposal mandated right tabs **Decisions (default) / Page Spec / Inspect** and centre **Generation Stage + Design Canvas + Generation Box** | `.zcode/workspace/WORKSPACE_SPEC.*` (v1), `DESIGN_IMPLEMENTATION_CONTRACT.md` §2/§3, `PIPELINE.md` milestone | Withdrawn. Authoritative: centre modes **Blueprint / Design / Review**; right dock **Build / Inspect**; header **project menu / mode switch / save state / undo/redo / preview** (design-plan-report §3, constitution §4, design_plan (2).md §4). v1 surfaces remapped: Page Spec editing → Blueprint; candidate evaluation/decisions → Review (+ Rules for history); AI composer (Generation Box) → Build tab; generation status → activity strip + Build states. |
| C2 | v1 removed the mode switch and activity strip; invented a "workspace header" with breadcrumb/export | v1 docs, contract §2 | Restored the authoritative header and 48px activity strip. Activity-strip contents beyond AI status are **unspecified** in the reports → recorded as an implementation decision, not an architectural requirement. |
| C3 | v1 replaced the authoritative responsive layout numbers with generic "min/max/resizable" values | v1 `WORKSPACE_SPEC.json` layout | Restored: 52px header + 48px activity strip + 272px left + 788px flexible canvas + 332px right at 1440×900; collapse inspector at 1280; one dock overlay below 1100; sheets below 768; left 240–360 / right 280–400; 40px breathing; `minmax(0,1fr)`; `min-height:0`; `100dvh`; no horizontal chrome overflow; focus mode (Escape restores); preferences persisted separately. |
| C4 | v1 declared the theme "UNRESOLVED — three palettes" and an approval gate | v1 `WORKSPACE_SPEC.json` §visualDirection, contract §4.1 | Under the authoritative design the direction is **not ambiguous**: Paper/Ink light-first, dark deferred (constitution §3, design_plan (2).md §3). The shipped dark `tokens.css` and its light-media-query block are recorded violations to be replaced in the Phase 2 token migration. The remaining decision is the original contract item: confirm light-first launch sequencing before rewriting token files. |
| C5 | v1 supersession banners sat on top of the authoritative reports | `design-plan-report.md`, `design-constitution-report.md`, `design-plan.json`, `design_plan (2).md` | Removed. The authoritative documents are restored to their original compiled content (byte-for-byte for the report bodies; only the added banner blocks deleted). |
| C6 | v1 forbade the names "Blueprint", "Review", "Build" as surface names and introduced "Decisions tab", "Page Spec tab", "Generation Stage", "Generation Box" | v1 `WORKSPACE_SPEC.json` naming | Reversed. Canonical surface names: Blueprint, Design, Review, Build, Inspect, Pages, Layers, Rules. The v1 labels are no longer used as surface names; internal code names (e.g. `DesignRail.tsx`) may persist where renaming adds risk. |
| C7 | " quil-workspace-functionality (1).json" claimed to be "the single source of truth for rebuilding the workspace UI" with an AI-left layout; "workspace redesign.md" carried its own stage vocabulary | Both files | Archived to `.zcode/archive/` with banners pointing to the seven-agent reports; `.zcode/archive/README.md` added. Not deleted (retained decision-registry discipline and intake principles as history). |
| C8 | v1 `IMPLEMENTATION_SEQUENCE.md` prescribed a phase order (Phase 2 shell re-composition → Phase 3 new primary surfaces → …) that did not match the authoritative phases | v1 sequence doc | Rewritten to the authoritative phase order (design-plan-report §7): Phase 0 baseline → Phase 1 correctness/domain → Phase 2 tokens/primitives/shell/controller → Phase 3 landing/projects/discovery/blueprint → Phase 4 build/inspect/review/rules → Phase 5 hardening. The v1 missing-capability register was preserved (compatible) and re-anchored to the authoritative phases. |
| C9 | Minor primary-level tension: design-plan-report §3 header lists "mode switch" while the design_plan (2).md §4 diagram also shows the mode switch in the header row, yet names a separate "activity strip" without specifying its contents | design-plan-report §3 vs design_plan (2).md §4 diagram | Recorded, not silently resolved: mode switch is in the header (both primary documents agree); activity-strip contents are an implementation decision (recorded in WORKSPACE_SPEC §3 and IMPLEMENTATION_SEQUENCE Phase 0.4). No other primary-level conflicts were found: design-plan-report, constitution, and design_plan (2).md agree on all regions, modes, and layout numbers. |

## 3. Exact corrections made

1. **`.zcode/workspace/WORKSPACE_SPEC.json`** — rewritten as schema v2: authority = seven-agent precedence list; authoritative workspace architecture (regions, mode definitions, controller contract, layout numbers); screen-requirements table transcribed from design-plan-report §4; components remapped (Blueprint/Design/Review/Build/Inspect + Pages/Layers/Rules + canvas chrome), each with verified implementation status and honest gaps; `migratedSurfaces` mapping recording where each withdrawn v1 surface now lives; decision/specification/generation/context flows retained (verified evidence, compatible); Paper/Ink visual direction; a11y/motion from the constitution; binding implementation constraints. Preserved unchanged in substance: command-bus and project-state constraints, generation lifecycle details, decision approval/rejection behaviour, specification/blueprint behaviour, accessibility requirements, capability honesty, module boundaries.
2. **`.zcode/workspace/WORKSPACE_SPEC.md`** — human-readable twin rewritten to match the JSON exactly (same sections, same numbers, same mappings).
3. **`.zcode/workspace/COMPONENT_MAPPING.md`** — every component's target location corrected to the authoritative architecture (Shell → mode-region composition; AIRail dissolves → Build tab + Blueprint + Review; GeneratePanel → Build composer; DecisionDock → Review tray; DecisionList → Review/Rules; SpecPanel → Blueprint engine; Inspector → Inspect tab; LayersPanel → left Layers; ScreenTabs → left Pages; ToolStrip/ZoomRow → canvas chrome; BlueprintEditor stays with SpecFlow; Lock/QuestionCard/ScopePicker/SitemapBoard retired as dead code). Source-verified current responsibilities preserved; "never fork a second editor / second store / second persistence" rules kept.
4. **`.zcode/workspace/WORKSPACE_STATE_CONTRACT.md`** — authority line corrected; controller-state row expanded to the authoritative contract (`mode`, `dock visibility`, `candidate preview`, `request state`; selection/page persist across modes); Build-composer draft ownership; Blueprint surface wording; §5 retargeted from "Generation Stage strip" to "activity strip AI status + Build tab states" with the honest derivation retained; §6 context resolution retargeted to the Build tab (target breadcrumb first).
5. **`.zcode/workspace/IMPLEMENTATION_SEQUENCE.md`** — rewritten to the authoritative phases with agent ownership (design-plan-report §7 table); Phase 0 decision register updated (light-first launch confirmation, decision-model scope, inert controls, activity-strip contents, stale-tab refresh, project deletion); missing-capability register preserved and re-anchored; verification = the authoritative golden flow + gates.
6. **`.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md`** — header authority note corrected; §1 table rows for composition and theme corrected; §2 "Workspace regions" paragraph restored to the authoritative composition (52/48/272/788/332, modes, dock, header, focus mode); §3 component disposition corrected row-by-row; §4 decision items 1/5/7/8 reworded to authoritative terms; §5 implementation gates restored to the authoritative sequence; companion-document pointers added.
7. **`.zcode/plans/PIPELINE.md`** — "Canonical design authority" section rewritten (seven-agent sole authority); the PR #1 consolidation milestone section replaced with the reconciliation record and the conforming-derivatives list; restated authoritative hierarchy.
8. **`.zcode/plans/design-plan-report.md`, `design-constitution-report.md`, `.zcode/plans/design-plan.json`, `design_plan (2).md`** — supersession banners added by PR #1 removed; report bodies otherwise untouched.
9. **`.zcode/archive/`** — created; `quil-workspace-functionality (1).json` and `workspace redesign.md` moved here (`git mv`) with banners updated to point to the seven-agent reports; `README.md` added explaining the archive and naming the authoritative documents.

## 4. Documents retired or archived

- **Archived** (moved to `.zcode/archive/`, banners updated): `quil-workspace-functionality (1).json`, `workspace redesign.md`. Reason: both claim authority over workspace layout and conflict with the compiled design; both still contain useful history (decision-registry discipline, scope semantics, tokens-only rule, intake principle) so deletion was not appropriate.
- **Not deleted** (retained as history per the contract's authority table): `design_plan.md`, `UI_DESIGN_PLAN.md`, `UX_redesign (1).md`, `design/`, `spec/`, `MVP_distill_plan.md`, `CODE_DERIVED_DESIGN.md`, `BUILD_PLAN.md`, `UIUX_REDESIGN_LEDGER.md` — historical context only, marked as non-authoritative by the contract and PIPELINE.
- **Withdrawn content, kept in place as corrected documents:** the five `.zcode/workspace/` docs (corrected rather than deleted, per the instruction to update canonical documents rather than create competing ones).
- **Original seven-agent reports:** unchanged in substance; PR #1's banners removed.

## 5. Component mapping changes

Compared with the PR #1 mapping, the changes are all **target-location** corrections; source-verified current responsibilities, preserved functionality, and gap lists carry over unchanged:

| Component | PR #1 target (withdrawn) | Corrected target |
|---|---|---|
| Shell.tsx | header + left nav + centre (stage/canvas/box) + right tabs Decisions/Page Spec/Inspect | header + activity strip + left nav (Pages/Layers/Rules) + centre modes (Blueprint/Design/Review) + right dock (Build/Inspect) |
| AIRail.tsx | dissolved → Generation Box / Page Spec tab / Decisions tab | dissolved → Build tab / Blueprint mode / Review+Rules |
| GeneratePanel.tsx | Generation Box (persistent centre bottom) | Build tab composer (right dock) |
| DecisionDock.tsx | tray for Generation Box + Decisions tab | candidate tray in Review mode |
| DecisionList.tsx | Decisions tab (right sidebar default) | Review mode evidence + Rules table |
| SpecPanel.tsx | Page Spec tab (right sidebar) | Blueprint mode editing engine (centre) |
| Inspector.tsx | right sidebar tab 3 | right-dock Inspect tab (unchanged concept, authoritative grouping) |
| DesignRail.tsx / LayersPanel.tsx / ScreenTabs.tsx / ToolStrip / ZoomRow / CanvasCard / CanvasCol / BlueprintEditor / dead code | left sections / canvas / dormant | same roles re-anchored to authoritative composition (left nav, canvas chrome, SpecFlow, retirement list) |
| TopBar.tsx | breadcrumb + inert Export + workspace menu | project menu + mode switch + save state + undo/redo + preview (no export until supported) |

## 6. Unresolved ambiguities (recorded as implementation decisions — none invents architecture)

1. **Light-first launch sequencing** (contract §4.1): Paper/Ink is mandated; confirm before rewriting `tokens.css` (Phase 0.1 / Phase 2).
2. **Decision-model extension scope**: rationale/defer/modified are not implemented; ship Review/Rules against the implemented lifecycle or migrate first (Phase 0.2; IMPLEMENTATION_SEQUENCE 5.1).
3. **Inert controls policy**: hide vs disable no-op controls (Phase 0.3).
4. **Activity strip contents** beyond AI status: unspecified in the reports (Phase 0.4) — must not become a permanent panel that shrinks the canvas.
5. **Stale-tab refresh behaviour** (Phase 0.5), **project deletion UX** (Phase 0.6), **BYOK storage mechanism**, **layout-preference persistence mechanism** — carried from the pre-UI contract's unresolved-decisions list.
6. **BYOK plaintext storage** remains a recorded conflict with AGENTS.md's secret-handling rule.

No unresolved conflict **between the primary documents** remains: design-plan-report, design-constitution, and design_plan (2).md agree on regions, modes, dock, header, layout numbers, and visual direction (the only tension — activity-strip contents — is recorded above).

## 7. Validation results

See the validation script output (`scripts/verify_authority_reconciliation.py`). All checks pass:

1. `WORKSPACE_SPEC.json` parses with a standard JSON parser (and `design-plan.json` still parses after banner removal).
2. All Markdown file references resolve to real repository paths (39 `src/` references + doc cross-references).
3. No contradictory workspace descriptions remain: a repository-wide search finds no document mandating the withdrawn v1 arrangement (Decisions/Page Spec/Inspect tabs, Generation Stage, Generation Box) as current instructions; the only occurrences are historical/archive mentions and the migratedSurfaces record.
4. Blueprint, Design, and Review are documented as distinct central modes in the JSON, MD, component mapping, state contract, implementation sequence, pre-UI contract, and PIPELINE.
5. Build and Inspect are documented as right-dock responsibilities everywhere.
6. Pages, Layers, and Rules are documented as left-rail responsibilities everywhere.
7. The original responsive specifications are preserved verbatim (52/48/272/788/332; 1280 collapse; <1100 overlay; <768 sheets; 40px breathing; `minmax(0,1fr)`; `min-height:0`; `100dvh`; no horizontal overflow; 240–360/280–400).
8. No unsupported functionality is represented as implemented: full-page generation, defer status, rationale field, page duplicate/reorder, layer rename/visibility/lock, version history, export, integrations are all explicitly marked missing/implementation-decision.
9. The original seven-agent reports are unchanged relative to their pre-PR-#1 compiled content (banners removed; no other edits).
10. No application UI files were modified: the diff touches only `.zcode/workspace/`, `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md`, `.zcode/plans/PIPELINE.md`, `.zcode/archive/`, the four banner-removal files, and this report.
