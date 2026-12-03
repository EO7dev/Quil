# Quil Behaviour & State Trace Report

Generated from source read at `.`.
Covers: `src/app/workspace/`, `src/app/intake-flow/`, `src/app/store.ts`, `src/router.tsx`, `src/pages/Workspace.tsx`, `src/app/workspace/CanvasCard.tsx`, `src/core/commands.ts`, `src/core/apply.ts`.

Every finding cites file:line where the behaviour is implemented.

---

## 0. OVERVIEW — COMMAND BUS MODEL

All document mutations flow through one command bus. `QuilStore.dispatch(command)` (src/app/store.ts:65) runs `applyCommand(state, command)` (src/core/apply.ts:1226), which Zod-validates the command against `designCommandSchema` (src/core/commands.ts:410), checks baseRev for staleness (src/core/apply.ts:1261), applies the leaf reducer via Immer `produceWithPatches` (src/core/apply.ts:1274), runs invariant validation `validateProject` (src/core/apply.ts:1279), then mutates `this.state`, calls listeners (src/app/store.ts:81), and schedules a 300ms debounced persistence flush (src/app/store.ts:89-95).

Command categories (src/core/commands.ts:375-436):
- **Design commands**: set_property, add_element, add_section, remove_element, move_element, apply_candidate, record_candidate, supersede_decision, undo, redo, batch, set_brief
- **Intake commands**: set_intake_answer, apply_intake_update, set_intake_slot, edit_intake_fact, confirm_intake
- **Page/spec commands**: add_page, remove_page, rename_page, set_starting_page, set_page_spec, edit_page_spec, approve_page_spec, instantiate_spec_skeleton

Error codes (src/core/commands.ts:36-60): INVALID_COMMAND, STALE_BASE, STALE_SPEC, TARGET_MISSING, PARENT_MISSING, PARENT_LEAF, PROPERTY_UNKNOWN, PROPERTY_INVALID, CYCLE, CROSS_PAGE_MOVE, DUPLICATE_ID, BOUNDS_EXCEEDED, EMPTY_HISTORY, EMPTY_REDO, BATCH_FAILED, INVARIANT_VIOLATION, DECISION_ZERO_MATCH, DECISION_CONFLICT, DECISION_TARGET_UNKNOWN, DECISION_DUPLICATE, CANDIDATE_INVALID, SPEC_OP_FAILED, CONFLICT_NEEDS_CONFIRMATION.

---

## 1. STORE — src/app/store.ts

### 1.1 State dependencies
- `this.state: ProjectState` (src/app/store.ts:6) — the single in-memory document.
- `projectRepository` (src/app/store.ts:3) — IndexedDB persistence layer (init, ensureLeader, load, writeSnapshot, appendOps, getSaveStatus, subscribe).
- `pendingOps` (src/app/store.ts:8) — commands awaiting flush.
- `flushTimer` (src/app/store.ts:9) — 300ms debounce handle.

### 1.2 Event handlers / dispatch
**`dispatch(command)`** (src/app/store.ts:65):
1. `applyCommand(this.state, command)` — validates and applies. On failure returns `{ok:false, error}` immediately with state untouched.
2. On success: pushes `{commandId, baseRev, command, timestamp}` to `pendingOps` (src/app/store.ts:72-77).
3. `scheduleFlush()` — sets a 300ms `setTimeout` (src/app/store.ts:89-95). If timer already active, returns early (coalesces multiple commands into one flush).
4. `this.state = result.state` (src/app/store.ts:80).
5. Calls all `listeners` (src/app/store.ts:81).
6. Returns `ApplyResult`.

**`init()`** (src/app/store.ts:17):
1. `projectRepository.init()` — opens IndexedDB.
2. `projectRepository.ensureLeader(projectId)` — multi-tab write lock (Web Locks).
3. `projectRepository.load(projectId)` — if saved state exists, restore it and notify listeners; else `writeSnapshot` to persist the fresh state.
4. Sets `initialized = true`, `initialSnapshotWritten = true`.

**`flush()`** (src/app/store.ts:97):
1. Drains `pendingOps`.
2. `projectRepository.appendOps(projectId, pending, ...)` — appends commands to the write-ahead log.
3. On catch: re-queues pending ops at the head (src/app/store.ts:111) and logs error. No silent swallow.

### 1.3 Store subscriptions (consumers)
Components subscribe via `useSyncExternalStore((cb) => store.subscribe(cb), () => store.getSnapshot())`:
- CanvasCol, CanvasCard, DesignRail, AIRail, ToolStrip, Inspector, LayersPanel, GeneratePanel, DecisionList, SpecFlow, SpecPanel (each component file).
- TopBar uses hybrid: `useState` init + `store.subscribe` + `store.onSaveStatus` (src/app/workspace/TopBar.tsx:21-28).

### 1.4 Async transitions
- `init()` awaits repository calls (src/app/store.ts:17-31).
- `flush()` awaits `appendOps` with try/catch and re-queue (src/app/store.ts:97-113).
- No AbortController or timeouts on persistence calls. **Observed gap: no timeout on `projectRepository.init()`/`ensureLeader`/`load`/`writeSnapshot`/`appendOps`.**

### 1.5 Optimistic vs deferred
- State mutation is synchronous and immediate on `dispatch` (src/app/store.ts:80-81) — listeners fire before persistence.
- Persistence is deferred: 300ms debounced flush (src/app/store.ts:89-95). Write-behind, never on the interaction path.

---

## 2. ROUTER — src/router.tsx & src/pages/Workspace.tsx

### 2.1 Route validation / invalid-id guard (src/pages/Workspace.tsx:14-50)
- `useParams()` reads `:projectId` from URL.
- `projectIdSchema.safeParse(params.projectId ?? '')` — Zod parse, don't validate (src/pages/Workspace.tsx:16).
- **Invalid id**: returns an inline error screen with `role="alert"`, `data-testid="workspace-invalid-id"` (src/pages/Workspace.tsx:18-46). No navigation, no store created.
- **Valid id**: renders `<Shell key={projectId} projectId={projectId} />` (src/pages/Workspace.tsx:49). The `key` forces a fresh Shell/store per project id.

### 2.2 Router (src/router.tsx:17-30)
- `<BrowserRouter><Routes>` with 5 static routes + catch-all `*` → Navigate to `/` replace.
- Routes: `/` Landing, `/projects` Projects, `/p/:projectId` Workspace, `/settings` Settings, `/new` IntakeFlow.
- No route guards, no lazy loading, no route transition animations.

---

## 3. SHELL — src/app/workspace/Shell.tsx

### 3.1 State dependencies
- `[store] = useState(() => new QuilStore(createProjectState(projectId, 'Untitled Project')))` (src/app/workspace/Shell.tsx:19) — store created once per mount, never re-created unless projectId changes (keyed by Workspace).
- `[activePageId, setActivePageId] = useState(null)` (src/app/workspace/Shell.tsx:20).
- `[selectedId, setSelectedId] = useState(null)` (src/app/workspace/Shell.tsx:21).
- `store.getState()` read inline in keydown handler (src/app/workspace/Shell.tsx:29).

