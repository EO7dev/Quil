# Stage 2 — Component System Plan

**Stage:** 2 of 6 · **Status:** `APPROVED` (as a plan; reconciled to Deep Obsidian, IMP-001, 2026-12-04) · **Depends on:** Stage 1 (tokens) · **Feeds:** Stages 3, 4, 6
**Evidence base:** `.zcode/workspace/COMPONENT_MAPPING.md` (source-verified), `.zcode/plans/behaviour-state-report.md`, raw-surface surface IDs (WSL/WSP/INT/PAG/PRM), and direct inspection of `src/app/workspace/`, `src/app/intake-flow/`, `src/ui/primitives/`, `package.json`.

---

## 1. Objective

Produce an implementation-ready component architecture: every major workspace element gets a defined responsibility, contract, source mapping, disposition, and state matrix — distinguished explicitly from the (non-existent) extracted reusable component library. `COMPONENT_MAPPING.md` maps *existing files to target surfaces*; this stage goes one step further and defines the *component contracts* implementation agents build against, classifying each as reuse / modify / refactor / merge / create / retire / defer.

## 2. Scope and anti-goals

- In scope: components in the five categories below, their contracts, the icon system, the state matrix, the dependency graph.
- Out of scope: implementation itself; visual values (Stage 1); layout geometry (Stage 3); interaction timing (Stage 5).
- **Anti-goal:** no component-per-pixel. A contract exists where there is reuse, state complexity, or an architectural boundary — not for every visual detail. Dense inline styling of one-off decoration stays inside its parent's contract.

### 2.1 Approved technology foundations (user approval, IMP-001 mandate, 2026-12-04)

- **FND-ICON (`APPROVED` foundation):** icons come from **Lucide React exclusively** — outline icon styling standardized, consistent stroke weights and sizing; verify icon names against the installed `lucide-react` version before use (§11). No second icon library.
- **FND-COMP (`APPROVED` foundation):** **shadcn/ui** is the component foundation, customized to Quil's Deep Obsidian design system — never the default shadcn appearance. No one-off component implementations; preserve the existing project architecture and working behavior; do not replace functional components merely for stylistic uniformity. The Radix-based primitives already in `src/ui/primitives/` align with this foundation and are customized to Deep Obsidian rather than swapped out.

## 3. Category A — Workspace shell

| ID | Component | Source | Disposition | Purpose / notes |
|---|---|---|---|---|
| CMP-001 | `WorkspaceShell` | `src/app/workspace/Shell.tsx` (331 ln) | Reuse, re-composed | Root composition + the one workspace controller. Preserve store lifecycle gating, RecoveryScreen routing, read-only banner, keyboard shortcuts, init/dispose. |
| CMP-002 | `AppHeader` | `src/app/workspace/TopBar.tsx` (130 ln) | Reuse, re-composed | Project menu + mode switch + save state + undo/redo + Preview. Un-fix positioning; height from token (52px target replaces hardcoded 48; style V7 hit-area fix). |
| CMP-003 | `ModeSwitch` | new (segmented control from `ToggleGroup.tsx` engine) | Create (from primitive) | Blueprint \| Design \| Review. Keyboard operable; does not steal focus from composer typing. |
| CMP-004 | `ProjectMenu` | new (Radix DropdownMenu installed) | Create | Projects link, rename (only if command exists — it does not: no `rename_project`), Settings. No export action. |
| CMP-005 | `SaveStateChip` | extract from `TopBar.tsx` | Reuse, modified | `saved\|saving\|unsaved\|error` from repository via `store.onSaveStatus`; text+icon semantics (colour-only dot WSL-07 fixed). |
| CMP-006 | `UndoRedoControls` | extract from `TopBar.tsx` | Reuse, modified | Dispatch `undo`/`redo`; disable at EMPTY_HISTORY/EMPTY_REDO; 32px hit areas (style V7 fix). |
| CMP-007 | `ActivityStrip` | new | Create | 48px AI-status strip; honest derivation from real signals only (WORKSPACE_STATE_CONTRACT §5.2 priority table). Contents per DEC-007 (`APPROVED`, 2026-12-04): a **contextual** strip — AI generation/processing status, relevant save/approval feedback, context-specific warnings and errors; never a permanent event log or general-purpose notification feed; must not shrink the canvas. |
| CMP-008 | `LeftPanel` | new container | Create | Pages / Layers / Rules sections; resizable 240–360px (react-resizable-panels). |
| CMP-009 | `CentreModeRegion` | new container | Create | Renders active mode (Blueprint \| Design \| Review); `minmax(0,1fr)`; no fixed width. |
| CMP-010 | `RightDock` | new container (replaces `DesignRail.tsx` container) | Create | Build \| Inspect contextual dock, 280–400px; one dock overlay <1100px. |
| CMP-011 | `PanelResizeHandle` | new (react-resizable-panels + Radix) | Create | Keyboard-operable resize handles (a11y requirement). |
| CMP-012 | `DockTabs` | adapt `Tabs.tsx` primitive | Reuse, modified | Build/Inspect and left-section tabs; no no-op handlers (DesignRail "Design tree" violation removed). |
| CMP-013 | `ReadOnlyBanner` | extract from Shell | Reuse | Non-leader tab banner; stays layout-independent. |

