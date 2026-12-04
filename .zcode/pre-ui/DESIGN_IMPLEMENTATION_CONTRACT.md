# Design Implementation Contract — Quil UI

**Status:** authoritative UI specification for the Stage 7 build, derived from `design_plan (2).md` (canonical, per its own header and `AGENTS.md` §UI contract, `.zcode/plans/PIPELINE.md`, and `PRODUCT.md`'s subordination note). **2026-12-03 reconciliation:** the seven-agent compiled reports (`.zcode/plans/design-plan-report.md`, `design-constitution-report.md`, and the stage 1–5 reports) are the sole authority for workspace architecture and design implementation; this contract conforms to them, and `.zcode/workspace/*` documents conform to this contract. **2026-12-04 authority reconciliation (IMP-001):** the visual direction is **Deep Obsidian** (final, binding); the §4 open decisions are resolved by user approval — statuses updated below. Documentation reconciliation complete; implementation NOT_STARTED. It does **not** implement the interface.

---

## 1. Authority resolution (the conflict, settled)

| Question | Authority | Evidence |
|---|---|---|
| Workspace composition, surface naming, tab order, generation surfaces | **The seven-agent compiled design wins**: `.zcode/plans/design-plan-report.md` §3–§4 and `design_plan (2).md` §4 | Left = Pages/Layers/Rules navigation; centre = Blueprint / Design / Review modes; right = contextual Build / Inspect dock; header = project menu, mode switch, actual save state, undo/redo, preview. The 2026-12-03 v1 workspace proposal (Decisions/Page Spec/Inspect right tabs, Generation Stage strip, Generation Box) was withdrawn in the authority reconciliation (see `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md`). |
| Visual direction | **Deep Obsidian — final, binding** (DEC-001 revised, DEC-013, DEC-018 approved; user approval, IMP-001 mandate, 2026-12-04) | `design_plan (2).md` §3 as reconciled 2026-12-04. History, marked superseded: Paper/Ink light-first (original §3) → Dark Technical Studio (2026-12-03 planning direction — SUPERSEDED) → **Deep Obsidian**. The shipped dark `tokens.css` is the **baseline** to be replaced by the approved Deep Obsidian sheet in Stage 1 (IMP-002); its `prefers-color-scheme: light` block is removed (launch is dark-only). |
| Button pressed-state treatment | **`design_plan (2).md` §3 wins** ("No previous violet/mechanical-button requirement") | `src/ui/base.css` lines 47–77 (`translateY(3px)` press, 3px border-bottom) conflict and must be replaced in the tokens migration. |
| Historical docs (`design_plan.md`, `UI_DESIGN_PLAN.md`, `UX_redesign (1).md`, `design/`, `spec/`, `MVP_distill_plan.md`, etc.) | Retained as history; **must not override** the canonical spec | PIPELINE.md artifact-integrity rule. |

`AGENTS.md` remains the sole authority for architecture, security, persistence, performance, and process (now that the unrelated AWS block is removed).

## 2. Authoritative visual direction

Deep Obsidian — a dark-first professional editor: near-black shell, restrained slate surfaces, one quiet periwinkle accent. The user's artwork — the light artboard — is the hero. Launch is **dark-only** (DEC-001 revised, DEC-013, DEC-018 approved, 2026-12-04); a light-mode structure is reserved but no light-mode switcher is exposed until light mode exists. Theme architecture (DEC-018): CSS custom properties in `src/ui/tokens.css` are the authoritative token source; semantic token names everywhere; root theme attribute `data-theme="quil-dark"`; components consume semantic tokens; no complex theme engine. Forbidden: gradients, glass, neon, ornamental cards, giant headings, decorative badges, emoji icons, gratuitous shadows, fake-browser-frame screenshots.

### Color tokens (TOK-001 … TOK-021; implement in `src/ui/tokens.css` under `data-theme="quil-dark"`)

Anchors (⚓, immutable, DEC-002): Shell `#090B0F`, Surface `#141820`, Elevated `#202733`, Accent `#8BA7FF`. Full canonical table — single source of truth: `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md` §5.1.

| Token | Value | Role |
|---|---|---|
| `--shell` | `#090B0F` ⚓ | App background; header and activity strip base |
| `--panel` | `#141820` ⚓ | Left panel, right dock, docked trays, panel surfaces |
| `--elevated` | `#202733` ⚓ | Popovers, dialogs, dropdowns, command palette, floating toolbar |
| `--canvas` | `#0E1219` | Design-mode canvas backdrop (distinct from shell and panel) |
| `--canvas-paper` | `#F4F4F2` | Artboard/page surface — the one light surface |
| `--text` | `#F2F4F8` | Primary text |
| `--text-secondary` | `#B9C1CD` | Secondary text |
| `--text-muted` | `#8E98A8` | Tertiary/metadata text |
| `--border` | `#3A4250` | Structural borders |
| `--separator` | `#242B38` | Hairline separators (weaker than border) |
| `--hover` | `#1D2431` | Hover fills |
| `--selected` | `#1E2A47` | Selected-row fill (accent-tinted) |
| `--accent` | `#8BA7FF` ⚓ | Selection, focus, approved-decision emphasis |
| `--accent-soft` | `#22304F` | Accent washes |
| `--accent-on-accent` | `#0C1428` | Text/icons placed on accent fills |
| `--focus` | `#A9BCFF` | Focus ring (lighter than accent) |
| `--danger` | `#FFA8A2` | Error text/icons |
| `--danger-bg` | `#452019` | Error washes |
| `--warning` | `#F0C878` | Warning text/icons |
| `--warning-bg` | `#453A1E` | Warning washes |
| `--success` | `#7FD8A6` | Success/complete states |

Accent is reserved for approved decisions, selection, and focus — never decoration; the accent is `#8BA7FF`, never violet or another blue. Anchors are not permission to invent extra colours (no second accent, no gradients on chrome; PRODUCT.md brand commitment survives the theme change).

### Typography
- Inter for interface text, headings, labels, and controls; IBM Plex Mono only for IDs, dimensions, code, and technical labels — never ordinary interface content (DEC-003).
- App text 13/20; secondary 12/18; headings 14/20 medium; page title 24/32 semibold; landing headline 52/56 desktop, 36/42 mobile. Tabular numerals for dimensions. No uppercase labels except tiny metadata when necessary.

### Spacing, geometry, motion
- 4px-based compact rhythm: spacing scale 4, 8, 12, 16, 20, 24, 32, 48. Panel padding 16; standard input/control height 32; primary action buttons and panel headers 36; compact toolbar icons 28×28; standard icon buttons 32×32; desktop minimum hit area 28×28 (DEC-004 — the former 32px hit-area proposal is superseded). Mobile/touch targets 44×44 — 44px survives only as the touch-target rule, no blanket 44px desktop rule. Radius 6 controls, 8 dialogs, 4 canvas artboard. Borders 1px. Subtle shadows only for floating menus/dialogs and artboards. Canvas space is a priority, but functionality and accessibility are mandatory.
- Motion (DEC-014): dock transitions 160 ms ease-out; popover 120 ms; selection feedback 100 ms; dialog 200 ms (retained); reduced-motion support mandatory — `prefers-reduced-motion` eliminates or substantially reduces nonessential animation; no animation of layout dimensions where avoidable. No layout animation on drag or canvas nodes.
- Icons: Lucide consistently (FND-ICON), consistent stroke weights and sizing, no mixed emoji/Unicode glyph icons. Tooltips for icon-only actions; visible labels for important actions. Components build on shadcn/ui customized to Deep Obsidian (FND-COMP) — never the default shadcn appearance.

### Workspace regions (1440×900 reference) — per design-plan-report §3, design-constitution §4, design_plan (2).md §4

52 px header · 48 px activity strip · 272 px left navigation · flexible 788 px canvas · 332 px right contextual dock; no gutters between regions, separators only; 40 px canvas breathing room; independent scrolling; `minmax(0,1fr)`, `min-height:0`, `100dvh`; no horizontal chrome overflow; header not fixed over content. **Left = project navigation (Pages, Layers, Rules). Centre = Blueprint / Design / Review modes — three distinct central working modes, not tabs of one generic view. Right = contextual Build (the AI composer lives here) and Inspect tabs. Header = project menu, mode switch (Blueprint | Design | Review), actual save state, undo/redo, preview.** Canvas top bar: page name, viewport, zoom fit/100%, preview; floating bottom toolbar: Select, Hand, Insert. Blueprint is the central mode for defining and approving page structure; Design is the canvas editing mode; Review is the central comparison/impact mode with the explicit scope sheet; Build is a contextual right-rail activity; Inspect is contextual editing of the selected element. Do not move Page Spec, Decisions, Generation Stage or other surfaces into new regions merely because a different arrangement seems convenient: page-structure editing lives in Blueprint, candidate evaluation and scoped approval live in Review, decision history and contradictions surface through Rules, and generation status is communicated through the activity strip and Build states. One controller owns `activePageId, selectedId, mode, dock visibility, zoom, tool, candidate preview, request state`; the active page and valid selection persist across modes; selecting a node must not unexpectedly switch tabs while the user is typing; focus mode hides both docks and the activity strip (Escape restores).

### Accessibility (non-negotiable, AGENTS UI contract)
WCAG 2.2 AA: keyboard operable, visible focus (2 px accent ring with offset), no colour-only state, async status announced (`aria-live`), reduced motion respected, focus trap/restore in dialogs, keyboard operable resize handles, shortcuts ignored in editable fields. Canvas elements derive accessible names from content — container kinds get explicit labels (the pre-UI audit fixed the masking bug; keep it fixed).

### Responsive
1280: collapse inspector by default. <1100: one dock at a time, as overlay. <768: page browsing, blueprint, review with sheet-based editing — no claim of full precision desktop editing on touch. Left dock 240–360 px, right 280–400 px, keyboard-resizable; layout preferences (panel widths, collapsed states, workspace layout) persist in browser localStorage under the namespaced key `quil.layout`, kept separate from project data; never store API keys or secrets there (DEC-011). No horizontal overflow in chrome.

## 3. Component disposition (existing → target; full detail in `.zcode/workspace/COMPONENT_MAPPING.md`)

| Existing | Disposition |
|---|---|
| `src/app/workspace/Shell.tsx` (3-panel AI/canvas/design) | **Replace composition** with header + activity strip + left nav (Pages/Layers/Rules) + central mode region (Blueprint/Design/Review) + right dock (Build/Inspect). Reuse its store lifecycle screens (loading/not-found/error/read-only banner) — they are layout-independent. Shell-level state becomes the single workspace controller. |
| `src/app/workspace/TopBar.tsx` | Restructure to the authoritative header (project menu, mode switch, save state, undo/redo, preview — inert Preview until supported). Keep save-status subscription pattern; un-fix positioning per design_plan (2).md §4. |
| `src/app/workspace/CanvasCard.tsx`, `CanvasCol.tsx` | Preserve renderer behaviour and a11y model; keep as the Design mode canvas projection (ScreenTabs moves out to the left Pages section; canvas top bar + floating toolbar per authoritative chrome). |
| `src/app/workspace/AIRail.tsx` | Dissolve as a container. GeneratePanel logic → Build tab; SpecPanel → Blueprint mode; DecisionList → Review mode / Rules. AI moves to the right dock — the authoritative decision (design_plan (2).md §4). |
| `src/app/workspace/GeneratePanel.tsx`, `DecisionDock.tsx` | GeneratePanel's engine (targeted candidates, scope, stale handling, AbortController) becomes the **Build** tab composer (breadcrumb, stage list from actual capabilities, constraints collapsed with count, composer 3–6 lines). DecisionDock is the candidate tray in **Review** mode. Preserve the proposal lifecycle (`record_candidate` → preview → approve/reject); targeted hero/button generation only — full-page generation does not exist; label "Generate alternatives". |
| `src/app/workspace/DecisionList.tsx` | Feeds **Review** mode (decision history, contradictions, deterministic impact evidence) and the **Rules** table. Not a right-sidebar tab. |
| `src/app/workspace/DesignRail.tsx` | Dissolve as a container; LayersPanel → left nav, Inspector → Inspect tab; eliminate the no-op "Design tree" button. |
| `src/app/workspace/Inspector.tsx`, `ScopePicker.tsx` | Inspector becomes the right-dock **Inspect** tab (selection-driven; Content/Layout/Appearance/Rules groups; validated-command editing; inherited-source display). ScopePicker is dead code with a props/type bug — do not surface. |
| `src/app/workspace/LayersPanel.tsx` | Moves to left nav under Layers; keep stable-snapshot subscription pattern. |
| `src/app/workspace/ScreenTabs.tsx` | Seeds the left-nav **Pages** section (searchable list, active row accent-soft; fix or remove the handlerless "+"; replace colour-only CoverageDot with text/state semantics). |
| `src/app/intake-flow/SpecPanel.tsx`, `SpecFlow.tsx`, `IntakeFlow.tsx` | SpecPanel is re-hosted as the **Blueprint** mode editing engine (central 720px document; draft/approved status; per-page approval). SpecFlow/IntakeFlow remain the `/new` discovery flow; keep `edit_page_spec`/`approve_page_spec` command adapters and real-button semantics. |
| `src/app/workspace/BlueprintEditor.tsx`, `Lock.tsx`, `QuestionCard.tsx`, `SitemapBoard.tsx` | Dormant scaffolding (zero importers); no workspace role; do not surface. |
| `src/ui/primitives/*` (Button, Card, Input, …) | Restyle via token migration only; keep APIs and a11y fixes. Replace the mechanical pressed-state in `base.css`; retire quiet/ghost variants; define or remove the four undefined tokens. |
| Editor behaviour (design-plan-report §3: "reuse the existing editor behavior rather than creating a second independent editor") | The audited archive's standalone editor module is **not present in the current tree**; the tested selection/zoom/pan/gesture/undo behaviour lives in the workspace canvas modules (`CanvasCol.tsx`, `CanvasCard.tsx`, `gestures.ts`, `pan.ts`, `resize.ts`) and the store's undo/redo. Reuse those; never fork a second editor. |
| `src/pages/Landing.tsx`, `Projects.tsx` | Redesign per §5 of design_plan (slim header, hero, projects list with search/empty/error states). Project deletion lives in the project-row menu with an explicit confirmation dialog that names the project and states whether deletion is permanent (DEC-009); Projects currently has no delete UI — repository supports `delete()`. |

## 4. Product decisions — RESOLVED by user approval (IMP-001 mandate, 2026-12-04)

All eight items below were open when this contract was written. Each is now decided; none may be re-opened silently by the UI implementer. Basis for every item: user approval, IMP-001 mandate, 2026-12-04.

1. **Dark theme shipping order — DECIDED AND EXECUTED as dark-first.** Launch is dark-only Deep Obsidian (DEC-001 revised, DEC-013, DEC-018 approved). The shipped dark `tokens.css` is the baseline to be replaced by the approved Deep Obsidian sheet in Stage 1 (IMP-002); its `prefers-color-scheme: light` block is removed. No light-mode switcher is exposed until light mode exists; a light reserve structure is documented but not implemented. The former "confirm light-first launch" question is superseded — no confirmation remains pending.
2. **BYOK key storage — DECIDED (DEC-010).** BYOK API keys are session-only: memory only, never plaintext in localStorage, cleared at session end, re-entry required each session. This implements AGENTS.md's secret rule ("BYOK keys never … in plaintext storage"); the plaintext `quil.provider` localStorage key must be migrated to session-only storage. Settings must not present key storage as persisted until then.
3. **Stale-tab refresh behaviour — DECIDED (DEC-008).** Stale-state banner + manual refresh: detect stale project revision, show a clear warning, let the user refresh deliberately. Never silently overwrite unsaved changes; never auto-reload in a way that could destroy unsaved work; no silent merging of conflicting changes.
4. **Project deletion UX — DECIDED (DEC-009).** Deletion lives in the project-row menu with an explicit confirmation dialog that names the project and states whether deletion is permanent. No duplicate delete action in project settings.
5. **Progressive page generation scope — DECIDED (DEC-012).** Page generation is targeted: generation alternatives for selected elements/sections and targeted refinements, always with user review/approval before applying. The persistent multi-stage generation engine is deferred. Ship the targeted generation in the Build tab (labelled "Generate alternatives"; page generation marked unavailable). Do not imply full-page or progressive multi-stage generation exists. Activity-strip AI status and Build states use the honest derivation (WORKSPACE_STATE_CONTRACT §5.2).
6. **Persistence of workspace layout preferences — DECIDED (DEC-011).** Panel widths, collapsed states, and workspace layout persist in browser localStorage under the namespaced key `quil.layout`, kept separate from project data; never store API keys or secrets there; preserve the existing state architecture.
7. **Decision-model extension scope — DECIDED (DEC-006).** Ship Review and Rules against the existing decision lifecycle (`approved/superseded/orphaned` + `proposed/approved/rejected/stale`). No v4→v5 schema migration before implementation; rationale, defer-status, modified-decision, candidate-to-decision functionality is deferred. Do not simulate unsupported domain behaviour in the UI.
8. **Inert controls policy — DECIDED (DEC-005).** Unavailable controls are hidden, with an EmptyState explanation where context is needed. No fake, decorative, or misleading controls (ToolStrip frame/text/hand, Preview, ScreenTabs "+" if left unimplemented); the workspace must not read as a wall of disabled future features.

## 5. Implementation gates (binding)

1. Baseline correctness first (done in pre-UI phase). 2. Tokens (Stage 1, IMP-002 — the 4.1 dark-first decision is executed) + shell/controller per the authoritative layout; render existing fixture, connect selection and undo. 3. Landing/projects/discovery/blueprint. 4. Build/inspect/review/rules with real proposal lifecycle, deterministic impact and honest generation status. 5. Missing progressive stages only after domain contracts and tests (IMPLEMENTATION_SEQUENCE missing-capability register). 6. Polish, a11y, performance, regression, release report.

The detailed execution order, reuse list, and missing-capability register are `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md`; the state rules are `.zcode/workspace/WORKSPACE_STATE_CONTRACT.md`; the component mapping is `.zcode/workspace/COMPONENT_MAPPING.md`; the reconciliation record is `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md`.

Screenshot matrix 1440×900 / 1280×800 / 1920×1080 / 390×844; review heuristic ≥18/20 with no zero. Functional golden test flow per design_plan §9 (create → approve → inherit → reload → isolation → stale rejection → read-only tab). `npm run typecheck`, `npm run lint`, `npm test`, `npm run bench` must be green; no fabricated screenshots or results.