### 3.2 Event handlers — keyboard shortcuts (src/app/workspace/Shell.tsx:25-55)
- `window.addEventListener('keydown', onKey)` mounted in `useEffect` (src/app/workspace/Shell.tsx:53), cleanup removes listener (src/app/workspace/Shell.tsx:54).
- Ignores input/textarea targets (src/app/workspace/Shell.tsx:28).
- `v`/`V` → `setSelectedId(null)` (deselect) (src/app/workspace/Shell.tsx:31-32).
- `h`/`H` → `setSelectedId(null)` (deselect / hand) (src/app/workspace/Shell.tsx:33-34).
- `/` (if pageId exists) → `store.dispatch({type:'add_element', ..., kind:'text', props:{text:'Text element'}})` — inserts text element into first section of first page (src/app/workspace/Shell.tsx:35-46).
- `z` → `store.dispatch({type:'undo', commandId})` (src/app/workspace/Shell.tsx:47-48).
- `shift+z` → `store.dispatch({type:'redo', commandId})` (src/app/workspace/Shell.tsx:49-50).

### 3.3 Init (src/app/workspace/Shell.tsx:57-59)
- `useEffect(() => { void store.init() }, [store])` — calls `store.init()` on mount. Async, not awaited.

### 3.4 Conditional rendering
- None directly. Children (`TopBar`, `CanvasCol`, `DesignRail`, `AIRail`) handle their own conditionals.

### 3.5 Interaction flow — selection coordination
- `selectedId` and `activePageId` are React state in Shell, lifted from CanvasCol/DesignRail via `onSelect`/`onScreenChange` callbacks. Clicking an element on canvas calls `onSelect(element.id)` → Shell `setSelectedId` → DesignRail shows Inspector for that element → Inspector reads `state.nodes.get(elementId)`.

---

## 4. CANVASCOL — src/app/workspace/CanvasCol.tsx

### 4.1 State dependencies
- `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())` (src/app/workspace/CanvasCol.tsx:43-46) — subscribes to the entire project state.
- `activePageId` prop (from Shell), `selectedId` prop (from Shell), `onScreenChange`, `onSelect` callbacks.

### 4.2 Derived data
- `screens = [...state.pages.values()].map(page => ({id, name, coverage: coverageOf(state, page.id)}))` (src/app/workspace/CanvasCol.tsx:55-59) — computed on every render from store state.
- `coverageOf(state, pageId)` (src/app/workspace/CanvasCol.tsx:20-28): `empty` if no sections; `full` if elementCount >= sectionIds.length * 3; else `half`.

### 4.3 Local state
- `[zoom, setZoom] = useState(100)` (src/app/workspace/CanvasCol.tsx:61) — local only, not in store.

### 4.4 Event handlers
- None direct. `onZoomChange` passed to ZoomRow; `onScreenChange` passed to ScreenTabs.

### 4.5 Conditional rendering / visibility
- `useEffect` keeps activePageId valid: if current not in `state.pages`, set to first page key (src/app/workspace/CanvasCol.tsx:49-53).

### 4.6 Store subscription
- Subscribes to full `ProjectState` via `useSyncExternalStore` (src/app/workspace/CanvasCol.tsx:43-46). Re-renders on any store change.

---

## 5. CANVASCARD — src/app/workspace/CanvasCard.tsx

### 5.1 State dependencies
- `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())` (src/app/workspace/CanvasCard.tsx:49-52).
- `pageId` prop → `state.pages.get(pageId)` (src/app/workspace/CanvasCard.tsx:58).
- `selectedId` prop → comparison `element.id === selectedId` (src/app/workspace/CanvasCard.tsx:68).
- `zoom` prop → `transform: scale(${zoom / 100})` (src/app/workspace/CanvasCard.tsx:329).
- `memo: ResolverMemo = useMemo(createResolverMemo, [])` (src/app/workspace/CanvasCard.tsx:53) — element cache cleared on state change (src/app/workspace/CanvasCard.tsx:54-56).

### 5.2 renderElement — recursive renderer (src/app/workspace/CanvasCard.tsx:66-278)
Switch on `element.kind`:
- **section**: `<section>` with layoutStyle, gap, padding, bgColor, borderRadius, minHeight 80. Renders `element.childIds.map(renderElement)`. Empty section shows dashed placeholder (src/app/workspace/CanvasCard.tsx:81-115).
- **heading**: dynamic tag `h${level}` (level clamped 1-6, default 2). Renders `props.text` (src/app/workspace/CanvasCard.tsx:116-123).
- **text**: `<p>` with color, fontSize, lineHeight, textAlign (src/app/workspace/CanvasCard.tsx:125-141).
- **button**: `<div>` inline-flex, minHeight var(--target-min), padding, bgColor, textColor, borderRadius, fontSize, fontWeight, width fit-content. Renders `props.label ?? 'Button'` (src/app/workspace/CanvasCard.tsx:142-164).
- **card**: `<div>` flex column, gap, padding, bgColor, borderRadius, border. Renders children (src/app/workspace/CanvasCard.tsx:165-187).
- **navigation**: `<nav>` flex row gap, padding, bgColor, borderRadius. Renders `props.items.map` as spans (src/app/workspace/CanvasCard.tsx:188-211).
- **form**: `<div>` flex column gap padding bgColor borderRadius border. Renders fields as label+placeholder divs, then submit label div (src/app/workspace/CanvasCard.tsx:212-253).
- **image**: `<div>` minHeight 120, bgColor surface-2, border, borderRadius. Renders `props.alt ?? 'Image'` (src/app/workspace/CanvasCard.tsx:254-274).
- **default**: returns null (src/app/workspace/CanvasCard.tsx:275-277).

### 5.3 clickProps — selection (src/app/workspace/CanvasCard.tsx:71-77)
```js
{
  onClick: (e) => { e.stopPropagation(); onSelect(element.id) },
  style: { outline: selected ? 'var(--focus-width) solid var(--accent)' : 'none', cursor: 'pointer' }
}
```
- `e.stopPropagation()` prevents artboard deselect (src/app/workspace/CanvasCard.tsx:73).
- Selected elements get `var(--focus-width) solid var(--accent)` outline (src/app/workspace/CanvasCard.tsx:69).

### 5.4 Event handlers
- Artboard `onClick={() => onSelect(null)}` — deselect all (src/app/workspace/CanvasCard.tsx:295).
- Per-element `onClick` via clickProps → `onSelect(element.id)` (src/app/workspace/CanvasCard.tsx:72-74).
- Empty page Generate button: `onClick={onGenerate}` (src/app/workspace/CanvasCard.tsx:320).

### 5.5 Conditional visibility (ternary chain)
- `page === undefined` → "No active screen" (src/app/workspace/CanvasCard.tsx:297-300).
- `sections.length === 0` → empty page skeleton with optional Generate button (src/app/workspace/CanvasCard.tsx:301-325).
- sections present → scaled artboard rendering sections (src/app/workspace/CanvasCard.tsx:326-343).
- `{onGenerate && <Button>}` — generate affordance only when prop supplied (src/app/workspace/CanvasCard.tsx:319).
- `{element.childIds.length === 0 && <div>Empty section</div>}` (src/app/workspace/CanvasCard.tsx:100-113).

