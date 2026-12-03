# Design Implementation Contract — Quil UI

**Status:** authoritative UI specification for the Stage 7 build. **2026-12-03 amendment:** workspace composition, surface naming, and tab ordering are now governed by `.zcode/workspace/WORKSPACE_SPEC.json` / `.md` (canonical workspace specification), which supersedes the composition mandated by `design_plan (2).md` §4 and the earlier revision of this contract (§2 "Workspace regions", §3 rows referencing Build/Inspect tabs and Blueprint/Design/Review centre modes). This contract retains binding authority over visual direction, tokens, typography, accessibility, motion, and the implementation gates. It does **not** implement the interface.

---

## 1. Authority resolution (the conflict, settled)

| Question | Authority | Evidence |
|---|---|---|
| Workspace composition, surface naming, tab order, generation surfaces | **`.zcode/workspace/WORKSPACE_SPEC.json` / `.md` wins** | Consolidated 2026-12-03 after repository-wide reconciliation of all competing specs (see the supersession table in the spec). Left = Pages/Layers/Rules; centre = Generation Stage + canvas + persistent Generation Box; right = tabs Decisions / Page Spec / Inspect (default Decisions). |
| Visual direction (light Paper/Ink vs dark monochrome) | **`design_plan (2).md` §3, pending explicit product approval** | Its header: "Supersedes previous visual, positioning and workspace instructions, including conflicting UI sections in AGENTS.md, PRODUCT.md…". The actually implemented `tokens.css` is a third dark palette matching neither authority; the theme is an explicit approval gate (WORKSPACE_SPEC §6, contract §4.1). No theme switch may be implemented silently. |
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

### Workspace regions (1440×900 reference) — per WORKSPACE_SPEC.json §layout/§regions, 2026-12-03

Header · left sidebar (240–360px) · flexible central workspace · right sidebar (280–400px); no gutters between regions, separators only. **Left = navigation and organization: Project header, Pages, Layers, Rules. Central workspace = workspace header · Generation Stage · Design Canvas · persistent Generation Box (canvas receives the largest uninterrupted area). Right = AI decision transparency and contextual inspection, tabs in this exact order: Decisions (default), Page Spec, Inspect.** Header: project breadcrumb, current page, save status, undo/redo, Preview (inert), Export (inert), workspace menu. Surface naming uses only the canonical terms (Decisions, Page Spec, Inspect, Pages, Layers, Rules, Generation Stage, Generation Box, Design Canvas); "AI Rail", "Design Rail", "Blueprint", "Review", "Build" are not retained as surface names. The Generation Stage derives its display from real execution state only — never fabricated progress or simulated stages (WORKSPACE_STATE_CONTRACT §5.2). One controller owns `activePageId, selectedId, tab, sidebar visibility, zoom, tool, preview candidate, request state`.

### Accessibility (non-negotiable, AGENTS UI contract)
WCAG 2.2 AA: keyboard operable, visible focus (2 px accent ring with offset), no colour-only state, async status announced (`aria-live`), reduced motion respected, focus trap/restore in dialogs, keyboard operable resize handles, shortcuts ignored in editable fields. Canvas elements derive accessible names from content — container kinds get explicit labels (the pre-UI audit fixed the masking bug; keep it fixed).

### Responsive
1280: collapse inspector by default. <1100: one dock at a time, as overlay. <768: page browsing, blueprint, review with sheet-based editing — no claim of full precision desktop editing on touch. Left dock 240–360 px, right 280–400 px, keyboard-resizable; preferences persisted separately from project state. No horizontal overflow in chrome.

## 3. Component disposition (existing → target; full detail in `.zcode/workspace/COMPONENT_MAPPING.md`)

| Existing | Disposition |
|---|---|
| `src/app/workspace/Shell.tsx` (3-panel AI/canvas/design) | **Replace composition** with header + left nav (Project header/Pages/Layers/Rules) + central workspace (Generation Stage, canvas, Generation Box) + right tabs (Decisions/Page Spec/Inspect). Reuse its store lifecycle screens (loading/not-found/error/read-only banner) — they are layout-independent. |
| `src/app/workspace/TopBar.tsx` | Restructure to the canonical header (breadcrumb, current page, save state, undo/redo, inert Preview, inert Export, workspace menu). Keep save-status subscription pattern. |
| `src/app/workspace/CanvasCard.tsx`, `CanvasCol.tsx` | Preserve renderer behaviour and a11y model; keep as the Design Canvas projection in the central workspace (ScreenTabs moves out to the left Pages section). |
| `src/app/workspace/AIRail.tsx` | Dissolve as a container. GeneratePanel logic → Generation Box; SpecPanel → Page Spec tab; DecisionList → Decisions tab. |
| `src/app/workspace/GeneratePanel.tsx`, `DecisionDock.tsx` | GeneratePanel's engine (targeted candidates, scope, stale handling, AbortController) becomes the **Generation Box** (persistent, centre bottom). DecisionDock stays the proposal preview tray. Preserve the proposal lifecycle (`record_candidate` → preview → approve/reject); targeted hero/button generation only — full-page generation does not exist. |
| `src/app/workspace/DecisionList.tsx` | Becomes the **Decisions** tab (right sidebar, default): unresolved-first, pending counts, contradiction fix actions preserved. |
| `src/app/workspace/DesignRail.tsx` | Dissolve as a container; LayersPanel → left sidebar, Inspector → Inspect tab. |
| `src/app/workspace/Inspector.tsx`, `ScopePicker.tsx` | Inspector becomes right-sidebar tab 3 (Inspect, secondary, selection-driven); preserve validated-command editing, scope semantics, inherited-source display. ScopePicker stays dormant (unused; local-only choice). |
| `src/app/workspace/LayersPanel.tsx` | Moves to left nav under Layers; keep stable-snapshot subscription pattern. |
| `src/app/workspace/ScreenTabs.tsx` | Seeds the left-sidebar **Pages** section (list form; fix or remove the handlerless "+"). |
| `src/app/intake-flow/SpecPanel.tsx`, `SpecFlow.tsx`, `IntakeFlow.tsx` | SpecPanel is re-hosted as the **Page Spec** tab (status + version always visible). SpecFlow/IntakeFlow remain the `/new` discovery flow; keep `edit_page_spec`/`approve_page_spec` command adapters and real-button semantics. |
| `src/app/workspace/BlueprintEditor.tsx`, `Lock.tsx`, `QuestionCard.tsx`, `SitemapBoard.tsx` | Dormant scaffolding; no workspace role. Leave unchanged. |
| `src/ui/primitives/*` (Button, Card, Input, …) | Restyle via token migration only; keep APIs and a11y fixes. Replace the mechanical pressed-state in `base.css`. |
| `src/app/editor.tsx` | Reuse its tested selection/zoom/pan/gesture behaviour; never fork a second editor. |
| `src/pages/Landing.tsx`, `Projects.tsx` | Redesign per §5 of design_plan (slim header, hero, projects list with search/empty/error/confirmed-delete). Projects currently has no delete UI — repository supports `delete()`. |

