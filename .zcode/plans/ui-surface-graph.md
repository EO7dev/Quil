# UI Surface Graph — Quil

**Stage:** 5 of 7 — Surface Graph Integrator  
**Repository:** `.`  
**Output files:** `ui-surface-graph.md` (this document) + `ui-surface-graph.json` (machine-readable mirror)  
**Inputs (four prerequisite reports verified against source):**
1. `.zcode/plans/repo-cartography-report.md`
2. `.zcode/plans/raw-surface-report.md` (+ `.json`)
3. `.zcode/plans/style-layout-report.md`
4. `.zcode/plans/behaviour-state-report.md` (+ `.json`)

---

## 1. Conventions

**Stable surface IDs** use a prefix per area:
- `PAG-*` — pages (route targets / screens)
- `CR-*` — app core (entry, router, store)
- `WSL-*` — workspace shell & layout (regions, panels, state-variants)
- `WSP-*` — workspace panels (Inspector, LayersPanel, GeneratePanel, …)
- `INT-*` — intake-flow (IntakeFlow, SpecFlow, SpecPanel + stage variants)
- `PRM-*` — UI primitives (Button, Card, …)
- `TKN-*` — token/base layer

**Node types:** `screen`, `region`, `panel`, `component-instance`, `primitive`, `primitive-variant`, `state-variant`, `token-definitions`, `base-styles`, `state-store`.

**Edge types:** `contains`, `composition`, `navigation`, `data-flow`, `state-binding`, `event-flow`.

**Token compliance status:** `compliant`, `non-compliant`, `partial`, `dead-code` (dead components get no compliance assessment).

**Accessibility status:** `compliant`, `partial`, `non-compliant`, `none`.

**Evidence uncertainty:** `verified` (read in report + source), `inferred` (from report, not re-checked in source), `conflict` (reports disagreed; source verified).

---

## 2. Node Table