### 5.6 Optimistic vs deferred
- No drag/resize/scrub handlers observed in CanvasCard. Selection is immediate (synchronous `onSelect` → store state change via parent). No ephemeral interaction state.

---

## 6. TOOLSTRIP — src/app/workspace/ToolStrip.tsx

### 6.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workspace/ToolStrip.tsx:33-36).
- `[activeTool, setActiveTool] = useState('select')` (src/app/workspace/ToolStrip.tsx:32).

### 6.2 Event handlers
- Tool buttons: `onClick={() => setActiveTool(tool.id)}` (src/app/workspace/ToolStrip.tsx:75).
- Insert button (shown only when `activeTool === 'insert'`): `onClick={() => void insertElement('text')}` (src/app/workspace/ToolStrip.tsx:106).

### 6.3 insertElement flow (src/app/workspace/ToolStrip.tsx:38-54)
1. Validates `kind` against `insertableKinds` allowlist.
2. `insertParent(state, null, pageId)` — finds insertion parent.
3. `defaultPropsFor(elKind, state)` — default props.
4. `store.dispatch({type:'add_element', commandId, baseRev: state.rev, elementId: newId('el'), parentId, kind, props})` — single command through bus.

### 6.4 Conditional visibility
- `{activeTool === 'insert' && <button>Insert</button>}` (src/app/workspace/ToolStrip.tsx:102-128).

---

## 7. TOPBAR — src/app/workspace/TopBar.tsx

### 7.1 State dependencies
- `[projectName, setProjectName] = useState(store.getState().name || 'Untitled Project')` (src/app/workspace/TopBar.tsx:18).
- `[saveStatus, setSaveStatus] = useState(store.getSaveStatus())` (src/app/workspace/TopBar.tsx:19).
- `useParams()` reads `projectId` (src/app/workspace/TopBar.tsx:17).
- `useEffect` subscribes `store.subscribe(() => setProjectName(...))` and `store.onSaveStatus(setSaveStatus)` (src/app/workspace/TopBar.tsx:21-28).

### 7.2 Event handlers
- `handleUndo` → `store.dispatch({type:'undo', commandId: newCommandId('undo')})` (src/app/workspace/TopBar.tsx:30-37).
- `handleRedo` → `store.dispatch({type:'redo', commandId: newCommandId('redo')})` (src/app/workspace/TopBar.tsx:39-44).
- Note: undo/redo schemas have **no baseRev field** (comment at src/app/workspace/TopBar.tsx:31-32). Branded commandId prevents Date.now() collision on repeat clicks.

### 7.3 Conditional rendering
- `statusText`/`statusIcon` chosen by object lookup on `saveStatus` (src/app/workspace/TopBar.tsx:46-58). No JSX conditionals.

---

## 8. DESIGNRAIL — src/app/workspace/DesignRail.tsx

### 8.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workspace/DesignRail.tsx:25-28).
- `pageId` prop → `state.pages.get(pageId)?.name` (src/app/workspace/DesignRail.tsx:30).
- `selectedId` prop → gates Inspector vs empty state (src/app/workspace/DesignRail.tsx:45).

### 8.2 Conditional visibility
- `{pageName && <span>...}` — page name shown only when non-empty (src/app/workspace/DesignRail.tsx:38).
- `{selectedId ? <Inspector ... /> : <div>No element selected</div>}` (src/app/workspace/DesignRail.tsx:45-51).

### 8.3 Event handlers
- None direct. "Design tree" button has `onClick={() => {}}` — no-op (src/app/workspace/DesignRail.tsx:35).

---

## 9. AIRail — src/app/workspace/AIRail.tsx

### 9.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workspace/AIRail.tsx:27-30).
- `[tab, setTab] = useState('spec')` (src/app/workspace/AIRail.tsx:32).
- `[pageId, setPageId] = useState(null)` (src/app/workflow/AIRail.tsx:33).
- `[targetId, setTargetId] = useState(null)` (src/app/workflow/AIRail.tsx:34).

### 9.2 Tab switching (src/app/workspace/AIRail.tsx:47-75)
- `<Tabs value={tab} onValueChange={(v) => setTab(v as RailTab)}>` — three tabs: generate, spec, decisions.
- `TabsContent value="generate"` → `<GeneratePanel store={store} pageId={pageId} targetId={targetId} onTargetChange={setTargetId} />` (src/app/workspace/AIRail.tsx:54-58).
- `TabsContent value="spec"` → `<SpecPanel store={store} pageId={pageId} onPageChange={setPageId} onApproved={() => setTab('generate')} />` (src/app/workspace/AIRail.tsx:60-64).
- `TabsContent value="decisions"` → `<DecisionList store={store} onSelectElement={(id) => setTargetId(id)} onReviewSpec={() => setTab('spec')} />` (src/app/workspace/AIRail.tsx:66-73).

### 9.3 Page validity effect (src/app/workspace/AIRail.tsx:37-41)
- `useEffect`: if pageId not in `state.pages`, default to first page key.

### 9.4 Key status footer (src/app/workspace/AIRail.tsx:77-101)
- `getStoredByokKey() !== null` → dot color `var(--ok)` / text "AI key set", else `var(--line)` / "No key — offline suggestions".

---

## 10. GENERATEPANEL — src/app/workspace/GeneratePanel.tsx

### 10.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workspace/GeneratePanel.tsx:75-78).
- Local state: `instruction` (src/app/workspace/GeneratePanel.tsx:80), `candidates` (81), `activeId` (82), `scope` default 'instance' (83), `error` (84), `busy` (85).
- `page = state.pages.get(pageId)` (src/app/workspace/GeneratePanel.tsx:87).
- `targets` memo — sections and buttons on the page, newest first (src/app/workspace/GeneratePanel.tsx:91-103).
- `target = state.nodes.get(targetId)` (src/app/workspace/GeneratePanel.tsx:105).
- `targetDef = targetDefFor(target.kind)` — 'hero' for section, 'button' for button, null otherwise (src/app/workspace/GeneratePanel.tsx:106).
- `stale` count — candidates whose target node is missing or whose `baseRev !== node.rev` (src/app/workspace/GeneratePanel.tsx:107-110).

