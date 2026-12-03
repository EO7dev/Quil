# Design Implementation Contract — Quil UI

**Status:** authoritative UI specification for the Stage 7 build, derived from `design_plan (2).md` (canonical, per its own header and `AGENTS.md` §UI contract, `.zcode/plans/PIPELINE.md`, and `PRODUCT.md`'s subordination note). **2026-12-03 reconciliation:** the seven-agent compiled reports (`.zcode/plans/design-plan-report.md`, `design-constitution-report.md`, and the stage 1–5 reports) are the sole authority for workspace architecture and design implementation; this contract conforms to them, and `.zcode/workspace/*` documents conform to this contract. It does **not** implement the interface.

---

## 1. Authority resolution (the conflict, settled)

| Question | Authority | Evidence |
|---|---|---|
| Workspace composition, surface naming, tab order, generation surfaces | **The seven-agent compiled design wins**: `.zcode/plans/design-plan-report.md` §3–§4 and `design_plan (2).md` §4 | Left = Pages/Layers/Rules navigation; centre = Blueprint / Design / Review modes; right = contextual Build / Inspect dock; header = project menu, mode switch, actual save state, undo/redo, preview. The 2026-12-03 v1 workspace proposal (Decisions/Page Spec/Inspect right tabs, Generation Stage strip, Generation Box) was withdrawn in the authority reconciliation (see `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md`). |
| Visual direction (light Paper/Ink vs dark monochrome) | **`design_plan (2).md` §3 and the design constitution §3 win: light-first Paper/Ink; dark mode deferred until light mode is complete** | Its header: "Supersedes previous visual, positioning and workspace instructions, including conflicting UI sections in AGENTS.md, PRODUCT.md…". The shipped dark `tokens.css` and its `prefers-color-scheme: light` override are recorded violations to be replaced in the Phase 2 token migration — the theme direction itself is not ambiguous under the authoritative design. |
| Button pressed-state treatment | **`design_plan (2).md` §3 wins** ("No previous violet/mechanical-button requirement") | `src/ui/base.css` lines 47–77 (`translateY(3px)` press, 3px border-bottom) conflict and must be replaced in the tokens migration. |
| Historical docs (`design_plan.md`, `UI_DESIGN_PLAN.md`, `UX_redesign (1).md`, `design/`, `spec/`, `MVP_distill_plan.md`, etc.) | Retained as history; **must not override** the canonical spec | PIPELINE.md artifact-integrity rule. |

`AGENTS.md` remains the sole authority for architecture, security, persistence, performance, and process (now that the unrelated AWS block is removed).

## 2. Authoritative visual direction

Paper / Ink — quiet, light-first professional editor. Warm neutral chrome, near-black ink, restrained cobalt accent. The user's artwork is the hero. Dark mode is optional *after* light mode passes all gates. Forbidden: gradients, glass, neon, ornamental cards, giant headings, decorative badges, emoji icons, gratuitous shadows, fake-browser-frame screenshots.

### Color tokens (single source; implement in `src/ui/tokens.css`)

| Token | Light | Dark (later phase) |
|---|---|---|
| shell | `#F7F7F5` | `#191B1E` |
| panel | `#FFFFFF` | `#222428` |
| canvas | `#E9EBEE` | `#141619` |
| text | `#20242B` | `#F0F1F3` |
| secondary | `#5E6673` | `#B0B6C0` |
| border | `#DDE0E5` | `#383C44` |
| hover | `#F0F2F5` | `#30343B` |
| accent | `#2457D6` | `#92B0FF` |
| accent-soft | `#EAF0FF` | `#283A61` |
| danger | `#B42318` | `#FFAAA4` |
| success | `#18734A` | `#80D7A7` |

Accent is reserved for approved decisions, selection, and focus — never decoration. No second accent, no gradients on chrome (PRODUCT.md brand commitment survives the theme change).

### Typography
- Inter (already in dependencies), system fallback. IBM Plex Mono only for IDs, dimensions, code.
- App text 13/20; secondary 12/18; headings 14/20 medium; page title 24/32 semibold; landing headline 52/56 desktop, 36/42 mobile. Tabular numerals for dimensions. No uppercase labels except tiny metadata when necessary.

### Spacing, geometry, motion
- Spacing scale 4, 8, 12, 16, 20, 24, 32, 48. Panel padding 16; rows 32–36; inputs 36; primary buttons 36–40; toolbar icons 16–18 with 32–36 hit areas (touch 44). Radius 6 controls, 8 dialogs, 4 canvas artboard. Borders 1px. Subtle shadows only for floating menus/dialogs and artboards.
- Motion: dock transitions 160 ms ease-out; popover 120 ms; selection 100 ms; reduced-motion disables movement. No layout animation on drag or canvas nodes.
- Icons: Lucide consistently, stroke 1.75–2, no mixed emoji/Unicode glyph icons. Tooltips for icon-only actions; visible labels for important actions.

### Workspace regions (1440×900 reference) — per design-plan-report §3, design-constitution §4, design_plan (2).md §4

52 px header · 48 px activity strip · 272 px left navigation · flexible 788 px canvas · 332 px right contextual dock; no gutters between regions, separators only; 40 px canvas breathing room; independent scrolling; `minmax(0,1fr)`, `min-height:0`, `100dvh`; no horizontal chrome overflow; header not fixed over content. **Left = project navigation (Pages, Layers, Rules). Centre = Blueprint / Design / Review modes — three distinct central working modes, not tabs of one generic view. Right = contextual Build (the AI composer lives here) and Inspect tabs. Header = project menu, mode switch (Blueprint | Design | Review), actual save state, undo/redo, preview.** Canvas top bar: page name, viewport, zoom fit/100%, preview; floating bottom toolbar: Select, Hand, Insert. Blueprint is the central mode for defining and approving page structure; Design is the canvas editing mode; Review is the central comparison/impact mode with the explicit scope sheet; Build is a contextual right-rail activity; Inspect is contextual editing of the selected element. Do not move Page Spec, Decisions, Generation Stage or other surfaces into new regions merely because a different arrangement seems convenient: page-structure editing lives in Blueprint, candidate evaluation and scoped approval live in Review, decision history and contradictions surface through Rules, and generation status is communicated through the activity strip and Build states. One controller owns `activePageId, selectedId, mode, dock visibility, zoom, tool, candidate preview, request state`; the active page and valid selection persist across modes; selecting a node must not unexpectedly switch tabs while the user is typing; focus mode hides both docks and the activity strip (Escape restores).

### Accessibility (non-negotiable, AGENTS UI contract)
WCAG 2.2 AA: keyboard operable, visible focus (2 px accent ring with offset), no colour-only state, async status announced (`aria-live`), reduced motion respected, focus trap/restore in dialogs, keyboard operable resize handles, shortcuts ignored in editable fields. Canvas elements derive accessible names from content — container kinds get explicit labels (the pre-UI audit fixed the masking bug; keep it fixed).

### Responsive
1280: collapse inspector by default. <1100: one dock at a time, as overlay. <768: page browsing, blueprint, review with sheet-based editing — no claim of full precision desktop editing on touch. Left dock 240–360 px, right 280–400 px, keyboard-resizable; preferences persisted separately from project state. No horizontal overflow in chrome.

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
| `src/pages/Landing.tsx`, `Projects.tsx` | Redesign per §5 of design_plan (slim header, hero, projects list with search/empty/error/confirmed-delete). Projects currently has no delete UI — repository supports `delete()`. |

## 4. Unresolved decisions requiring explicit product approval

None of these may be decided silently by the UI implementer:

1. **Dark theme shipping order.** Paper/Ink light-first is mandated (constitution §3, design_plan §3) and dark mode is deferred until light mode passes all gates; the shipped dark `tokens.css` is a recorded violation replaced in the Phase 2 token migration. *Decision needed:* confirm light-first launch sequencing before any token file is rewritten.
2. **BYOK key storage.** AGENTS.md forbids plaintext storage of BYOK keys; today the key sits in plaintext `localStorage` (`quil.provider`). Options: session-only storage, OS-level keystore where available, or a documented acceptance of the conflict. *Decision needed before Settings UI is built; until then the Settings screen must not present key storage as "secure".*
3. **Stale-tab refresh behaviour.** A non-leader tab is read-only but holds stale state after another tab writes (broadcast sets status `unsaved` only). *Decision needed:* auto-reload vs. banner + manual reload prompt.
4. **Project deletion UX.** `projectRepository.delete()` exists but no UI uses it; design_plan requires confirmed delete. *Decision needed:* where delete lives (Projects list actions) and its confirmation pattern.
5. **Progressive page generation scope.** The archive has targeted variant generation (hero/button) and deterministic spec-skeleton commands; full page generation does not exist. *Decision needed:* ship targeted generation in the Build tab (labelled "Generate alternatives", page generation marked unavailable) vs. implementing the missing stage engine first (domain work, not UI). Activity-strip AI status and Build states must use the honest derivation (WORKSPACE_STATE_CONTRACT §5.2) until a real engine exists.
6. **Persistence of workspace layout preferences** (dock widths, collapsed state) separately from project state — mechanism (localStorage key vs. settings record) is undecided.
7. **Decision-model extension scope.** Implemented decision states are `approved/superseded/orphaned` + candidate outcomes `proposed/approved/rejected/stale`; target adds rationale field, defer status, first-class modified. *Decision needed:* extend the model now (schema migration + new commands) or ship Review/Rules against the implemented lifecycle first (IMPLEMENTATION_SEQUENCE Phase 0.2).
8. **Inert controls policy.** Hide controls with no backing capability (ToolStrip frame/text/hand, Preview, ScreenTabs "+" if left unimplemented) vs render them disabled. *Decision needed:* affects capability-honesty presentation across every toolbar (IMPLEMENTATION_SEQUENCE Phase 0.3).

## 5. Implementation gates (binding)

1. Baseline correctness first (done in pre-UI phase). 2. Tokens (after 4.1 confirmation) + shell/controller per the authoritative layout; render existing fixture, connect selection and undo. 3. Landing/projects/discovery/blueprint. 4. Build/inspect/review/rules with real proposal lifecycle, deterministic impact and honest generation status. 5. Missing progressive stages only after domain contracts and tests (IMPLEMENTATION_SEQUENCE missing-capability register). 6. Polish, a11y, performance, regression, release report.

The detailed execution order, reuse list, and missing-capability register are `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md`; the state rules are `.zcode/workspace/WORKSPACE_STATE_CONTRACT.md`; the component mapping is `.zcode/workspace/COMPONENT_MAPPING.md`; the reconciliation record is `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md`.

Screenshot matrix 1440×900 / 1280×800 / 1920×1080 / 390×844; review heuristic ≥18/20 with no zero. Functional golden test flow per design_plan §9 (create → approve → inherit → reload → isolation → stale rejection → read-only tab). `npm run typecheck`, `npm run lint`, `npm test`, `npm run bench` must be green; no fabricated screenshots or results.