## 4. Category B — Navigation

| ID | Component | Source | Disposition | Notes |
|---|---|---|---|---|
| CMP-014 | `PagesList` | `src/app/workspace/ScreenTabs.tsx` (55 ln) | Reuse, re-composed | Tabs → searchable list rows; active row `--selected` + accent edge; real `add_page`/`remove_page`/`rename_page`/`set_starting_page`; fix/remove handlerless "+" (capability honesty); CoverageDot gets text semantics (WSL-11). Duplicate/reorder have no commands — omit. |
| CMP-015 | `LayersTree` | `src/app/workspace/LayersPanel.tsx` (163 ln) | Reuse, re-parented | Depth-flattened outline (12px indent), select, ↑/↓ `move_element`; keyboard reorder alternatives; rename/visibility/lock have no commands — do not surface. dnd-kit only where reorder command exists. |
| CMP-016 | `RulesTable` | new (engine: `DecisionList.tsx` + `contradictions.ts`) | Create | Searchable property/value/scope/source/affected-count table; precedence + override detail; the entire Rules surface is new UI over existing data. |
| CMP-017 | `ProjectSwitcher` | covered by CMP-004 | Merge | No separate component; header project menu owns it. |
| CMP-018 | `ExpandCollapse` | Radix Collapsible (installed, unused) | Create (first use) | Section disclosure in left panel/inspector; accessible Radix behaviour required (retired-primitives warning respected). |
| CMP-019 | `Breadcrumb` | new | Create | Build target breadcrumb page/section/element; from controller `selectedId` with nearest-generatable-ancestor fallback. |

## 5. Category C — Design tools

| ID | Component | Source | Disposition | Notes |
|---|---|---|---|---|
| CMP-020 | `CanvasTopBar` | re-compose `ZoomRow.tsx` (13 ln) | Reuse, modified | Page name, viewport label, zoom −/+/Fit/100% (25–200 step 25 preserved), preview. |
| CMP-021 | `FloatingToolbar` | `src/app/workspace/ToolStrip.tsx` (128 ln) | Reuse, wired or trimmed | Select/Hand/Insert (+Text only if functional); only `insert` dispatches today (`add_element`); wire real tool behaviour or omit — per DEC-005 (`APPROVED`, 2026-12-04): unavailable controls are **hidden**, with an EmptyState explanation where context is needed; no fake, decorative, or misleading controls. Drop `frame`. |
| CMP-022 | `Artboard` | `src/app/workspace/CanvasCard.tsx` (374 ln) | Reuse | The renderer: projection purity `resolveElement` → render; selection outlines; memoized resolution. Add keyboard operability (a11y A9); remove `maxWidth:1200` hardcode; never supply fake `onGenerate`. |
| CMP-023 | `SelectionLayer` | new (extracted overlay) | Create | Selection outline + resize handles on an overlay layer sharing the coordinate transform (AGENTS perf contract: handles never re-render content). Handles only on supported axes (none today — decorative resize handles are forbidden). |
| CMP-024 | `ZoomControls` | `ZoomRow.tsx` internals | Reuse, modified | Quiet-variant violation (I6) resolved under new Button variants; aria-live zoom display preserved. |
| CMP-025 | `MeasurementIndicator` | **Deferred** | DEFERRED | No ruler/measure capability exists in the data model; do not build a fake ruler. Registered DEF-015. |