### 10.2 generate() async flow (src/app/workspace/GeneratePanel.tsx:143-193)
1. `setError(null)`, `setBusy(true)`.
2. `sectionKeyForTarget` → `setFrameStatus(sectionKey, 'generating')` via `edit_page_spec` (src/app/workspace/GeneratePanel.tsx:148-149).
3. `buildVariantContext(store.getState(), target.id, targetDef, history)` — history = last 5 non-approved trail entries for this target (src/app/workspace/GeneratePanel.tsx:153-158).
4. `resolveVariantProvider().proposeVariants({context, instruction})` — async LLM/mock call (src/app/workspace/GeneratePanel.tsx:164-167).
5. Map candidates with `id: \`cand-${target.id}-${state.rev}-${index}\``, `baseRev: target.rev` (element rev, not doc rev) (src/app/workspace/GeneratePanel.tsx:169-180).
6. `recordOutcome(candidate, 'proposed')` for each → `store.dispatch({type:'record_candidate', ...})` (src/app/workspace/GeneratePanel.tsx:184).
7. `setCandidates(mapped)`, `setActiveId(mapped[0]?.id)`.
8. `setFrameStatus(sectionKey, 'needs-approval')` (src/app/workspace/GeneratePanel.tsx:187).
9. try/catch/finally: `setBusy(false)` (src/app/workspace/GeneratePanel.tsx:188-192).

### 10.3 approve(candidateId) async flow (src/app/workspace/GeneratePanel.tsx:195-244)
1. `scopeFor()` — returns `{kind:'global', targetType}` / `{kind:'page', pageId, targetType}` / `{kind:'instance', elementId}` based on `scope` state (src/app/workspace/GeneratePanel.tsx:201-205).
2. `store.dispatch({type:'apply_candidate', commandId, candidateId, componentDefId, baseRev: store.getState().rev, targetId, patches, scope})` (src/app/workspace/GeneratePanel.tsx:207-216).
3. On failure: `setError(applied.error.message)`, return (src/app/workspace/GeneratePanel.tsx:217-220).
4. `recordOutcome(candidate, 'approved')` → `record_candidate` dispatch (src/app/workspace/GeneratePanel.tsx:223-235).
5. `setCandidates(filter out approved)`, `setActiveId(null)`.
6. `setFrameStatus(sectionKey, 'approved')` (src/app/workspace/GeneratePanel.tsx:239-240).
7. finally: `setBusy(false)`.

### 10.4 Reject / Regenerate / Rebase
- Reject: `recordOutcome(candidate, 'rejected')` + filter candidate from list (src/app/workspace/GeneratePanel.tsx:365-368).
- Regenerate/Rebase: `generate()` again (src/app/workspace/GeneratePanel.tsx:370-371).

### 10.5 Conditional visibility
- `{targets.length === 0 && <span>No frames or buttons...</span>}` (src/app/workspace/GeneratePanel.tsx:259-262).
- `{error && <div role="alert">}` (src/app/workspace/GeneratePanel.tsx:342-346).
- `{stale > 0 && <span>stale candidates...</span>}` (src/app/workspace/GeneratePanel.tsx:348-352).
- `{state.candidateTrail.length > 0 && <section>Trail...</section>}` (src/app/workspace/GeneratePanel.tsx:375-387).

### 10.6 Store subscriptions
- Full `ProjectState` via `useSyncExternalStore` (src/app/workspace/GeneratePanel.tsx:75-78).

---

## 11. DECISIONLIST — src/app/workspace/DecisionList.tsx

### 11.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workspace/DecisionList.tsx:31-34).
- `contradictions = useMemo(() => detectContradictions(state), [state])` (src/app/workspace/DecisionList.tsx:36).
- `rows = [...state.decisions.values()].sort((a,b) => b.seq - a.seq)` — newest first, documented total order (src/app/workspace/DecisionList.tsx:90).
- `approvedCount = rows.filter(d => d.status === 'approved').length` (src/app/workspace/DecisionList.tsx:91).

### 11.2 applyFix (src/app/workspace/DecisionList.tsx:45-86)
- `remove-rule` → `store.dispatch({type:'supersede_decision', ...})` (src/app/workspace/DecisionList.tsx:51-57).
- `make-exception` → `store.dispatch({type:'set_property', ..., scope:{kind:'instance', elementId}})` (src/app/workspace/DecisionList.tsx:61-70).
- `adopt-rule` → `store.dispatch({type:'set_property', ..., scope: undefined})` (src/app/workspace/DecisionList.tsx:73-82).
- `review` → `onReviewSpec?.()` (src/app/workflow/DecisionList.tsx:85).

### 11.3 Conditional visibility
- `{contradictions.length > 0 && <section>...}` (src/app/workflow/DecisionList.tsx:107-154).
- `{rows.length === 0 && <p>No rules yet...</p>}` (src/app/workflow/DecisionList.tsx:156-160).
- `{decision.status === 'orphaned' && <span>orphaned</span>}` (src/app/workflow/DecisionList.tsx:193-195).
- `{!dimmed && <span>affects {affected}</span>} / {dimmed && <span>{decision.status}</span>}` (src/app/workflow/DecisionList.tsx:199-200).
- `opacity: dimmed ? 0.55 : 1` (src/app/workflow/DecisionList.tsx:182).

### 11.4 Event handlers
- Contradiction fix buttons: `onClick={() => applyFix(c)}` (src/app/workflow/DecisionList.tsx:134).
- Decision rows: `onClick={() => { if (decision.scope.kind === 'instance') onSelectElement(decision.scope.elementId) }}` (src/app/workflow/DecisionList.tsx:169-170).

---

## 12. INSPECTOR — src/app/workspace/Inspector.tsx

### 12.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workflow/Inspector.tsx:122-125).
- `[error, setError] = useState(null)` (src/app/workflow/Inspector.tsx:126).
- `[collapsed, setCollapsed] = useState({})` — per-group collapse state (src/app/workflow/Inspector.tsx:127).
- `element = state.nodes.get(elementId)` (src/app/workflow/Inspector.tsx:128).
- `kind = element?.kind ?? 'text'` (src/app/workflow/Inspector.tsx:129).
- `fields = shapeFor(kind) ?? {}` — props schema shape (src/app/workflow/Inspector.tsx:130).
- `applicable = applicableDecisions(state, element)`, `decisionsCount = applicable.length` (src/app/workflow/Inspector.tsx:140-141).

### 12.2 commit flow (src/app/workflow/Inspector.tsx:148-171)
1. `setError(null)`.
2. `field = fields[property]` — if missing, return false.
3. `schema.safeParse(value)` — Zod validation per property.
4. On parse failure: `setError(...)`, return false.
5. `store.dispatch({type:'set_property', commandId, baseRev: state.rev, targetId: elementId, property, value: parsed.data})`.
6. On dispatch failure: `setError(result.error.message)`, return false.

### 12.3 Field controls (renderField, src/app/workflow/Inspector.tsx:173-285)
- **readonly**: displays count or value, no handler (src/app/workflow/Inspector.tsx:179-185).
- **segmented**: buttons per option, `onClick={() => commit(property, buildValue(property, option, 'px'))}`, `aria-pressed={shown === option}` (src/app/workflow/Inspector.tsx:188-214).
- **select**: `<select onChange={(e) => commit(property, buildValue(property, e.currentTarget.value, 'px'))}>` (src/app/workflow/Inspector.tsx:217-233).
- **colour**: colour swatches from `colourTargets(kind)`, click selects (border/background change to accent), no dispatch handler on swatches themselves (src/app/workflow/Inspector.tsx:236-265).
- **number/text**: `<input defaultValue={shown} onBlur={(e) => commit(property, buildValue(property, e.currentTarget.value, unit))} onKeyDown={Enter→blur}>` (src/app/workflow/Inspector.tsx:268-283).