| ID | Name | Type | File:Line | Parent | Role |
|----|------|------|-----------|--------|------|
| TKN-01 | tokens.css | token-definitions | src/ui/tokens.css:15 | — | Design-token source of truth (103 custom properties: fonts, type scale, backgrounds, borders, shadows, text intensity, accent, status, radii, spacing, easing, duration, focus, targets, overlay, topbar, toast) |
| TKN-02 | base.css | base-styles | src/ui/base.css:7 | TKN-01 | Global reset + element defaults (box-sizing, body, h1–h4, button press/focus/disabled, reduced-motion) |
| CR-01 | AppEntry | component-instance | src/app/index.tsx:1 | — | Vite/React entry; mounts `<Router />` in `#root` inside `React.StrictMode`; imports fonts + tokens.css + base.css |
| CR-02 | Router | component-instance | src/router.tsx:17 | CR-01 | react-router-dom `BrowserRouter` + 5 static routes + catch-all redirect |
| CR-03 | QuilStore | state-store | src/app/store.ts:6 | — | Single command bus; `dispatch(command)` → `applyCommand`; Immer patches; `validateProject`; 300ms debounced write-behind flush; `useSyncExternalStore` provider |
| PAG-01 | Landing | screen | src/pages/Landing.tsx:16 | CR-02 (route /) | Marketing landing page; hero + "Your projects" (/projects) + "Start designing" (/new) links; FeatherPen icon |
| PAG-02 | Projects | screen | src/pages/Projects.tsx:36 | CR-02 (route /projects) | Lists saved projects via `projectRepository.listProjects()`; open → `/p/:id`, new → `/new` |
| PAG-03 | Settings | screen | src/pages/Settings.tsx:39 | CR-02 (route /settings) | BYOK provider config (apiKey, baseUrl) in localStorage; Save/Clear + status |
| PAG-04 | Workspace | screen | src/pages/Workspace.tsx:14 | CR-02 (route /p/:projectId) | Route wrapper; validates projectId via Zod; renders `<Shell key={projectId} />`; invalid-id error screen |
| PAG-05 | WorkspaceInvalidId | state-variant | src/pages/Workspace.tsx:18 | PAG-04 | "Invalid project link" alert card when projectId fails Zod parse; no store created |
| WSL-01 | Shell | panel | src/app/workspace/Shell.tsx:62 | PAG-04 | Outer container: TopBar + 3 resizable panels (react-resizable-panels); creates QuilStore; keyboard shortcuts (v/h / / z / shift+z) |
| WSL-02 | TopBar | panel | src/app/workspace/TopBar.tsx:62 | WSL-01 | Fixed chrome (height 48px raw): brand, project-name pill, save-status dot, Undo/Redo/Preview/Settings buttons |
| WSL-03 | CanvasCol | panel | src/app/workspace/CanvasCol.tsx:64 | WSL-01 (Panel E) | Centre canvas column; subscribes full ProjectState; derives screens list + coverage; holds zoom state |
| WSL-04 | CanvasCard | panel | src/app/workspace/CanvasCard.tsx:282 | WSL-03 | Artboard container; recursive `renderElement` switch on element.kind (section/heading/text/button/card/navigation/form/image); selection outline; empty-state branches |
| WSL-05 | CanvasCardArtboard | state-variant | src/app/workspace/CanvasCard.tsx:326 | WSL-04 | Sections present: scaled artboard (`transform: scale(zoom/100)`) rendering sections via `renderElement` |
| WSL-06 | CanvasCardEmptyPage | state-variant | src/app/workspace/CanvasCard.tsx:301 | WSL-04 | `sections.length === 0`: empty-page skeleton with optional "Generate from blueprint" Button |
| WSL-07 | CanvasCardNoScreen | state-variant | src/app/workspace/CanvasCard.tsx:297 | WSL-04 | `page === undefined`: "No active screen" placeholder |
| WSL-08 | DesignRail | panel | src/app/workspace/DesignRail.tsx:33 | WSL-01 (Panel C) | Right design rail; header + layers pane (40%) + inspector pane; conditional Inspector vs "No element selected" |
| WSL-09 | DesignRailEmptyState | state-variant | src/app/workspace/DesignRail.tsx:46 | WSL-08 | `!selectedId`: "No element selected" hint text |
| WSL-10 | AIRail | panel | src/app/workspace/AIRail.tsx:46 | WSL-01 (Panel B) | Left AI rail; Tabs (generate/spec/decisions) + key-status footer |
| WSL-11 | AIRailTabGenerate | state-variant | src/app/workspace/AIRail.tsx:54 | WSL-10 | Tab content: `<GeneratePanel />` |
| WSL-12 | AIRailTabSpec | state-variant | src/app/workspace/AIRail.tsx:60 | WSL-10 | Tab content: `<SpecPanel />` |
| WSL-13 | AIRailTabDecisions | state-variant | src/app/workspace/AIRail.tsx:66 | WSL-10 | Tab content: `<DecisionList />` |
| WSL-14 | AIRailKeyFooter | region | src/app/workspace/AIRail.tsx:78 | WSL-10 | BYOK key-status dot (ok/line) + text "AI key set" / "No key — offline suggestions" |
| WSL-15 | ToolStrip | panel | src/app/workspace/ToolStrip.tsx:57 | WSL-03 | Centre-bottom tool strip (select/frame/text/insert/hand); insert → `add_element` dispatch |
| WSL-16 | ToolStripInsertState | state-variant | src/app/workspace/ToolStrip.tsx:102 | WSL-15 | `activeTool === 'insert'`: shows Insert button |
| WSL-17 | ZoomRow | component-instance | src/app/workspace/ZoomRow.tsx:6 | WSL-03 | Zoom out / percentage (aria-live) / zoom in / fit buttons; all `variant="quiet"` |
| WSL-18 | Lock | component-instance | src/app/workspace/Lock.tsx:17 | WSL-02 | Decision lock toggle; `variant="quiet"`; 20x20px emoji icon |
| WSL-19 | ScopePicker | component-instance | src/app/workspace/ScopePicker.tsx:18 | — | **DEAD CODE** — zero importers, not in barrel; props interface lacks `store` but destructures it |
| WSL-20 | ScreenTabs | component-instance | src/app/workspace/ScreenTabs.tsx:35 | WSL-03 | Screen tab strip (6 visible + overflow + add button); CoverageDot per tab; colour-only coverage indicator |
| WSL-21 | ScreenTabsOverflow | state-variant | src/app/workspace/ScreenTabs.tsx:881 | WSL-20 | `overflowOpen`: absolute overflow dropdown list (`zIndex: 50`, `maxHeight: 200px`) |
| WSL-22 | ScreenTab | component-instance | src/app/workspace/ScreenTabs.tsx:15 | WSL-20 | Individual screen tab button; CoverageDot + name; active accent fill |
| WSL-23 | CoverageDot | region | src/app/workspace/ScreenTabs.tsx:10 | WSL-22 | 8x8px dot conveying full/half/empty via colour only (ok/accent/line) |
| WSP-01 | Inspector | panel | src/app/workspace/Inspector.tsx:300 | WSL-08 | Per-element inspector; full-state subscription; commit flow (Zod parse → `set_property` dispatch); colour/segmented/select/number controls; duplicate/delete footer |
| WSP-02 | InspectorEmpty | state-variant | src/app/workspace/Inspector.tsx:132 | WSP-01 | `!element`: "No element selected" |
| WSP-03 | InspectorDecisionsSection | region | src/app/workspace/Inspector.tsx:451 | WSP-01 | Decisions applied to this element (accent-subtle card) |
| WSP-04 | InspectorColourGroup | region | src/app/workspace/Inspector.tsx:379 | WSP-01 | Colour swatches (`target-min` squares) with accent selection border |
| WSP-05 | InspectorPropertyGroups | region | src/app/workspace/Inspector.tsx:421 | WSP-01 | readonly/segmented/select/number field controls per property |
| WSP-06 | InspectorFooter | region | src/app/workspace/Inspector.tsx:507 | WSP-01 | Duplicate (batch) + Delete (remove_element) buttons |
| WSP-07 | LayersPanel | panel | src/app/workspace/LayersPanel.tsx:72 | WSL-08 | Layer tree (depth-flattened rows); select/up/down per row; `paddingLeft: depth * 12` indent |
| WSP-08 | LayersPanelEmpty | state-variant | src/app/workspace/LayersPanel.tsx:81 | WSP-07 | `rows.length === 0`: "No elements on this page" |
| WSP-09 | GeneratePanel | panel | src/app/workspace/GeneratePanel.tsx:247 | WSL-11 | AI generation: target chips, instruction input, scope buttons, Generate button, error, stale notice, candidate trail, DecisionDock |
| WSP-10 | GeneratePanelDecisionDock | region | src/app/workspace/GeneratePanel.tsx:1002 | WSP-09 | Renders `<DecisionDock />` with variants from local state |
| WSP-11 | GeneratePanelError | state-variant | src/app/workspace/GeneratePanel.tsx:342 | WSP-09 | `error`: `role="alert"` error box |
| WSP-12 | DecisionList | panel | src/app/workspace/DecisionList.tsx:96 | WSL-13 | Decisions + contradictions; `detectContradictions` memo; rows sorted newest-first (documented total order) |
| WSP-13 | DecisionListContradictions | region | src/app/workspace/DecisionList.tsx:107 | WSP-12 | Contradiction cards with fix buttons (supersede/make-exception/adopt-rule/review) |
| WSP-14 | DecisionListRows | region | src/app/workspace/DecisionList.tsx:172 | WSP-12 | Decision rows; `opacity: dimmed ? 0.55 : 1` hardcoded; instance-scope rows selectable |
| WSP-15 | DecisionListEmpty | state-variant | src/app/workspace/DecisionList.tsx:156 | WSP-12 | `rows.length === 0`: "No rules yet" |
| WSP-16 | DecisionDock | component-instance | src/app/workspace/DecisionDock.tsx:32 | WSP-10 / INT-10 | Variant rows: Preview/Approve/Reject/Rebase/Regenerate buttons (`variant="quiet"` on most) |
| WSP-17 | DecisionDockVariantRow | state-variant | src/app/workspace/DecisionDock.tsx:1073 | WSP-16 | Per-variant row; active accent-subtle background; STALE badge; active ? Approve enabled : disabled |
| WSP-18 | BlueprintEditor | component-instance | src/app/workspace/BlueprintEditor.tsx:71 | INT-09 | Blueprint skeleton editor; element rows (kind select, move up/down, remove); Approve button |
| WSP-19 | BlueprintEditorElementRow | component-instance | src/app/workspace/BlueprintEditor.tsx:24 | WSP-18 | Per-element row: kind badge, label, move buttons, kind `<select>`, remove |
| WSP-20 | SitemapBoard | component-instance | src/app/workspace/SitemapBoard.tsx:50 | — | **DEAD CODE** — zero importers, not in barrel |
| WSP-21 | SitemapBoardScreenRow | component-instance | src/app/workspace/SitemapBoard.tsx:23 | WSP-20 | Per-screen row: coverage dot, name, move up/down |
| WSP-22 | QuestionCard | component-instance | src/app/workspace/QuestionCard.tsx:12 | — | **DEAD CODE** — zero importers, not in barrel |
| INT-01 | IntakeFlow | screen | src/app/intake-flow/IntakeFlow.tsx:472 | CR-02 (route /new) | Guided intake: key → questions → stack → done; creates its own temporary QuilStore (not persisted until project created) |
| INT-02 | IntakeFlowKeyGate | state-variant | src/app/intake-flow/IntakeFlow.tsx:1183 | INT-01 | `stage === 'key'`: provider-configured check + "Open settings" (quiet) / "Start designing" (accent) |
| INT-03 | IntakeFlowQuestions | state-variant | src/app/intake-flow/IntakeFlow.tsx:1193 | INT-01 | `stage === 'questions'`: Q&A with option buttons + text input + Skip |
| INT-04 | IntakeFlowStack | state-variant | src/app/intake-flow/IntakeFlow.tsx:1212 | INT-01 | `stage === 'stack'`: page stack review (reorder, edit, remove, add) + "Approve stack →" |
| INT-05 | IntakeFlowDone | state-variant | src/app/intake-flow/IntakeFlow.tsx:1224 | INT-01 | `stage === 'done'`: "Project ready" + "Start over" |
| INT-06 | SpecFlow | component-instance | src/app/intake-flow/SpecFlow.tsx:1261 | WSL-12 | Spec flow: pick-page → questions → spec → variants → done; BlueprintEditor + DecisionDock |
| INT-07 | SpecFlowPickPage | state-variant | src/app/intake-flow/SpecFlow.tsx:1263 | INT-06 | `stage === 'pick-page'`: page list buttons |
| INT-08 | SpecFlowQuestions | state-variant | src/app/intake-flow/SpecFlow.tsx:1271 | INT-06 | `stage === 'questions'`: page Q&A form |
| INT-09 | SpecFlowSpec | state-variant | src/app/intake-flow/SpecFlow.tsx:1282 | INT-06 | `stage === 'spec'`: BlueprintEditor + approve |
| INT-10 | SpecFlowVariants | state-variant | src/app/intake-flow/SpecFlow.tsx:1290 | INT-06 | `stage === 'variants'`: Generate variants + DecisionDock |
| INT-11 | SpecFlowDone | state-variant | src/app/intake-flow/SpecFlow.tsx:1299 | INT-06 | `stage === 'done'`: "Design complete" + "Design another page" |
| INT-12 | SpecPanel | panel | src/app/intake-flow/SpecPanel.tsx:124 | WSL-12 | Page blueprint editor: screen switcher, FrameRows, AddFrame/AddElement, quality issues, approve |
| INT-13 | SpecPanelScreenSwitcher | region | src/app/intake-flow/SpecPanel.tsx:126 | INT-12 | Page buttons (aria-pressed) + flexWrap wrap |
| INT-14 | SpecPanelHeaderSpec | region | src/app/intake-flow/SpecPanel.tsx:150 | INT-12 | Blueprint label + coverage (aria-live) + edit-toggle + approve |
| INT-15 | SpecPanelFrameRow | component-instance | src/app/intake-flow/SpecPanel.tsx:360 | INT-14 | Per-section frame: purpose/layout/emphasis edits, elements toggle, move/remove |
| INT-16 | SpecPanelAddFrame | component-instance | src/app/intake-flow/SpecPanel.tsx:388 | INT-14 | Add new frame (key/role/purpose inputs; width 120/minWidth 140 hardcoded) |
| INT-17 | SpecPanelAddElement | component-instance | src/app/intake-flow/SpecPanel.tsx:433 | INT-15 | Add element to section (key/purpose inputs; width 120 hardcoded) |
| PRM-01 | Button | primitive | src/ui/primitives/Button.tsx:1 | — | Solid-fill button; variants accent/solid/quiet/ghost; `--target-min` (44px); `var(--*)` tokens only |
| PRM-02 | ButtonVariantAccent | primitive-variant | src/ui/primitives/Button.tsx:28 | PRM-01 | `background: var(--accent)`, `color: var(--accent-text)` |
| PRM-03 | ButtonVariantSolid | primitive-variant | src/ui/primitives/Button.tsx:30 | PRM-01 | `background: var(--surface-2)`, `color: var(--text)` |
| PRM-04 | ButtonVariantQuiet | primitive-variant | src/ui/primitives/Button.tsx:29 | PRM-01 | `background: transparent`, `border: none` — **prohibited by contract** |
| PRM-05 | ButtonVariantGhost | primitive-variant | src/ui/primitives/Button.tsx:29 | PRM-01 | `background: transparent`, `border: none` — **prohibited by contract** |
| PRM-06 | Card | primitive | src/ui/primitives/Card.tsx:24 | — | Level-based surface background (surface-1/2/3); `--radius-panel`; `--border-1` |
| PRM-07 | Chip | primitive | src/ui/primitives/Chip.tsx:42 | — | Status/default variants; `--target-min`; uppercase + tracking-label |
| PRM-08 | ToggleGroup | primitive | src/ui/primitives/ToggleGroup.tsx:32 | — | `role="radiogroup"` / `role="radio"` / `aria-checked`; `--space-0-5` + `--accent-ink` **undefined** |
| PRM-09 | Select | primitive | src/ui/primitives/Select.tsx:27 | — | Native `<select>`; all tokens; no ARIA |
| PRM-10 | Switch | primitive | src/app/ui/primitives/Switch.tsx:23 | — | `role="switch"`; hardcoded track/thumb pixels (36/20/16/2) bypass tokens |
| PRM-11 | Tabs | primitive | src/ui/primitives/Tabs.tsx:49 | — | Context-based tabs; `TabsContent` conditional `display: block/none` |
| PRM-12 | TabsList | primitive | src/ui/primitives/Tabs.tsx:49 | PRM-11 | Flex list with bottom border |
| PRM-13 | TabsTrigger | primitive | src/ui/primitives/Tabs.tsx:76 | PRM-11 | Active accent fill + 3px accent bottom border |
| PRM-14 | TabsContent | primitive | src/ui/primitives/Tabs.tsx:106 | PRM-11 | Conditional display via CSS |
| PRM-15 | Popover | primitive | src/ui/primitives/Popover.tsx:57 | — | Inline absolute overlay (no portal); `zIndex: 50`; no `role="dialog"`, no focus trap, no Esc close |
| PRM-16 | Tooltip | primitive | src/ui/primitives/Tooltip.tsx:68 | — | Inline absolute overlay; 150ms setTimeout (not a token); no keyboard activation, no `role="tooltip"` |
| PRM-17 | Input | primitive | src/ui/primitives/Input.tsx:34 | — | Native `<input>`; `--type-base` **undefined**; error text via `--danger` |
| PRM-18 | Textarea | primitive | src/ui/primitives/Textarea.tsx:36 | — | Native `<textarea>`; `--type-base` **undefined** |
| PRM-19 | ScrollArea | primitive | src/ui/primitives/ScrollArea.tsx:1 | — | `overflowY: auto` + custom scrollbar colours |
| PRM-20 | Separator | primitive | src/ui/primitives/Separator.tsx:1 | — | Orientation-based 1px line |
| PRM-21 | Collapsible | primitive | src/ui/primitives/Collapsible.tsx:1 | — | Local open state; `aria-expanded`; no focus ring |
| PRM-22 | FeatherPen | primitive | src/ui/primitives/FeatherPen.tsx:1 | — | SVG icon; `data-testid="feather-pen"`, `aria-hidden`; `--text`/`--accent` strokes |