## 6. Category D — Information and editing

| ID | Component | Source | Disposition | Notes |
|---|---|---|---|---|
| CMP-026 | `BlueprintMode` | re-host `src/app/intake-flow/SpecPanel.tsx` (480 ln) | Reuse, re-composed | Central 720px document: page title, purpose, section rows (drag handle, role, purpose, disclosure, menu), element purpose + draft copy; Draft/Approved from real spec status; per-page `approve_page_spec`; revision + stale-candidate surfacing; validate/assess warnings. Keyboard move alternatives to drag. |
| CMP-027 | `BuildPanel` | re-host `GeneratePanel.tsx` (403 ln) | Reuse, re-composed | Target breadcrumb, stage list from actual capabilities (hero/button only), constraints collapsed with count + expandable source, composer 3–6 lines (≤280 chars preserved), variant count 1–3, per-target draft, running/cancel/error/empty, request ID + revision internally; label "Generate alternatives". |
| CMP-028 | `InspectPanel` | re-host `Inspector.tsx` (554 ln) | Reuse, re-composed | Groups Content/Layout/Appearance/Rules; label-left/control-right 32px rows; inherited provenance under value (resolver computes); "Change shared rule" vs "Override here" separate; Zod-validated `set_property` commit path preserved; interactions/responsive fields omitted (no data model). Colour-swatch dispatch gap fixed or omitted. |
| CMP-029 | `PropertyRow` | extract from `Inspector.tsx` | Reuse, modified | The label/control row primitive; inline `role="alert"` validation errors. |
| CMP-030 | `TextInput` | `src/ui/primitives/Input.tsx` | Reuse, modified | Fix undefined `--type-base` (style V5); commit-on-blur/Enter semantics stay app-level. |
| CMP-031 | `SelectMenu` | `src/ui/primitives/Select.tsx` (Radix, unused today) | Create (first use) | For enum properties; keyboard accessible. |
| CMP-032 | `ToggleControl` | `src/ui/primitives/Switch.tsx` | Reuse, modified | Replace hardcoded px (style V9) with tokens. |
| CMP-033 | `StatusBadge` | new (from `Chip.tsx`) | Create | Draft/Approved/STALE/spec-changed/needs-approval states; text+colour (never colour-only). |
| CMP-034 | `EmptyState` | new | Create | Title, one-line explanation, one action max; used by Pages, canvas, Review, Rules, Build. |
| CMP-035 | `LoadingState` | new | Create | Determinate where signals exist, honest indeterminate otherwise; no fake percentages (binding honesty rule). |

## 7. Category E — Feedback and overlays

| ID | Component | Source | Disposition | Notes |
|---|---|---|---|---|
| CMP-036 | `Tooltip` | `src/ui/primitives/Tooltip.tsx` | Reuse, modified | Keyboard activation + `aria-describedby`; fix hardcoded 150ms delay → `--duration-tooltip` token (style V13). |
| CMP-037 | `Popover` | `src/ui/primitives/Popover.tsx` | Reuse, modified | Add Esc-close + click-away (missing today — behaviour §18.6); Radix Popover installed and may replace the hand-rolled one (DEC registered as implementation choice within Radix-first rule). |
| CMP-038 | `ContextMenu` | new (Radix DropdownMenu) | Create | Layers/section-row menus; keyboard accessible. |
| CMP-039 | `Dialog` | Radix Dialog (installed, unused in chrome) | Create (first use) | Focus trap/restore; 8px radius; used by scope sheet and confirmations. |
| CMP-040 | `ScopeSheet` | new | Create | Review approval scope: this element / matching on page / matching across project — from actual scope schema (instance/page/global); shows affected nodes (resolver), future inheritance, existing overrides, deterministic diff. |
| CMP-041 | `ImpactDiff` | new (resolver-backed) | Create | Deterministic impact from resolver/dependency index — never an AI estimate. |
| CMP-042 | `CandidateTray` | `src/app/workspace/DecisionDock.tsx` (63 ln) | Reuse | Preview/Approve/Reject/Regenerate/Rebase; STALE badge; approve-only-when-active; pure presentational contract preserved; re-hosted in Review + referenced from Build. |
| CMP-043 | `ReviewMode` | `DecisionList.tsx` (216 ln) + new centre layout | Reuse + Create | Candidate comparison with baseline, shared zoom/viewport, rationale + constraint-validation result, preview-only selection, stale handling; DecisionList feeds evidence. |
| CMP-044 | `CommandPalette` | new (cmdk installed) | Create | Cmd/Ctrl+K; commands mirror real dispatchable actions only. |
| CMP-045 | `Notification` | **Deferred** | DEFERRED | No toast model exists (`--toast-bg` token aside); DEF-014. Activity-strip status never replaces notifications per IMPLEMENTATION_SEQUENCE 5.14. |
| CMP-046 | `ConfirmationDialog` | Radix Dialog | Create | Confirmed deletes (project delete per DEC-009), remove page/section safeguards. |