### 12.4 Footer actions
- Duplicate: `store.dispatch({type:'batch', commands:[{type:'add_element', ..., elementId:`dup-${elementId}`, parentId, kind, props}]})` (src/app/workflow/Inspector.tsx:490-505).
- Delete: `store.dispatch({type:'remove_element', commandId, baseRev, elementId})` (src/app/workflow/Inspector.tsx:527-534).

### 12.5 Conditional visibility
- `{!element && <div data-testid="inspector-empty">}` (src/app/workflow/Inspector.tsx:132-137).
- `{decisionsCount > 0 && <span>✦ {decisionsCount} decision{s}</span>}` in header (src/app/workflow/Inspector.tsx:363-374).
- Colour group: `{if (!hasColourProps) return null}`; `{!isCollapsed && <div>colourTargets.map</div>}` (src/app/workflow/Inspector.tsx:379-419).
- Other groups: `{props.length === 0 && return null}`; `{!isCollapsed && <div>props.map(renderField)</div>}` (src/app/workflow/Inspector.tsx:421-448).
- `{decisionsCount > 0 && <section data-testid="inspector-decisions">}` (src/app/workflow/Inspector.tsx:451-469).
- `{error && <div role="alert">}` (src/app/workflow/Inspector.tsx:471-475).

### 12.6 Group collapse toggle (src/app/workflow/Inspector.tsx:143-146)
- `toggle(group)` → `setCollapsed({...collapsed, [group]: !collapsed[group]})`.

---

## 13. LAYERSPANEL — src/app/workspace/LayersPanel.tsx

### 13.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/workflow/LayersPanel.tsx:43-46).
- `page = state.pages.get(pageId)` (src/app/workflow/LayersPanel.tsx:48).
- `rows = flatten(state, page.sectionIds)` — recursive depth-first flattening (src/app/workflow/LayersPanel.tsx:49).

### 13.2 move(id, delta) flow (src/app/workflow/LayersPanel.tsx:51-67)
1. `node = state.nodes.get(id)` — guard if missing.
2. `siblings` from parent's `childIds` or page's `sectionIds`.
3. `target = index + delta` — bounds-checked (`index < 0 || target < 0 || target >= siblings.length → return`).
4. `store.dispatch({type:'move_element', commandId, baseRev: state.rev, elementId: id, newParentId: node.parentId, index: target})`.

### 13.3 Conditional visibility
- `{rows.length === 0 && <div>No elements on this page</div>}` (src/app/workflow/LayersPanel.tsx:81-83).
- `{node ? ... : null}` — skip missing nodes (src/app/workflow/LayersPanel.tsx:85-86).

### 13.4 Event handlers
- Select: `onClick={() => onSelect(row.id)}` (src/app/workflow/LayersPanel.tsx:97).
- Up: `onClick={() => move(row.id, -1)}` (src/app/workflow/LayersPanel.tsx:117).
- Down: `onClick={() => move(row.id, 1)}` (src/app/workflow/LayersPanel.tsx:131).

---

## 14. SCOPEPICKER — src/app/workspace/ScopePicker.tsx

### 14.1 State dependencies
- `[scope, setScope] = useState('instance')` (src/app/workflow/ScopePicker.tsx:15).
- `store` prop accepted but **unused in render** (signature mismatch: declared interface lacks `store`, function destructures it) (src/app/workflow/ScopePicker.tsx:14).

### 14.2 Event handlers
- `onChange={(v) => setScope(v as ...)}` on ToggleGroup (src/app/workflow/ScopePicker.tsx:29).

### 14.3 Notes
- Signature mismatch: `ScopePickerProps` declares `{elementId, property}` but function uses `{store, elementId, property}`. `store` is accepted but never used to dispatch anything.

---

## 15. SPECFLOW — src/app/intake-flow/SpecFlow.tsx

### 15.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/intake-flow/SpecFlow.tsx:52-55).
- Local state: `stage` ('pick-page'|'questions'|'spec'|'variants'|'done'), `selectedPageId`, `pageAnswers` (Map), `pageQuestions`, `pageComplete`, `providerError`, `suggestedSpec`, `specDraft`, `variants`, `activeVariant`, `saving`, `pageIntakeSession`, `pageAnswerInput`, `generationTarget` (src/app/intake-flow/SpecFlow.tsx:57-77).
- `intakeProvider = useMemo(resolveIntakeProvider, [])` (src/app/intake-flow/SpecFlow.tsx:79).
- `variantProvider = useMemo(resolveVariantProvider, [])` (src/app/intake-flow/SpecFlow.tsx:81).
- `pages = useMemo(() => [...state.pages.values()], [state])` (src/app/intake-flow/SpecFlow.tsx:83).

### 15.2 Stage transitions

**pick-page → questions** (handlePickPage, src/app/intake-flow/SpecFlow.tsx:87-107):
- If existing spec approved AND skeleton exists → jump to 'variants' (inherit).
- Else → 'questions', `setPageIntakeSession(createIntakeSession())`.

**questions → spec** (handlePageTurn, src/app/intake-flow/SpecFlow.tsx:111-142):
1. `result = await step(pageIntakeSession, userTurn, intakeProvider, store.getState().rev)` — async orchestrator step.
2. `setPageIntakeSession(result.session)`, `setPageAnswers(result.session.slots)`, `setPageComplete(result.session.complete)`.
3. If `result.command`: scope it to `{kind:'page', pageId}`, `store.dispatch(scoped)`. On failure: `setProviderError`.
4. If `result.done`: `setStage('spec')`, `await suggestSpec()`.

### 15.3 suggestSpec() async (src/app/intake-flow/SpecFlow.tsx:144-210)
- `intakeProvider.generatePageSpec({brief, answers, pageName})`.
- Builds spec object, `validatePageSpec(spec)`.
- `setSuggestedSpec(spec)`, `setSpecDraft(...)`.

### 15.4 handleApproveSpec() async (src/app/intake-flow/SpecFlow.tsx:223-284)
1. Rebuilds `nextSpec` from draft (preserves `required` from draft elements).
2. `store.dispatch({type:'set_page_spec', commandId, baseRev, pageId, spec: nextSpec})` — throws if not ok.
3. Re-reads stored spec, `store.dispatch({type:'approve_page_spec', ..., baseSpecVersion: storedSpec.version})` — STALE_SPEC guard.
4. `store.dispatch({type:'instantiate_spec_skeleton', commandId, baseRev, pageId})` — idempotent, only creates missing nodes.
5. `setStage('variants')`.
- try/catch/finally: `setSaving(true/false)`.