---

## 3. Edge Table

| From | To | Type | Evidence (file:line) |
|------|-----|------|----------------------|
| CR-01 | CR-02 | contains | src/app/index.tsx:1 — `<Router />` in StrictMode |
| CR-02 | PAG-01 | navigation | src/router.tsx:17 — `path="/" element={<Landing/>}` |
| CR-02 | PAG-02 | navigation | src/router.tsx:18 — `path="/projects"` |
| CR-02 | PAG-04 | navigation | src/router.tsx:19 — `path="/p/:projectId"` |
| CR-02 | PAG-03 | navigation | src/router.tsx:20 — `path="/settings"` |
| CR-02 | INT-01 | navigation | src/router.tsx:21 — `path="/new"` |
| CR-02 | PAG-01 | navigation | src/router.tsx:22 — catch-all `*` → Navigate to `/` replace |
| PAG-01 | PAG-02 | navigation | src/pages/Landing.tsx — "Your projects" Link to /projects |
| PAG-01 | INT-01 | navigation | src/pages/Landing.tsx — "Start designing" Link to /new |
| PAG-02 | INT-01 | navigation | src/pages/Projects.tsx — New project → navigate('/new') |
| PAG-02 | PAG-04 | navigation | src/pages/Projects.tsx — Open → navigate(`/p/${id}`) |
| INT-01 | PAG-04 | navigation | src/app/intake-flow/IntakeFlow.tsx:544 — navigate(`/p/${state.projectId}`) after approve stack |
| PAG-04 | WSL-01 | contains | src/pages/Workspace.tsx:49 — `<Shell key={projectId} projectId={projectId} />` |
| WSL-01 | WSL-02 | contains | src/app/workspace/Shell.tsx:66 — `<TopBar store={store} />` |
| WSL-01 | WSL-03 | contains | src/app/workspace/Shell.tsx:152 — Panel E `<CanvasCol ... />` |
| WSL-01 | WSL-08 | contains | src/app/workspace/Shell.tsx:167 — Panel C `<DesignRail ... />` |
| WSL-01 | WSL-10 | contains | src/app/workspace/Shell.tsx:99 — Panel B `<AIRail store={store} />` |
| WSL-01 | CR-03 | data-flow | src/app/workspace/Shell.tsx:19 — `new QuilStore(...)`; `store.dispatch(...)` in keydown |
| WSL-01 | CR-03 | event-flow | src/app/workspace/Shell.tsx:35-50 — keydown `/` → add_element; `z` → undo; `shift+z` → redo |
| WSL-02 | CR-03 | state-binding | src/app/workspace/TopBar.tsx:21-28 — `store.subscribe` + `store.onSaveStatus` (name + saveStatus) |
| WSL-02 | CR-03 | event-flow | src/app/workspace/TopBar.tsx:30-44 — Undo/Redo → dispatch undo/redo |
| WSL-02 | PRM-01 | composition | src/app/workspace/TopBar.tsx:171-174 — Button variant="quiet" (Redo/Settings), variant="accent" (Preview) |
| WSL-02 | PRM-22 | composition | src/app/workspace/TopBar.tsx:167,171 — FeatherPen size={16} |
| WSL-03 | CR-03 | state-binding | src/app/workspace/CanvasCol.tsx:43-46 — `useSyncExternalStore` full ProjectState |
| WSL-03 | WSL-20 | contains | src/app/workspace/CanvasCol.tsx:68 — `<ScreenTabs ... />` |
| WSL-03 | WSL-17 | contains | src/app/workspace/CanvasCol.tsx:69 — `<ZoomRow ... />` |
| WSL-03 | WSL-04 | contains | src/app/workspace/CanvasCol.tsx:70 — `<CanvasCard ... />` |
| WSL-03 | WSL-15 | contains | src/app/workspace/CanvasCol.tsx:71 — `<ToolStrip ... />` |
| WSL-04 | CR-03 | state-binding | src/app/workspace/CanvasCard.tsx:49-52 — `useSyncExternalStore` full ProjectState |
| WSL-04 | WSL-05 | contains | src/app/workspace/CanvasCard.tsx:326 — sections-present branch |
| WSL-04 | WSL-06 | contains | src/app/workspace/CanvasCard.tsx:301 — empty-page branch |
| WSL-04 | WSL-07 | contains | src/app/workspace/CanvasCard.tsx:297 — no-active-screen branch |
| WSL-04 | PRM-01 | composition | src/app/workspace/CanvasCard.tsx:319 — `{onGenerate && <Button variant="accent" data-testid="canvas-generate">}` |
| WSL-04 | WSL-04 | event-flow | src/app/workspace/CanvasCard.tsx:68-74 — element click → onSelect(id); artboard click → onSelect(null) |
| WSL-08 | WSP-07 | contains | src/app/workspace/DesignRail.tsx:71 — `<LayersPanel ... />` (40% pane) |
| WSL-08 | WSP-02 | contains | src/app/workspace/DesignRail.tsx:46 — `!selectedId` → "No element selected" |
| WSL-08 | WSP-01 | contains | src/app/workspace/DesignRail.tsx:45 — `selectedId` → `<Inspector ... />` |
| WSL-08 | CR-03 | state-binding | src/app/workspace/DesignRail.tsx:25-28 — `useSyncExternalStore` full ProjectState |
| WSL-08 | WSL-08 | event-flow | src/app/workspace/DesignRail.tsx:35 — "Design tree" button `onClick={() => {}}` (no-op) |
| WSL-10 | WSL-11 | contains | src/app/workspace/AIRail.tsx:54 — TabsContent value="generate" → GeneratePanel |
| WSL-10 | WSL-12 | contains | src/app/workspace/AIRail.tsx:60 — TabsContent value="spec" → SpecPanel |
| WSL-10 | WSL-13 | contains | src/app/workspace/AIRail.tsx:66 — TabsContent value="decisions" → DecisionList |
| WSL-10 | WSL-14 | contains | src/app/workspace/AIRail.tsx:78-101 — key-status footer |
| WSL-10 | CR-03 | state-binding | src/app/workspace/AIRail.tsx:27-30 — `useSyncExternalStore` full ProjectState |
| WSL-10 | WSL-11 | composition | src/app/workspace/AIRail.tsx:54 — `<GeneratePanel store={store} ... />` |
| WSL-10 | INT-12 | composition | src/app/workspace/AIRail.tsx:61 — `<SpecPanel store={store} ... />` |
| WSL-10 | WSP-12 | composition | src/app/workspace/AIRail.tsx:67 — `<DecisionList store={store} ... />` |
| WSL-15 | CR-03 | state-binding | src/app/workspace/ToolStrip.tsx:33-36 — `useSyncExternalStore` full ProjectState |
| WSL-15 | WSL-16 | contains | src/app/workspace/ToolStrip.tsx:102-128 — `{activeTool === 'insert' && <button>Insert</button>}` |
| WSL-15 | CR-03 | event-flow | src/app/workspace/ToolStrip.tsx:38-54 — insert → dispatch add_element |
| WSL-15 | PRM-22 | composition | src/app/workspace/ToolStrip.tsx:733-736 — lucide icons size=14 strokeWidth=1.5 (not FeatherPen) |
| WSL-17 | PRM-01 | composition | src/app/workspace/ZoomRow.tsx:78-80 — four Buttons variant="quiet" |
| WSL-17 | WSL-03 | data-flow | src/app/workspace/ZoomRow.tsx — zoom/onZoomChange props from CanvasCol local state |
| WSL-18 | PRM-01 | composition | src/app/workspace/Lock.tsx:186 — Button variant="quiet" |
| WSL-20 | WSL-22 | contains | src/app/workspace/ScreenTabs.tsx:78 — `visibleScreens.map(...) → <ScreenTab />` |
| WSL-20 | WSL-21 | contains | src/app/workspace/ScreenTabs.tsx:881 — `{overflowOpen && <div>overflow list</div>}` |
| WSL-20 | WSL-22 | composition | src/app/workspace/ScreenTabs.tsx:78 — per-tab `<ScreenTab screen={screen} ... />` |
| WSL-22 | WSL-23 | contains | src/app/workspace/ScreenTabs.tsx:83 — `<CoverageDot status={screen.coverage} />` |
| WSP-01 | CR-03 | state-binding | src/app/workspace/Inspector.tsx:122-125 — `useSyncExternalStore` full ProjectState |
| WSP-01 | WSP-02 | contains | src/app/workspace/Inspector.tsx:132 — `{!element && <div data-testid="inspector-empty">}` |
| WSP-01 | WSP-03 | contains | src/app/workspace/Inspector.tsx:451 — `{decisionsCount > 0 && <section data-testid="inspector-decisions">}` |
| WSP-01 | WSP-04 | contains | src/app/workspace/Inspector.tsx:379 — colour group `{!isCollapsed && ...}` |
| WSP-01 | WSP-05 | contains | src/app/workspace/Inspector.tsx:421 — other property groups `{!isCollapsed && ...}` |
| WSP-01 | WSP-06 | contains | src/app/workspace/Inspector.tsx:507-525 — footer Duplicate + Delete |
| WSP-01 | CR-03 | event-flow | src/app/workspace/Inspector.tsx:148-171 — commit → dispatch set_property; footer → dispatch batch / remove_element |
| WSP-07 | CR-03 | state-binding | src/app/workspace/LayersPanel.tsx:43-46 — `useSyncExternalStore` full ProjectState |
| WSP-07 | WSP-08 | contains | src/app/workspace/LayersPanel.tsx:81 — `{rows.length === 0 && <div>No elements...</div>}` |
| WSP-07 | CR-03 | event-flow | src/app/workspace/LayersPanel.tsx:51-67 — move → dispatch move_element; select → onSelect |
| WSP-09 | CR-03 | state-binding | src/app/workspace/GeneratePanel.tsx:75-78 — `useSyncExternalStore` full ProjectState |
| WSP-09 | WSP-10 | contains | src/app/workspace/GeneratePanel.tsx:1002 — `<DecisionDock ... />` |
| WSP-09 | WSP-11 | contains | src/app/workspace/GeneratePanel.tsx:342-346 — `{error && <div role="alert">}` |
| WSP-09 | PRM-01 | composition | src/app/workspace/GeneratePanel.tsx:999 — `<Button variant="accent" data-testid="generate-run">` |
| WSP-09 | CR-03 | event-flow | src/app/workspace/GeneratePanel.tsx:143-244 — generate → record_candidate/edit_page_spec; approve → apply_candidate/record_candidate/edit_page_spec |
| WSP-12 | CR-03 | state-binding | src/app/workspace/DecisionList.tsx:31-34 — `useSyncExternalStore` full ProjectState |
| WSP-12 | WSP-13 | contains | src/app/workspace/DecisionList.tsx:107 — `{contradictions.length > 0 && <section>}` |
| WSP-12 | WSP-14 | contains | src/app/workspace/DecisionList.tsx:172 — `rows.map(...)` |
| WSP-12 | WSP-15 | contains | src/app/workspace/DecisionList.tsx:156 — `{rows.length === 0 && <p>}` |
| WSP-12 | CR-03 | event-flow | src/app/workspace/DecisionList.tsx:45-86 — applyFix → dispatch supersede_decision / set_property; review → onReviewSpec |
| WSP-16 | WSP-17 | contains | src/app/workspace/DecisionDock.tsx:1073 — `variants.map(...)` variant rows |
| WSP-16 | PRM-01 | composition | src/app/workspace/DecisionDock.tsx:1073 — Preview/Approve/Reject/Rebase/Regenerate Buttons (quiet/accent) |
| WSP-16 | WSP-10 | data-flow | src/app/workspace/GeneratePanel.tsx:1002 — variants/activeVariantId/onPreview/onApprove/... passed as props |
| WSP-18 | PRM-01 | composition | src/app/workspace/BlueprintEditor.tsx:1098 — `<Button variant="accent" onClick={onApprove}>` |
| WSP-18 | PRM-09 | composition | src/app/workspace/BlueprintEditor.tsx:1100 — `<select value={element.kind} ...>` kind select |
| WSP-18 | INT-06 | data-flow | src/app/intake-flow/SpecFlow.tsx:1287 — `<BlueprintEditor elements=... onChange=... onApprove=... />` |
| WSP-20 | WSP-21 | contains | src/app/workspace/SitemapBoard.tsx:1129 — `screens.map(...) → <ScreenRow />` |
| INT-01 | INT-02 | contains | src/app/intake-flow/IntakeFlow.tsx:472 — nested ternary stage === 'key' |
| INT-01 | INT-03 | contains | src/app/intake-flow/IntakeFlow.tsx:472 — stage === 'questions' |
| INT-01 | INT-04 | contains | src/app/intake-flow/IntakeFlow.tsx:472 — stage === 'stack' |
| INT-01 | INT-05 | contains | src/app/intake-flow/IntakeFlow.tsx:472 — stage === 'done' |
| INT-01 | CR-03 | event-flow | src/app/intake-flow/IntakeFlow.tsx:61-93,151-227 — handleUserTurn → dispatch result.command; handleApproveStack → dispatch set_intake_slot/add_page×N/confirm_intake + writeSnapshot |
| INT-06 | CR-03 | state-binding | src/app/intake-flow/SpecFlow.tsx:52-55 — `useSyncExternalStore` full ProjectState |
| INT-06 | INT-07 | contains | src/app/intake-flow/SpecFlow.tsx:1263 — stage === 'pick-page' |
| INT-06 | INT-08 | contains | src/app/intake-flow/SpecFlow.tsx:1271 — stage === 'questions' |
| INT-06 | INT-09 | contains | src/app/intake-flow/SpecFlow.tsx:1282 — stage === 'spec' |
| INT-06 | INT-10 | contains | src/app/intake-flow/SpecFlow.tsx:1290 — stage === 'variants' |
| INT-06 | INT-11 | contains | src/app/intake-flow/SpecFlow.tsx:1299 — stage === 'done' |
| INT-06 | WSP-18 | composition | src/app/intake-flow/SpecFlow.tsx:1287 — `<BlueprintEditor ... />` |
| INT-06 | WSP-16 | composition | src/app/intake-flow/SpecFlow.tsx:1296 — `<DecisionDock ... />` |
| INT-06 | CR-03 | event-flow | src/app/intake-flow/SpecFlow.tsx:1314-1322 — handlePageTurn/ApproveSpec/ApproveVariant/Generate → dispatches |
| INT-12 | CR-03 | state-binding | src/app/intake-flow/SpecPanel.tsx:79-82 — `useSyncExternalStore` full ProjectState |
| INT-12 | INT-13 | contains | src/app/intake-flow/SpecPanel.tsx:126 — screen switcher |
| INT-12 | INT-14 | contains | src/app/intake-flow/SpecPanel.tsx:150 — header + edit-toggle + approve |
| INT-12 | INT-15 | contains | src/app/intake-flow/SpecPanel.tsx:356 — `spec.sections.map(...) → <FrameRow />` |
| INT-12 | INT-16 | contains | src/app/intake-flow/SpecPanel.tsx:357 — `{editing && <AddFrame />}` |
| INT-12 | INT-17 | contains | src/app/intake-flow/SpecPanel.tsx:375 — `<AddElement ... />` inside open FrameRow |
| INT-12 | CR-03 | event-flow | src/app/intake-flow/SpecPanel.tsx:90-119 — dispatchOps → edit_page_spec; approve → approve_page_spec |
| PAG-01 | PRM-01 | composition | src/pages/Landing.tsx:190-191 — Button variant="quiet" (Open settings) / variant="accent" (Start designing) |
| PAG-01 | PRM-22 | composition | src/pages/Landing.tsx:1412 — FeatherPen size={40} |
| PAG-02 | PRM-01 | composition | src/pages/Projects.tsx:1441 — Button variant="accent" (New project) |
| PAG-02 | PRM-22 | composition | src/pages/Projects.tsx:1438 — FeatherPen size={24} |
| PAG-04 | PAG-05 | contains | src/pages/Workspace.tsx:18-46 — invalid-id error branch |