## 8. Component contract template (applies to every CMP-* above)

Every contract records: **name, purpose, responsibility, workspace location, existing source file, proposed source file, parent/children, props/types, variants, tokens consumed, states, events/callbacks, keyboard behaviour, responsive behaviour, a11y requirements, functionality to preserve.** Contracts for CMP-001/002/014/022/026/027/028/040/042/043 are written in full in `json/component-inventory.json` (machine-readable, schema-consistent); the tables above + Stage 3/4 region specs carry the remaining detail to avoid duplicating two drifting copies. For every component the JSON is the canonical machine contract; this document's tables are the human summary — they are generated from the same data and validated for consistency.

## 9. Disposition summary (counts)

| Disposition | Components |
|---|---|
| Reuse unchanged | CMP-022 Artboard, CMP-042 CandidateTray, CMP-013 ReadOnlyBanner |
| Reuse with modification | CMP-002, 005, 006, 012, 014, 015, 020, 021, 024, 026, 027, 028, 029, 030, 032, 033?, 036, 037 |
| Refactor (container dissolve) | AIRail, DesignRail containers (no CMP IDs — they dissolve into CMP-007/010/016/043) |
| Merge | CMP-017 |
| Create new | CMP-003, 004, 007, 008, 009, 010, 011, 016, 018, 019, 023, 031, 033, 034, 035, 038, 039, 040, 041, 043(new layout), 044, 046 |
| Retire (dead code, do not surface) | `SitemapBoard.tsx`, `QuestionCard.tsx`, `ScopePicker.tsx`, `Lock.tsx` (file removal is a separate cleanup decision) |
| Defer | CMP-025 MeasurementIndicator, CMP-045 Notification, `BlueprintEditor.tsx` (stays with SpecFlow) |

## 10. Component state matrix (major interactive components)

Legend: ● = defined; state communicates via fill/border + text/icon/aria (never colour alone).

| Component | Default | Hover | Focus | Active | Selected | Disabled | Loading | Error | Empty | Expanded | Collapsed |
|---|---|---|---|---|---|---|---|---|---|---|---|
| CMP-002 AppHeader controls | ● | ● | ● | ● | ● (mode) | ● (undo/redo empty) | – | – | – | ● (menu) | – |
| CMP-003 ModeSwitch | ● | ● | ● | ● | ● | – | – | – | – | – | – |
| CMP-012 DockTabs | ● | ● | ● | ● | ● | – | – | – | ● | ● | ● |
| CMP-014 PagesList rows | ● | ● | ● | – | ● | – | – | ● (command error) | ● | – | – |
| CMP-015 LayersTree rows | ● | ● | ● | – | ● | – | – | – | ● | ● | ● |
| CMP-016 RulesTable rows | ● | ● | ● | – | ● | – | ● | ● | ● | ● (detail) | – |
| CMP-020 ZoomControls | ● | ● | ● | ● | – | ● (at range ends) | – | – | – | – | – |
| CMP-021 FloatingToolbar | ● | ● | ● | ● | ● | ● (inactive tools) | – | – | – | – | – |
| CMP-022 Artboard element | ● | ● | ● (keyboard) | – | ● | – | – | – | ● (empty page) | – | – |
| CMP-026 Blueprint section row | ● | ● | ● | ● (editing) | ● | – | – | ● (invalid field) | ● | ● | ● |
| CMP-027 BuildPanel | ● | – | ● | – | ● (target) | ● (in-flight) | ● | ● | ● | ● (constraints) | ● |
| CMP-028 InspectPanel rows | ● | ● | ● | ● | – | ● (readonly) | – | ● (invalid) | ● (no selection) | ● (groups) | ● |
| CMP-036 Tooltip | hidden | ● (trigger) | ● | – | – | – | – | – | – | ● | – |
| CMP-039/040/046 Dialogs | closed | – | ● | – | – | – | – | – | – | open | closed |

