# Design Implementation Contract — Quil UI

**Status:** authoritative UI specification for the Stage 7 build, derived from `design_plan (2).md` (canonical, per its own header and `AGENTS.md` §UI contract, `.zcode/plans/PIPELINE.md`, and `PRODUCT.md`'s subordination note). This contract resolves the specification conflict found in the repository; it does **not** implement the interface.

---

## 1. Authority resolution (the conflict, settled)

| Question | Authority | Evidence |
|---|---|---|
| Visual direction (light Paper/Ink vs dark monochrome) | **`design_plan (2).md` §3 wins** | Its header: "Supersedes previous visual, positioning and workspace instructions, including conflicting UI sections in AGENTS.md, PRODUCT.md…". `AGENTS.md` §UI contract names it canonical. `PRODUCT.md` line 3 defers to it. `PIPELINE.md` §Canonical design authority confirms. |
| Workspace composition (AI-rail-left vs Pages-left/Build-right) | **`design_plan (2).md` §4 wins** ("a deliberate departure from the old layout") | Existing code (`src/app/workspace/Shell.tsx`: AI rail left, canvas center, design rail right) is the *old* layout and will be restructured during the UI build — documented here as target, not implemented. |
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

### Workspace regions (1440×900 reference)
52 px header · 48 px activity strip · 272 px left panel · flexible canvas · 332 px right panel; no gutters between regions, separators only. **Left = project navigation (Pages, Layers, Rules). Center = Blueprint / Design / Review modes. Right = contextual work (Build, Inspect); AI composer lives here.** Canvas top bar: page name, viewport, zoom fit/100%, preview; floating bottom toolbar: Select, Hand, Insert. One controller owns `activePageId, selectedId, mode, dock visibility, zoom, tool, preview candidate, request state`.

### Accessibility (non-negotiable, AGENTS UI contract)
WCAG 2.2 AA: keyboard operable, visible focus (2 px accent ring with offset), no colour-only state, async status announced (`aria-live`), reduced motion respected, focus trap/restore in dialogs, keyboard operable resize handles, shortcuts ignored in editable fields. Canvas elements derive accessible names from content — container kinds get explicit labels (the pre-UI audit fixed the masking bug; keep it fixed).

### Responsive
1280: collapse inspector by default. <1100: one dock at a time, as overlay. <768: page browsing, blueprint, review with sheet-based editing — no claim of full precision desktop editing on touch. Left dock 240–360 px, right 280–400 px, keyboard-resizable; preferences persisted separately from project state. No horizontal overflow in chrome.

## 3. Component disposition (existing → target)

| Existing | Disposition |
|---|---|
| `src/app/workspace/Shell.tsx` (3-panel AI/canvas/design) | **Replace composition** with header + activity strip + left nav + center mode + right dock. Reuse its store lifecycle screens (loading/not-found/error/read-only banner) — they are layout-independent. |
| `src/app/workspace/TopBar.tsx` | Restructure to design_plan header (project menu, mode tabs, save state, undo/redo, preview). Keep save-status subscription pattern. |
| `src/app/workspace/CanvasCard.tsx`, `CanvasCol.tsx` | Preserve renderer behaviour and a11y model; move to design mode center; add real fit/zoom transform sharing with overlays. |
| `src/app/workspace/AIRail.tsx`, `GeneratePanel.tsx`, `DecisionDock.tsx` | Consolidate into the right dock (Build) + Review mode. Preserve proposal lifecycle (`record_candidate` → preview → approve/reject). |
| `src/app/workspace/DesignRail.tsx`, `Inspector.tsx`, `ScopePicker.tsx` | Inspector moves to right dock "Inspect"; preserve validated-command editing, scope semantics, inherited-source display. |
| `src/app/workspace/LayersPanel.tsx` | Moves to left nav under Layers; keep stable-snapshot subscription pattern. |
| `src/app/workspace/SpecPanel.tsx`, `SpecFlow.tsx`, `IntakeFlow.tsx` | Become Blueprint mode and the `/new` discovery flow; keep `edit_page_spec`/`approve_page_spec` command adapters and real-button semantics. |
| `src/ui/primitives/*` (Button, Card, Input, …) | Restyle via token migration only; keep APIs and a11y fixes. Replace the mechanical pressed-state in `base.css`. |
| `src/app/editor.tsx` | Reuse its tested selection/zoom/pan/gesture behaviour; never fork a second editor. |
| `src/pages/Landing.tsx`, `Projects.tsx` | Redesign per §5 of design_plan (slim header, hero, projects list with search/empty/error/confirmed-delete). Projects currently has no delete UI — repository supports `delete()`. |

## 4. Unresolved decisions requiring explicit product approval

None of these may be decided silently by the UI implementer:

1. **Dark theme shipping order.** design_plan §3 makes light mode the launch target with "Dark (later)" tokens specified. The existing dark tokens are preserved in code until the tokens migration. *Decision needed:* confirm light-first launch and dark-mode phase, before any token file is rewritten.
2. **BYOK key storage.** AGENTS.md forbids plaintext storage of BYOK keys; today the key sits in plaintext `localStorage` (`quil.provider`). Options: session-only storage, OS-level keystore where available, or a documented acceptance of the conflict. *Decision needed before Settings UI is built; until then the Settings screen must not present key storage as "secure".*
3. **Stale-tab refresh behaviour.** A non-leader tab is read-only but holds stale state after another tab writes (broadcast sets status `unsaved` only). *Decision needed:* auto-reload vs. banner + manual reload prompt.
4. **Project deletion UX.** `projectRepository.delete()` exists but no UI uses it; design_plan requires confirmed delete. *Decision needed:* where delete lives (Projects list actions) and its confirmation pattern.
5. **Progressive page generation scope.** design_plan §7: "archive has targeted variant generation and spec skeleton commands"; full progressive page generation does not exist. *Decision needed:* ship "Generate alternatives" (element variants) and mark page generation unavailable, vs. implementing missing stage contracts first (domain work, not UI).
6. **Persistence of workspace layout preferences** (dock widths, collapsed state) separately from project state — mechanism (localStorage key vs. settings record) is undecided.

## 5. Implementation gates (from design_plan §9, binding)

1. Baseline correctness first (done in pre-UI phase). 2. Tokens + shell/controller; render existing fixture, connect selection and undo. 3. Landing/projects/discovery/blueprint. 4. Build/inspect/review/rules with real proposal lifecycle. 5. Missing progressive stages only after domain contracts and tests. 6. Polish, a11y, performance, regression, release report.

Screenshot matrix 1440×900 / 1280×800 / 1920×1080 / 390×844; review heuristic ≥18/20 with no zero. Functional golden test flow per design_plan §9 (create → approve → inherit → reload → isolation → stale rejection → read-only tab). `npm run typecheck`, `npm run lint`, `npm test`, `npm run bench` must be green; no fabricated screenshots or results.