### 15.5 handleGenerate() async (src/app/intake-flow/SpecFlow.tsx:288-345)
- Determines `targetId` (hero section first element, or page's first section) and `componentDefId`.
- `buildVariantContext(store.getState(), targetId, componentDefId, [])`.
- `variantProvider.proposeVariants({context, instruction: null})`.
- `setVariants(candidates)`, `setActiveVariant`, `setGenerationTarget({elementId, componentDefId})`.

### 15.6 handleApproveVariant(variantId) async (src/app/intake-flow/SpecFlow.tsx:347-380)
1. Builds `patches` from `variant.props` entries.
2. `store.dispatch({type:'apply_candidate', ..., scope:{kind:'instance', elementId: targetId}})`.
3. `setVariants([])`, `setActiveVariant(null)`, `setGenerationTarget(null)`, `setStage('done')`.

### 15.7 Conditional rendering
- Five stage-based branches: pick-page, questions, spec, variants, done (src/app/intake-flow/SpecFlow.tsx:384-534).
- `{providerError && <div data-testid="spec-error">}` (src/app/intake-flow/SpecFlow.tsx:440-444).
- `{pageComplete ? <div>✓</div> : null}` (src/app/intake-flow/SpecFlow.tsx:446-448).
- `{pages.length === 0 && <div>No pages yet...</div>}` (src/app/intake-flow/SpecFlow.tsx:414-418).

### 15.8 Async boundaries
- `handlePageTurn`: `step()` (intake orchestrator).
- `suggestSpec`: `intakeProvider.generatePageSpec()`.
- `handleApproveSpec`: 3 sequential `store.dispatch` (set_page_spec, approve_page_spec, instantiate_spec_skeleton).
- `handleGenerate`: `buildVariantContext()`, `variantProvider.proposeVariants()`.
- `handleApproveVariant`: `store.dispatch(apply_candidate)`.

---

## 16. SPECPANEL — src/app/intake-flow/SpecPanel.tsx

### 16.1 State dependencies
- `useSyncExternalStore<ProjectState>` (src/app/intake-flow/SpecPanel.tsx:79-82).
- `[editing, setEditing] = useState(false)` (src/app/intake-flow/SpecPanel.tsx:83).
- `[error, setError] = useState(null)` (src/app/intake-flow/SpecPanel.tsx:84).
- `pages = [...state.pages.values()]` (src/app/intake-flow/SpecPanel.tsx:86).
- `spec = state.pageSpecs.get(pageId)` (src/app/intake-flow/SpecPanel.tsx:87).
- `quality = useMemo(() => assessSpecQuality(spec), [spec])` (src/app/intake-flow/SpecPanel.tsx:88).

### 16.2 dispatchOps (src/app/intake-flow/SpecPanel.tsx:90-102)
- `store.dispatch({type:'edit_page_spec', commandId, baseRev: state.rev, pageId, baseSpecVersion: spec.version, ops})`.
- On failure: `setError(applied.error.message)`.

### 16.3 approve (src/app/intake-flow/SpecPanel.tsx:104-119)
- `store.dispatch({type:'approve_page_spec', commandId, baseRev: state.rev, pageId, baseSpecVersion: spec.version})`.
- On success: `onApproved()` (callback to AIRail, which sets tab to 'generate').

### 16.4 FrameRow editing (src/app/intake-flow/SpecPanel.tsx:236-355)
- `[purpose, setPurpose] = useState(section.purpose)` with `useEffect(() => setPurpose(section.purpose), [section.purpose])` to stay in sync (src/app/intake-flow/SpecPanel.tsx:249-250).
- `[open, setOpen] = useState(false)` — elements list toggle (src/app/intake-flow/SpecPanel.tsx:251).
- Purpose input: `onBlur` → if changed, `onEdit([{op:'update_section', key, patch:{purpose}}])` (src/app/intake-flow/SpecPanel.tsx:288-291).
- Layout select: `onChange` → `onEdit([{op:'update_section', ..., patch:{layout}}])` (src/app/intake-flow/SpecPanel.tsx:298-300).
- Emphasis select: `onChange` → `onEdit([{op:'update_section', ..., patch:{emphasis}}])` (src/app/intake-flow/SpecPanel.tsx:311-313).
- MiniButtons: move top/down, elements toggle, remove section (src/app/intake-flow/SpecPanel.tsx:325-328).
- Elements list (when open): required toggle `onEdit([{op:'update_element', ..., patch:{required: !required}}])`, remove element (src/app/intake-flow/SpecPanel.tsx:337-342).
- AddFrame: `onAdd(key, role, purpose)` → `dispatchOps([{op:'add_section', ...}])` (src/app/intake-flow/SpecPanel.tsx:207-228).
- AddElement: `onAdd(element)` → `dispatchOps([{op:'add_element', sectionKey, afterKey: null, element}])` (src/app/intake-flow/SpecPanel.tsx:345-348).

### 16.5 Conditional visibility
- `{error && <div role="alert">}` (src/app/intake-flow/SpecPanel.tsx:161-165).
- `{!spec && <p>No blueprint...</p>}` (src/app/intake-flow/SpecPanel.tsx:167-171).
- `{spec && (<>...</>)}` (src/app/intake-flow/SpecPanel.tsx:173-231).
- `{quality.length > 0 && <div>quality issues</div>}` (src/app/intake-flow/SpecPanel.tsx:184-191).
- `{editing && <AddFrame />}` (src/app/intake-flow/SpecPanel.tsx:205-229).
- `{!editing && <span>purpose</span>}` / `{editing && <div>editor</div>}` (src/app/intake-flow/SpecPanel.tsx:280, 282-352).
- `{open && <div>elements list</div>}` (src/app/intake-flow/SpecPanel.tsx:331-350).
- `{element.required ? 'required' : 'optional'}` (src/app/intake-flow/SpecPanel.tsx:338).

---

## 17. INTAKEFLOW — src/app/intake-flow/IntakeFlow.tsx

### 17.1 State dependencies
- `[stage, setStage] = useState('key')` — FlowStage: 'key'|'questions'|'stack'|'done' (src/app/intake-flow/IntakeFlow.tsx:28).
- `[session, setSession] = useState(createIntakeSession())` (src/app/intake-flow/IntakeFlow.tsx:29).
- `[providerError, setProviderError] = useState(null)` (src/app/intake-flow/IntakeFlow.tsx:30).
- `[saving, setSaving] = useState(false)` (src/app/intake-flow/IntakeFlow.tsx:31).
- `[pages, setPages] = useState([])` (src/app/intake-flow/IntakeFlow.tsx:32).
- `[editingName, setEditingName]`, `[editingPurpose, setEditingPurpose]`, `[editIndex, setEditIndex]` (src/app/intake-flow/IntakeFlow.tsx:33-35).
- `[currentQuestion, setCurrentQuestion]` (src/app/intake-flow/IntakeFlow.tsx:38).
- `[answerInput, setAnswerInput] = useState('')` (src/app/intake-flow/IntakeFlow.tsx:39).
- `provider = useMemo(resolveIntakeProvider, [])` (src/app/intake-flow/IntakeFlow.tsx:43).
- `store = useMemo(() => new QuilStore(createProjectState('proj-intake' as never, 'Intake')), [])` — temporary store, not persisted until project created (src/app/intake-flow/IntakeFlow.tsx:46).

### 17.2 Stage flow

**key → questions**: `handleStart` → `setStage('questions')` (src/app/intake-flow/IntakeFlow.tsx:57-59).

**questions → stack** (handleUserTurn, src/app/intake-flow/IntakeFlow.tsx:61-93):
1. `result = await step(session, userTurn, provider, store.getState().rev)` — async.
2. `setSession(result.session)`, `setCurrentQuestion(result.question ?? null)`.
3. If `result.command`: `store.dispatch(result.command)`. On failure: `setProviderError`.
4. If `result.done`: `setStage('stack')`, then `provider.suggestPages(...)` → `setSuggestedPagesLocally(suggested.slice(0, 12))`.

**stack → done** (handleApproveStack, src/app/intake-flow/IntakeFlow.tsx:151-227):
1. Builds new `state = createProjectState(newId('proj'), projectName)` carrying over intake data.
2. `dispatchOne({type:'set_intake_slot', ..., slot:'pages', value: pages})`.
3. For each page: `dispatchOne({type:'add_page', ..., pageId, name})`.
4. `dispatchOne({type:'confirm_intake', ...})`.
5. `await projectRepository.init()`, `await projectRepository.writeSnapshot(state.projectId, state)`.
6. `navigate(\`/p/${state.projectId}\`)`.
- try/catch/finally: `setSaving(true/false)`.

### 17.3 Page stack editing (local state only, no store dispatch until approve)
- `handleAddPage`, `handleEditPage`, `handleRemovePage`, `handleReorderUp/Down`, `handleSaveEdit` — all operate on local `pages` state only.

### 17.4 Conditional rendering
- Nested ternary: `stage === 'key' ? renderKeyGate() : stage === 'questions' ? renderQuestions() : stage === 'stack' ? renderStack() : renderDone()` (src/app/intake-flow/IntakeFlow.tsx:472).
- `{providerError && <div data-testid="intake-error">}` / `{data-testid="stack-error"}` (src/app/intake-flow/IntakeFlow.tsx:354-358, 386-390).
- `{options.length > 0 && <div>options.map</div>}` (src/app/intake-flow/IntakeFlow.tsx:236-261).
- `{session.complete && <footer>Approve stack</footer>}` (src/app/intake-flow/IntakeFlow.tsx:368-374).
- `{page.purpose && <span>}` (src/app/intake-flow/IntakeFlow.tsx:411-413).
- `{editIndex !== null ? 'Editing…' : 'Draft'}` (src/app/intake-flow/IntakeFlow.tsx:444-446).

### 17.5 Async boundaries
- `handleUserTurn`: `step()` (intake orchestrator), `provider.suggestPages()`.
- `handleApproveStack`: `applyCommand` × (1 + N + 1), `projectRepository.init()`, `writeSnapshot`, `navigate`.

---

## 18. PRIMITIVES WITH BEHAVIOUR

### 18.1 ToggleGroup (src/ui/primitives/ToggleGroup.tsx)
- `onClick={() => onChange(item.value)}` per segment (src/ui/primitives/ToggleGroup.tsx:136).
- `role="radiogroup"`, `aria-label="Scope"`, `role="radio"`, `aria-checked={isActive}` (src/ui/primitives/ToggleGroup.tsx:135-136).
- Local state owned by parent (no `useState` internally).

### 18.2 Select (src/ui/primitives/Select.tsx)
- `onChange={(e) => onChange(e.target.value as T)}` on `<select>` (src/ui/primitives/Select.tsx:163).
- Controlled via `value` prop.

### 18.3 Switch (src/ui/primitives/Switch.tsx)
- `onChange={(e) => onChange?.(e.target.checked)}` on `<input type="checkbox" role="switch">` (src/ui/primitives/Switch.tsx:190).

### 18.4 Tabs (src/ui/primitives/Tabs.tsx)
- `TabsTrigger`: `onClick={() => context.onValueChange(value)}` (src/ui/primitives/Tabs.tsx:227).
- `TabsContent`: `display: value === context.value ? 'block' : 'none'` (src/ui/primitives/Tabs.tsx:228).
- React context, not store.

### 18.5 Popover (src/ui/primitives/Popover.tsx)
- `{open && <div>content</div>}` conditional inline (not a portal) (src/ui/primitives/Popover.tsx:253).
- `useEffect` computes x/y from `getBoundingClientRect`, clamps to viewport (src/ui/primitives/Popover.tsx:257).
- No click-away close, no Esc handler (comment mentions Esc but not implemented).

### 18.6 Tooltip (src/ui/primitives/Tooltip.tsx)
- `onMouseEnter={showTooltip}`, `onMouseLeave={hideTooltip}` (src/ui/primitives/Tooltip.tsx:286).
- `setTimeout` delay 150ms (src/ui/primitives/Tooltip.tsx:284).
- `{isOpen && show && <div>}` conditional (src/ui/primitives/Tooltip.tsx:290).

### 18.7 Input / Textarea (src/ui/primitives/Input.tsx, Textarea.tsx)
- No internal handlers; `...props` spread passes onChange/onBlur etc. from caller.
- `maxLength` default: 256 (Input), 4096 (Textarea).

### 18.8 Collapsible (src/ui/primitives/Collapsible.tsx)
- `[open, setOpen] = useState(defaultOpen)` local state.
- `onClick={() => setOpen((o) => !o)}` on header button (src/ui/primitives/Collapsible.tsx:410).
- `{open && <div>content</div>}` conditional (src/ui/primitives/Collapsible.tsx:411).

### 18.9 Button (src/ui/primitives/Button.tsx)
- No internal handlers; passes `...props`. `onClick` from caller.

---

## 19. INTERACTION FLOW SUMMARY (click → dispatch → state → re-render)

### Example: Inspector set_property
1. User types in input → `onBlur` → `commit(property, buildValue(...))` (Inspector.tsx:276-277).
2. `commit` Zod-validates via `schema.safeParse` (Inspector.tsx:153).
3. `store.dispatch({type:'set_property', ...})` (Inspector.tsx:158).
4. `applyCommand` validates schema, checks baseRev, runs `applySetPropertyIn` (apply.ts:101-140).
5. If scope present → `upsertDecision` (creates/updates decision, does NOT patch base props). Else → `node.props[property] = parsed.data`.
6. Immer patches, invariant check, `rev++`, undo stack push.
7. `store.state = result.state`, `store.listeners.forEach(cb → cb())` (store.ts:80-81).
8. Components subscribed via `useSyncExternalStore` re-render with new snapshot.
9. 300ms later, `flush()` persists pendingOps to IndexedDB.

### Example: Canvas element selection
1. User clicks element on canvas → `clickProps.onClick` → `e.stopPropagation(); onSelect(element.id)` (CanvasCard.tsx:72-74).
2. Shell `setSelectedId(elementId)` (React state).
3. DesignRail re-renders: `selectedId` truthy → `<Inspector elementId={selectedId} />` (DesignRail.tsx:45).
4. Inspector subscribes to store, reads `state.nodes.get(elementId)`.
5. CanvasCard re-renders: selected element gets `var(--focus-width) solid var(--accent)` outline (CanvasCard.tsx:69).

### Example: Generate → approve variant
1. User clicks "Generate" → `generate()` async (GeneratePanel.tsx:143).
2. `setFrameStatus('generating')` via `edit_page_spec` (GeneratePanel.tsx:149).
3. `resolveVariantProvider().proposeVariants()` async.
4. `recordOutcome(candidate, 'proposed')` → `record_candidate` dispatch.
5. `setFrameStatus('needs-approval')`.
6. User clicks "Approve" → `approve(candidateId)` async (GeneratePanel.tsx:195).
7. `store.dispatch({type:'apply_candidate', ..., scope})` → creates decision at scope.
8. `recordOutcome(candidate, 'approved')` → `record_candidate`.
9. `setFrameStatus('approved')`.
10. CanvasCard re-renders: resolved props now reflect decision (via resolver).

---

## 20. ASYNC / LOADING / ERROR PATTERNS

| Component | Async operation | Loading state | Error state |
|---|---|---|---|
| Store.init | IndexedDB init/load | None | try/catch, re-queue on flush failure |
| Shell | store.init() | None | None (void, unhandled rejection) |
| GeneratePanel.generate | proposeVariants() | `busy` state, button disabled | `setError`, role="alert" div |
| GeneratePanel.approve | apply_candidate dispatch | `busy` state | `setError(applied.error.message)` |
| SpecFlow.handlePageTurn | step() | None | `setProviderError` |
| SpecFlow.suggestSpec | generatePageSpec() | None | `setProviderError` |
| SpecFlow.handleApproveSpec | 3 dispatches | `saving` state | `setProviderError`, finally `setSaving(false)` |
| SpecFlow.handleGenerate | proposeVariants() | None | `setProviderError` |
| SpecFlow.handleApproveVariant | apply_candidate | `saving` state | `setProviderError`, finally `setSaving(false)` |
| IntakeFlow.handleUserTurn | step() | `saving` disables buttons | `setProviderError` |
| IntakeFlow.handleApproveStack | writeSnapshot + navigate | `saving` state | `setProviderError`, finally `setSaving(false)` |
| Projects mount | listProjects() | None | `setError` |

### Observed gaps
- No AbortController or timeout on any async boundary (AI, IndexedDB, navigation).
- `store.init()` in Shell is `void`-ed, unhandled rejection possible.
- Tooltip uses hardcoded 150ms setTimeout (not a token).

---

## 21. OPTIMISTIC VS DEFERRED UPDATE SUMMARY

| Interaction | Commits immediately | Deferred to release | Notes |
|---|---|---|---|
| Click selection (canvas/layers) | Yes — `onSelect` → React state | No | |
| Keyboard shortcuts (v/h// /z/shift+z) | Yes — `store.dispatch` | No | |
| Inspector property edit | Yes — `store.dispatch` on blur/Enter | No | No drag/scrub ephemeral state |
| ToolStrip insert | Yes — `store.dispatch(add_element)` | No | |
| TopBar undo/redo | Yes — `store.dispatch` | No | |
| GeneratePanel generate | `record_candidate` dispatch immediate; provider async | No | `busy` during async |
| GeneratePanel approve | `apply_candidate` dispatch immediate | No | `busy` during async |
| SpecPanel spec edits | `edit_page_spec` dispatch immediate | No | |
| DecisionList contradiction fix | `supersede_decision` / `set_property` immediate | No | |
| IntakeFlow page stack edits | Local React state only | No | Committed on `handleApproveStack` |
| Persistence | No | Yes — 300ms debounced flush | Write-behind |
| Undo/redo | Yes — `store.dispatch` | No | |

No drag/resize/scrub ephemeral interaction patterns were found in the source. All gestures commit immediately via single commands.

---

## 22. COMPONENT STORE SUBSCRIPTION INVENTORY

| Component | File | Subscription | Slice |
|---|---|---|---|
| CanvasCol | CanvasCol.tsx:43-46 | `useSyncExternalStore` | Full ProjectState |
| CanvasCard | CanvasCard.tsx:49-52 | `useSyncExternalStore` | Full ProjectState |
| DesignRail | DesignRail.tsx:25-28 | `useSyncExternalStore` | Full ProjectState |
| AIRail | AIRail.tsx:27-30 | `useSyncExternalStore` | Full ProjectState |
| ToolStrip | ToolStrip.tsx:33-36 | `useSyncExternalStore` | Full ProjectState |
| Inspector | Inspector.tsx:122-125 | `useSyncExternalStore` | Full ProjectState |
| LayersPanel | LayersPanel.tsx:43-46 | `useSyncExternalStore` | Full ProjectState |
| GeneratePanel | GeneratePanel.tsx:75-78 | `useSyncExternalStore` | Full ProjectState |
| DecisionList | DecisionList.tsx:31-34 | `useSyncExternalStore` | Full ProjectState |
| SpecFlow | SpecFlow.tsx:52-55 | `useSyncExternalStore` | Full ProjectState |
| SpecPanel | SpecPanel.tsx:79-82 | `useSyncExternalStore` | Full ProjectState |
| TopBar | TopBar.tsx:21-28 | `store.subscribe` + `store.onSaveStatus` | name + saveStatus |

All components subscribe to the **full** `ProjectState` snapshot — no narrow per-element selectors are used despite the UI contract specifying "Components subscribe to the narrowest slice (per-element selectors)." This is a performance observation, not a bug.

---

## 23. PORTAL / OVERLAY SUMMARY

No `React.createPortal` calls exist. Overlays are absolutely-positioned inline `<div>`s:
- Popover (Popover.tsx:253): `position: 'absolute'`, `zIndex: 50`, gated by `{open && ...}`.
- Tooltip (Tooltip.tsx:280): `position: 'absolute'`, `zIndex: 50`, gated by `{isOpen && show && ...}`.
- ScreenTabs overflow list (ScreenTabs.tsx:881): `position: 'absolute', top: '100%', zIndex: 50`, gated by `{overflowOpen && ...}`.
- TopBar (TopBar.tsx:61): `position: 'fixed', zIndex: 100` (chrome, not overlay).
- No modals, no dialogs, no focus-trap components found.

---

## 24. KNOWN LIMITATIONS / OBSERVED GAPS

1. **No per-element store subscriptions** — all 12 store-subscribing components read the full `ProjectState` snapshot, contrary to the UI contract's "narrowest slice" requirement. Performance implication on large pages.
2. **No AbortController or timeouts** on any async boundary (AI provider calls, IndexedDB operations).
3. **Shell `store.init()` is `void`-ed** — unhandled promise rejection possible.
4. **ScopePicker signature mismatch** — `store` prop accepted but unused; declared interface omits `store`.
5. **No drag/resize/scrub ephemeral state** found — despite perf contract mentioning drag/resize/scrub as interaction state that should be ephemeral. All gestures commit immediately.
6. **No click-away close or Esc handler** on Popover/Tooltip overlays.
7. **Tooltip 150ms setTimeout** hardcoded, not from tokens.
8. **Hardcoded non-token values** across components (catalogued in raw-surface report summary).

---