## 11. Icon system

- **Library (FND-ICON, `APPROVED` foundation, 2026-12-04):** `lucide-react@^1.81.0` (installed — verified in `package.json`) **exclusively** — no second icon library. Outline icon styling standardized; consistent stroke weights and sizing; verify icon names against the installed package version before use. No emoji icons (Lock's 🔒/🔓 — WSL-09 — is a recorded violation to replace); no mixed Unicode glyph icons.
- **Dimensions:** `--icon-size` 16px standard, 14px dense rows; stroke width 1.75 (2 for active/selected states only). Standard hit areas per TOK-054/055.
- **Naming:** icon import names are Lucide canonical (`Layers`, `Eye`, `ChevronRight`); semantic mapping table lives in `json/component-inventory.json` (`iconMap`); a component may not alias an icon with a misleading name (e.g. a "save" glyph on the Preview button).
- **Availability verification:** implementers must verify each icon export exists in the installed version (`node -e "console.log(Object.keys(require('lucide-react')).includes('X')"` or IDE lookup) before use; the forbidden fallback is inventing an SVG.
- **Semantic mapping (initial):** Pages→`Files`, Layers→`Layers`, Rules→`Scale`, Build→`Sparkles`, Inspect→`ScanSearch`, Blueprint→`FileText`, Design→`PenTool`, Review→`GitCompare`, undo/redo→`Undo2/Redo2`, add→`Plus`, delete→`Trash2`, expand→`ChevronDown/Right`, select→`MousePointer2`, hand→`Hand`, insert→`PlusCircle`, zoom→`ZoomIn/Out`, fit→`Maximize2`, preview→`Eye`.
- **Prohibited:** icon-only actions without tooltip + accessible name; decorative icons on every row; status communicated by icon colour alone.

## 12. Component dependency graph (implementation order)

```
Stage-1 tokens
  └► primitives (Button, Input, Chip, Tabs, Switch, Select, Tooltip, Popover, Dialog)   [CMP-029..039 base layer]
      └► nav/list components (PagesList, LayersTree, RulesTable, Breadcrumb)            [B layer]
      └► canvas layer (Artboard + SelectionLayer + CanvasTopBar + FloatingToolbar)      [C layer]
      └► editing layer (PropertyRow, InspectPanel, BlueprintMode, BuildPanel)           [D layer]
          └► shell containers (LeftPanel, CentreModeRegion, RightDock, ActivityStrip,
             AppHeader, ModeSwitch, WorkspaceShell)                                     [A layer, composes all]
              └► overlay layer (ScopeSheet, ImpactDiff, ReviewMode, CandidateTray,
                 CommandPalette, ConfirmationDialog)                                    [E layer]
```

Rules: primitives never import workspace components; workspace components never import pages; `src/ui/` stays chrome-only. Every component consumes tokens via `var(--*)`; no component defines colours.

## 13. Acceptance criteria (Stage 2 gate)

1. Every CMP-* has a contract in `json/component-inventory.json` with all §8 fields.
2. Every major workspace element (per Stage 3 region map) maps to exactly one CMP-*; no element lacks an owner.
3. Every "create new" component cites the capability/command or data source it renders — components without backing capability are `DEFERRED`, not invented.
4. State matrix covers all 11 majors; no colour-only states.
5. Component inventory JSON validates against its schema and agrees with this document.

**Failure conditions / debugging:** a contract conflicts with `COMPONENT_MAPPING.md` verified responsibilities → the mapping wins (it is source-verified); fix the contract and record a CNF entry. A component needs a command that does not exist → mark DEFERRED + register in DECISION-AND-RISK-REGISTER §5; never stub the command.

**Stage 2 completion status: planning `APPROVED` · implementation `NOT_STARTED`.**