## 4. Unresolved decisions requiring explicit product approval

None of these may be decided silently by the UI implementer:

1. **Theme confirmation (approval gate).** Three palettes coexist: dark espresso (functionality JSON / redesign doc), light Paper/Ink (this contract's mandated direction), and the shipped dark near-black `tokens.css` (#010007 / #06282F) that matches neither. Per WORKSPACE_SPEC §6: no silent theme switch; product must confirm light-first Paper/Ink (recommended) or another direction **before any token file is rewritten or any surface is built against tokens**.
2. **BYOK key storage.** AGENTS.md forbids plaintext storage of BYOK keys; today the key sits in plaintext `localStorage` (`quil.provider`). Options: session-only storage, OS-level keystore where available, or a documented acceptance of the conflict. *Decision needed before Settings UI is built; until then the Settings screen must not present key storage as "secure".*
3. **Stale-tab refresh behaviour.** A non-leader tab is read-only but holds stale state after another tab writes (broadcast sets status `unsaved` only). *Decision needed:* auto-reload vs. banner + manual reload prompt.
4. **Project deletion UX.** `projectRepository.delete()` exists but no UI uses it; design_plan requires confirmed delete. *Decision needed:* where delete lives (Projects list actions) and its confirmation pattern.
5. **Progressive page generation scope.** The archive has targeted variant generation (hero/button) and deterministic spec-skeleton commands; full page generation does not exist. *Decision needed:* ship targeted generation in the Generation Box and mark page generation unavailable, vs. implementing the missing stage engine first (domain work, not UI). The Generation Stage strip must use the honest derivation (WORKSPACE_STATE_CONTRACT §5.2) until a real engine exists.
6. **Persistence of workspace layout preferences** (sidebar widths, collapsed state) separately from project state — mechanism (localStorage key vs. settings record) is undecided.
7. **Decision-model extension scope.** Implemented decision states are `approved/superseded/orphaned` + candidate outcomes `proposed/approved/rejected/stale`; target states add Proposed/Awaiting review/Modified/Deferred/rationale/defer action. *Decision needed:* extend the model now (schema migration + new commands) or ship the Decisions tab against the implemented lifecycle first (IMPLEMENTATION_SEQUENCE Phase 0.2).
8. **Inert controls policy.** Hide controls with no backing capability (ToolStrip frame/text/hand, Preview, Export, ScreenTabs "+" if left unimplemented) vs render them disabled. *Decision needed:* affects capability-honesty presentation across every toolbar (IMPLEMENTATION_SEQUENCE Phase 0.3).

## 5. Implementation gates (binding, updated 2026-12-03)

1. Baseline correctness first (done in pre-UI phase). 2. Tokens (after theme approval) + shell re-composition per WORKSPACE_SPEC layout; render existing fixture, connect selection and undo. 3. Landing/projects/discovery. 4. Primary surfaces: Decisions tab, Page Spec tab, Inspect tab, Generation Stage strip, Generation Box — real proposal lifecycle and honest stage derivation. 5. Secondary surfaces (Rules, canvas toolbar consolidation, inspector provenance). 6. Missing progressive stages only after domain contracts and tests (IMPLEMENTATION_SEQUENCE Phase 5). 7. Polish, a11y, performance, regression, release report.

The detailed execution order, reuse list, and missing-capability register are `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md`; the state rules are `.zcode/workspace/WORKSPACE_STATE_CONTRACT.md`.

Screenshot matrix 1440×900 / 1280×800 / 1920×1080 / 390×844; review heuristic ≥18/20 with no zero. Functional golden test flow per design_plan §9 (create → approve → inherit → reload → isolation → stale rejection → read-only tab). `npm run typecheck`, `npm run lint`, `npm test`, `npm run bench` must be green; no fabricated screenshots or results.