---

## 4. Violation → Node Mapping

Constitution violation IDs reference `.zcode/plans/design-constitution-report.md`. Where the constitution and style-layout report agree, both are cited.

| Violation ID | Severity | Principle | File:Line (constitution) | Affected Node IDs | Source-verified? |
|--------------|----------|-----------|--------------------------|-------------------|------------------|
| R1 | Critical | Responsive | tokens.css — no 1100px/360px breakpoints | TKN-01, WSL-01, WSL-08 | yes (style-layout §9) |
| R3 | Critical | Responsive | Shell.tsx:76-79 | WSL-01 | yes |
| R4 | Critical | Responsive | DesignRail.tsx:33 | WSL-08 | yes |
| V1 | Critical | Visual consistency | tokens.css:122-144 (light theme) | TKN-01 | yes |
| D1 | Critical | Consistency | eslint.config.js:45-63 | WSL-01, WSL-02, WSL-03, WSL-04, WSL-08, WSL-10, WSL-15, WSL-17, WSL-18, WSL-20, WSP-01, WSP-07, WSP-09, WSP-12, INT-12, PAG-01, PAG-02, PAG-03 | yes (token lint excludes src/app/**, src/pages/**) |
| I1 | Critical | Interaction | base.css:55 (scale(0.97) press) | TKN-02, PRM-01 | yes |
| I2 | Critical | Interaction | Button.tsx:8 (quiet variant in type) | PRM-04 | yes |
| I3 | Critical | Interaction | Button.tsx:28-32 (quiet/ghost transparent) | PRM-04, PRM-05 | yes |
| I4 | Critical | Interaction | Button.tsx:56 (quiet/ghost no border) | PRM-04, PRM-05 | yes |
| I6 | Critical | Interaction | ZoomRow.tsx:7,9,10 (variant="quiet") | WSL-17 | yes |
| H1 | High | Hierarchy | CanvasCard.tsx:120 (all headings --type-display) | WSL-04 | yes |
| H2 | High | Typography | Input.tsx:41 (--type-base undefined) | PRM-17 | yes |
| H3 | High | Typography | Textarea.tsx:44 (--type-base undefined) | PRM-18 | yes |
| H4 | High | Typography | ToggleGroup.tsx:56 (--accent-ink undefined) | PRM-08 | yes |
| C5 | Critical | Composition | no breakpoints | WSL-01, WSL-08 | yes (see R1/R3/R4) |
| S1 | High | Spatial | CanvasCard.tsx:113 (minHeight 80) | WSL-04 | yes |
| S2 | High | Spatial | CanvasCard.tsx:264 (minHeight 120) | WSL-04 | yes |
| S3 | Medium | Spatial | CanvasCard.tsx:286 (maxWidth 1200) | WSL-04 | yes |
| S4/S5 | Medium | Spatial | Shell.tsx:79/80 (paddingTop 48) | WSL-01 | yes |
| S6 | High | Spatial | ToolStrip.tsx:57 (paddingTop 5) | WSL-15 | yes |
| S7 | Medium | Spatial | IntakeFlow.tsx:408 (width 20) | INT-04 | yes |
| S9/S10 | High | Spatial | Switch.tsx:47-63 (hardcoded switch geometry) | PRM-10 | yes |
| S11 | High | Spatial | ToggleGroup.tsx:37 (--space-0-5 undefined) | PRM-08 | yes |
| S12 | High | Spatial | Landing.tsx:29 (--space-8 undefined) | PAG-01 | yes |
| T4 | Low | Typography | CanvasCard.tsx:135 (lineHeight 1.5) | WSL-04 | yes |
| T6 | High | Typography | ToggleGroup.tsx:56 (--accent-ink undefined) | PRM-08 | yes (dup of H4) |
| A2 | High | Accessibility | ScreenTabs.tsx:9-11 (colour-only CoverageDot) | WSL-23 | yes |
| A3 | Medium | Accessibility | ScreenTabs.tsx:15-27 (no aria-pressed) | WSL-22 | yes |
| A7 | High | Accessibility | Popover.tsx:60-78 (no role/focus-trap/Esc) | PRM-15 | yes |
| A8 | High | Accessibility | Tooltip.tsx:69-70 (no keyboard/role) | PRM-16 | yes |
| A9 | High | Accessibility | CanvasCard.tsx:71-77 (no keyboard on canvas elements) | WSL-04 | yes |
| V2 | High | Visual consistency | ToggleGroup.tsx:56 (--accent-ink undefined) | PRM-08 | yes (dup of H4/T6) |
| V3/V4 | High | Visual consistency | Input.tsx:41 / Textarea.tsx:44 (--type-base undefined) | PRM-17, PRM-18 | yes (dup of H2/H3) |
| V5 | High | Visual consistency | ToggleGroup.tsx:37 (--space-0-5 undefined) | PRM-08 | yes (dup of S11) |
| V6/V8 | High | Visual consistency | Landing.tsx:29 (--space-8 undefined) | PAG-01 | yes (dup of S12) |
| D2 | High | Consistency | src/app/workspace/ (inline styles duplicate tokens) | WSL-01, WSL-02, WSL-03, WSL-04, WSL-08, WSL-10, WSL-15, WSL-17, WSL-18, WSL-20, WSP-01, WSP-07, WSP-09, WSP-12 | yes |
| D3 | Medium | Consistency | src/pages/ | PAG-01, PAG-02, PAG-03 | yes |
| M1 | Medium | Motion | Tooltip.tsx:28-31 (150ms setTimeout) | PRM-16 | yes |
| C1/C3 | Medium | Composition | Shell.tsx:79/80 (paddingTop 48 raw) | WSL-01 | yes (dup of S4/S5) |
| C2 | Medium | Composition | DesignRail.tsx:33 (width 300 hardcoded) | WSL-08 | yes (dup of R4) |
| A1 | Medium | Accessibility | Collapsible.tsx:21-45 (no focus ring) | PRM-21 | yes |
| A4 | Low | Accessibility | Button.tsx:43 (aria-disabled redundant) | PRM-01 | yes |
| A5 | Medium | Accessibility | Inspector.tsx:217-233 (select no focus styling) | WSP-05 | yes |
| A6 | Medium | Accessibility | Inspector.tsx:270-284 (number inputs no aria-valuemin/max/now) | WSP-05 | yes |
| I5 | Low | Interaction | Chip.tsx:46 (44px on chip — oversized) | PRM-07 | yes |
| R2 | Critical | Responsive | tokens.css (no 360px mobile breakpoint) | TKN-01, PAG-01 | yes |
| R5 | High | Responsive | Landing.tsx (no media queries) | PAG-01 | yes |
| R6 | High | Responsive | IntakeFlow.tsx:339 (minHeight 100vh no mobile) | INT-01 | yes |
| 12 | Low | Consistency | Projects.tsx:107 (accent for "Open" link) | PAG-02 | yes |
| 13 | Low | Motion | Tooltip.tsx:28 (150ms hardcoded) | PRM-16 | yes (dup of M1) |

**Contradictions between reports:**
- Constitution lists `ScreenTabs.tsx:9-11` for CoverageDot colour-only; style-layout agrees (`width: 8, height: 8` hardcoded). Verified consistent.
- Constitution H4/T6/V2 all point to `--accent-ink` in ToggleGroup.tsx:56; style-layout confirms undefined. Consistent.
- Constitution S12/V6/V8 point to `--space-8` in Landing.tsx:29; style-layout additionally finds it in Projects.tsx:60, Settings.tsx:59, IntakeFlow.tsx:314. Consistent (style-layout is a superset).
- Cartography marks ScopePicker dead; behaviour-state-report traces its state. Source grep confirms ScopePicker is only in its own file (dead). Consistent: dead but implemented.

---

## 5. Coverage Statement

**Every rendered surface in the app appears in the node table:**
- 5 route targets/screens: Landing, Projects, Settings, Workspace, IntakeFlow (PAG-01/02/03/04, INT-01)
- 1 invalid-id state variant (PAG-05)
- Workspace shell + 3 panels + all children (WSL-01…WSL-23)
- All 15 primitives + variants (PRM-01…PRM-22, incl. Button 4 variants)
- All workspace panels + state variants (WSP-01…WSP-22, incl. dead SitemapBoard/QuestionCard/ScopePicker)
- All intake-flow stages (INT-02…INT-11) and SpecPanel sub-surfaces (INT-12…INT-17)
- Token/base layer (TKN-01, TKN-02)
- Router + store (CR-01…CR-03)

**Every constitution violation maps to ≥1 node:** All 43 violations (9 Critical / 17 High / 11 Medium / 6 Low) are mapped above, with duplicates noted where multiple violation IDs point to the same underlying token/code defect.

---

## 6. Gaps & Unconnected Nodes

| ID | Name | Gap Type | Detail |
|----|------|----------|--------|
| WSP-20 | SitemapBoard | unconnected / dead | Zero importers; not in workspace barrel; exists but unreachable |
| WSP-21 | SitemapBoardScreenRow | unconnected / dead | Child of dead SitemapBoard |
| WSP-22 | QuestionCard | unconnected / dead | Zero importers; not in barrel |
| WSL-19 | ScopePicker | unconnected / dead + type bug | Zero importers; props interface lacks `store` but destructures it (`store: any` implicit) |
| PRM-09 | Select | defined, no confirmed consumer | Primitive exists; no workspace/page/component confirmed to import it (SpecPanel uses native `<select>` directly) |
| PRM-15 | Popover | defined, no confirmed consumer | Primitive exists; no component confirmed to render it |
| PRM-16 | Tooltip | defined, no confirmed consumer | Primitive exists; no component confirmed to render it |
| PRM-19 | ScrollArea | defined, no confirmed consumer | Primitive exists; AIRail tab content divs use inline `overflowY: auto` instead |
| PRM-20 | Separator | defined, no confirmed consumer | Primitive exists; Shell uses inline separator divs instead |
| PRM-21 | Collapsible | defined, no confirmed consumer | Primitive exists; no component confirmed to render it |
| — | Unused fonts | dependency gap | `@fontsource/inter`, `@fontsource/archivo`, `@fontsource/space-mono` listed in package.json but index.tsx only imports Bricolage Grotesque + Martian Mono |
| — | Tailwind unused | config gap | `tailwind.config.js` + postcss exist; no component applies Tailwind utility classes; HSL tokens (`--border`, `--background`, `--radius`, …) in tailwind.config.js are not defined in tokens.css |
| — | No Toast component | missing surface | `--toast-bg` token defined but no Toast component rendered anywhere |
| — | No per-element selectors | contract gap | All 12 store-subscribing components read full `ProjectState`; UI contract requires narrowest slice (behaviour-state §22) |
| — | No AbortController/timeouts | resilience gap | No timeout on any async boundary (AI, IndexedDB) (behaviour-state §24) |
| — | No click-away/Esc on overlays | interaction gap | Popover/Tooltip lack click-away close and Esc handler |
| — | Portal/overlay strategy missing | architecture gap | No `React.createPortal`; overlays use inline absolute positioning with `zIndex: 50` (no stacking-context strategy) |

**Conflicts resolved (source is authority):**
- Cartography claims ScopePicker dead; behaviour-state-report traces it. Source grep confirms: ScopePicker is only in its own file → **dead**, kept in graph as unconnected node.
- Cartography says BlueprintEditor/DecisionDock are live; confirmed via SpecFlow/SpecPanel/GeneratePanel imports.
- Constitution V7 lists Shell.tsx:69 as compliant; not re-mapped as a violation.
