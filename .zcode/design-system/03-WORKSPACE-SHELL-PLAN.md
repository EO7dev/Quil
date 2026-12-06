# Stage 3 — Workspace Shell Plan

**Stage:** 3 of 6 · **Status:** `APPROVED` (as a plan; reconciled to Deep Obsidian, IMP-001, 2026-12-04) · **Depends on:** Stages 1–2 · **Feeds:** Stages 4, 6
**Architecture authority:** `WORKSPACE_SPEC.md` §2 (canonical), `design_plan (2).md` §4, `WORKSPACE_STATE_CONTRACT.md`. This stage adds implementation-level layout, state-integration, and preservation detail; it introduces **no new architecture**.

---

## 1. Objective

Specify the shared application workspace — header, activity strip, left panel, centre mode region, right dock — precisely enough that an implementation agent can build it without inventing layout or state-ownership decisions, while preserving every documented functional behavior.

## 2. Workspace regions (authoritative, unchanged)

| Region | Contents | Width @1440×900 | Range |
|---|---|---|---|
| Header | Project menu, mode switch (Blueprint \| Design \| Review), save state, undo/redo, Preview | 52px tall | full width; **not fixed over content** |
| Activity strip | AI status (honest derivation) | 48px tall | full width |
| Left panel | Pages, Layers, Rules (project navigation) | 272px | 240–360px resizable |
| Centre | Blueprint \| Design \| Review mode region | flexible 788px | `minmax(0,1fr)` |
| Right dock | Build, Inspect (contextual) | 332px | 280–400px resizable |

Architectural distinction (binding): **left = project navigation; centre = active work surface; right = contextual tools and inspection.** Features are not moved between regions; the v1 arrangement (Decisions/Page Spec right tabs, Generation Stage strip, Generation Box) is withdrawn (reconciliation C1/C6) and its labels are not used.

## 3. Layout specification

### 3.1 Structure

```css
.workspace {
  display: grid;
  grid-template-rows: var(--header-h) var(--strip-h) minmax(0, 1fr); /* 52px, 48px, flexible */
  grid-template-columns: var(--left-w) minmax(0, 1fr) var(--right-w); /* 272px, flexible, 332px */
  height: 100dvh;
}
```

- Regions meet at **separators, not gutters**: 1px `--separator` lines, no gap columns. The current Shell's 20px gaps and double offsets (`paddingTop: 48`) are removed.
- Every region: `min-height: 0` / `min-width: 0`; independent scrolling (`overflow: auto`) inside panels; the centre canvas region scrolls independently of both docks.
- No arbitrary absolute positioning for structural layout; absolute positioning is reserved for the canvas overlay layer and the floating toolbar (which float relative to the canvas container, not the viewport).
- Widths use the resizable-panels mechanism (`react-resizable-panels`, installed) with min/max per the table; user preferences persist **separately from project state** (DEC-011, `APPROVED` — user approval, IMP-001 mandate, 2026-12-04: browser `localStorage` under the namespaced key `quil.layout`, kept separate from project data; API keys and secrets are never stored there; existing state architecture preserved).

### 3.2 Canvas breathing and stacking

- Canvas inner breathing room: 40px minimum around the artboard (authority).
- Artboard: `--radius-artboard` 4px corners, subtle shadow, on `--canvas`; page content renders on `--canvas-paper`.
- z-index scale (extends existing tokens): `--z-canvas-content 0`, `--z-canvas-overlay 10` (selection handles), `--z-floating-toolbar 20`, `--z-dock 30`, `--z-strip 40`, `--z-popover 50`, `--z-tooltip 60`, `--z-modal 100`, `--z-banner 110`. No raw z-index values in components (style §8.5 gap closed).

### 3.3 Overflow rules

- Chrome never overflows horizontally at any supported width (binding).
- Left/right panels: vertical scroll; section content that exceeds width truncates with ellipsis + tooltip, never wraps rows.
- Canvas: content larger than viewport scrolls within the canvas region; zoom controls keep the artboard navigable (25–200%).
- Header: contents collapse in order (Preview → undo/redo labels → project name) before any horizontal scroll appears.

## 4. Responsive behavior

Starting points are the authority breakpoints (`WORKSPACE_SPEC.md` §2); the current codebase has **zero viewport media queries** (style V11; raw-surface responsive summary), so all breakpoints are new implementation.

| Viewport | Behavior |
|---|---|
| ≥1920 (wide desktop) | Same structure; canvas absorbs all extra width; panel widths stay at user preference |
| 1440 (reference) | 52/48/272/788/332 composition |
| 1280 (standard desktop) | Right dock (Inspect) collapsed by default; user can reopen (overlay if narrow) |
| <1100 (narrow desktop) | One dock at a time as an **overlay**; left panel 240px default |
| 768–1100 (tablet) | Left panel becomes overlay drawer; centre modes remain browsable; no claim of precision editing |
| <768 (mobile) | Page browsing, Blueprint, and Review remain usable; sheet-based editing (`Sheet` pattern via Radix Dialog); **precision canvas editing is not falsely presented as supported** — the Design mode presents an honest limited state |
| Landing/mobile marketing | 36px/42px hero (`TOK-038`); stacks vertically (per `design_plan (2).md` §5) |

Breakpoints are CSS custom properties + component-level `useMediaQuery` (single hook, `matchMedia` listener) — no per-component ad-hoc `window.innerWidth` reads (today only Popover/Tooltip clamp via `window.innerWidth`, which may stay).

## 5. Workspace state ownership (binding)

The **single workspace controller** (Shell-level, per `WORKSPACE_STATE_CONTRACT.md` §1.1) owns:

```
activePageId · selectedId · mode (Blueprint|Design|Review) · dock visibility · zoom · tool · candidate preview · request state
```

Integration plan (what changes in Shell.tsx):

1. Promote Shell-local `activePageId`/`selectedId` React state into the controller object with the full eight-field contract; expose via context provider + narrow selector hooks (`useControllerSlice(selector)` with `Object.is` gating, mirroring `store.subscribeSlice` discipline). No second controller; no controller state mirrors document state.
2. **Persistence rules:** active page and *valid* selection persist across mode switches; selection invalid on page switch clears with focus fallback to page; dock visibility/zoom persist per project-independent preference store (DEC-011); zoom is transient (not project state — verified: CanvasCol-local today).
3. **No competing sources of truth:** ScreenTabs' page state, CanvasCol's zoom, AIRail's `targetId`/`pageId` local states are consolidated into the controller (verified current locations). DesignRiley-style duplicate selection (the archive defect) must not reappear: selection is settable only through the controller.
4. **Subscription discipline:** the 12 components subscribing to full `ProjectState` (behaviour §22: CanvasCol, CanvasCard, DesignRail, AIRail, ToolStrip, Inspector, LayersPanel, GeneratePanel, DecisionList, SpecFlow, SpecPanel, TopBar) are narrowed to `subscribeSlice` selectors during re-composition — constitution invariant, not optional. Fine-grained reads must return referentially stable values (the fresh-allocation selector caused an infinite re-render — PRE_UI_AUDIT C1).
5. **Store lifecycle gating retained:** `uninitialized|initializing|ready|not-found|error` → loading screen / RecoveryScreen; route `/p/:projectId` validated by `projectIdSchema`; visiting a URL never creates a project.
6. **Request state:** Build/GeneratePanel requests track `{requestId, baseRev, status: running|cancel|error|empty}` in the controller; AbortController (30s) preserved; disable submit while in flight; late responses ignored.

## 6. Functional preservation checklist (must survive the redesign)

Every item was verified in source or the reconciliation; each gets a test in Stage 6 (TST-ids referenced).

| # | Behavior | Current location | Preservation requirement |
|---|---|---|---|
| F-01 | Store init/dispose per project (`key={projectId}`) | `Shell.tsx`, `Workspace.tsx` | Exact lifecycle preserved; two-project isolation tests keep passing |
| F-02 | Recovery screens for `not-found`/`error` | Shell | No demo fallback on failed load (binding) |
| F-03 | Read-only banner for non-leader tabs | Shell | Retained; stale-tab behaviour per DEC-008 (`APPROVED`, 2026-12-04): stale-state banner + manual refresh — detect stale project revision, show a clear warning, let the user refresh deliberately; never silently overwrite unsaved changes, never auto-reload in a way that could destroy unsaved work, no silent merging of conflicting changes |
| F-04 | Keyboard shortcuts v/V, h/H, `/`, z/Shift+Z, ignored in editable fields | Shell.tsx:25–55 | Preserved; extended set (Space pan, Escape cancel, Delete) is additive |
| F-05 | Selection via canvas click → Inspector swap | CanvasCard/Shell | Coordinate-consistent selection (overlay + transform share coordinates) |
| F-06 | Zoom 25–200 step 25, Fit, aria-live display | CanvasCol/ZoomRow | Semantics preserved; ownership moves to controller |
| F-07 | Undo/redo max 200, gesture-keyed, EMPTY_HISTORY handling | store | Preserved; disable states added in UI |
| F-08 | Save status from repository only | TopBar `onSaveStatus` | Preserved; text semantics added |
| F-09 | Insert element via `insertParent`/`defaultPropsFor` | ToolStrip | Preserved in FloatingToolbar Insert |
| F-10 | Property commit: Zod safeParse → `set_property`, inline `role="alert"` errors | Inspector | Preserved in InspectPanel |
| F-11 | Duplicate (`batch`+`add_element` dup-id) and Delete (`remove_element`) | Inspector footer | Preserved |
| F-12 | Layers reorder via `move_element` with sibling bounds check | LayersPanel | Preserved + keyboard alternatives |
| F-13 | Variant lifecycle: record → preview (no mutation) → approve scoped / reject / rebase / regenerate; stale discipline | GeneratePanel/DecisionDock | Preserved exactly in BuildPanel/CandidateTray/ReviewMode |
| F-14 | Spec editing: `edit_page_spec` ≤20 ops, baseSpecVersion STALE_SPEC guard; approve → skeleton instantiate | SpecPanel/SpecFlow | Preserved in BlueprintMode |
| F-15 | Intake journey persists project before navigating | IntakeFlow | Preserved in Discovery screen |
| F-16 | BYOK provider config + status | Settings, AIRail footer | Preserved; storage per DEC-010 (`APPROVED`, 2026-12-04): session-only — memory only, never plaintext in `localStorage`, cleared at session end, re-entry required each session (follows the repository's existing security requirements) |
| F-17 | Persisted op-log, checksummed snapshot, bounded retries, flush-on-dispose | persistence | Untouched; UI never on interaction path |
| F-18 | 23 ApplyResult error codes surfaced visibly | apply.ts consumers | Every re-composed surface handles errors visibly (no silent catch) |

## 7. Component placement map

Header: CMP-002 (AppHeader) hosting CMP-003 ModeSwitch, CMP-004 ProjectMenu, CMP-005 SaveStateChip, CMP-006 UndoRedoControls, Preview button (inert until supported — capability honesty). Activity strip: CMP-007. Left panel: CMP-008 hosting CMP-014 PagesList, CMP-015 LayersTree, CMP-016 RulesTable (entry), CMP-018 disclosures. Centre: CMP-009 hosting BlueprintMode (CMP-026) / canvas (CMP-020+022+021+023) / ReviewMode (CMP-043). Right dock: CMP-010 hosting CMP-012 DockTabs → CMP-027 BuildPanel, CMP-028 InspectPanel. Overlays: CMP-036–046 per Stage 2.

## 8. Shell implementation sequence (Stage 3 outputs → Stage 6 tasks)

1. IMP-004 Shell grid re-composition (structure + separators, panels as-is inside) → screenshot @1440×900.
2. IMP-005 Header decomposition (TopBar → AppHeader + parts; un-fix; mode switch wired to controller).
3. IMP-006 Controller contract (state consolidation + selector hooks) — must precede Steps 4–6 re-parenting.
4. IMP-007 Left panel (Pages/Layers/Rules re-parenting; ScreenTabs/LayersPanel moves).
5. IMP-008 Right dock (Build/Inspect re-hosting; DesignRail dissolution; no-op header button removed).
6. IMP-009 Activity strip (honest derivation table implemented verbatim from WORKSPACE_STATE_CONTRACT §5.2).
7. IMP-010 Responsive breakpoints + focus mode (hides docks + strip; Escape restores).
8. IMP-011 Narrow the 12 full-state subscriptions (may proceed per-component after each re-parenting).

## 9. Acceptance criteria (Stage 3 gate)

1. Composition audit: Blueprint/Design/Review distinct centre modes; Build/Inspect right-dock tabs; Pages/Layers/Rules left panel — verified in rendered DOM at 1440×900 (test TST-014).
2. Layout numbers at 1440×900 within ±2px of 52/48/272/788/332; separators, no gutters; 40px canvas breathing (screenshot + DOM measurement).
3. No horizontal chrome overflow at 1920/1440/1280/1024/768/390 widths.
4. All 8 controller fields owned exactly once; a grep of `useState` for page/selection/zoom in re-composed components returns only controller-originated values.
5. F-01…F-18 checklist items each have a passing preservation test (or a registered blocker).
6. Zero full-ProjectState subscriptions outside the store root consumer.

**Failure conditions / debugging:** layout drifts at a breakpoint → check the media-query hook and grid template (layout defect class); a component re-renders canvas content on unrelated state change → subscription defect (check selector stability, `Object.is`); panel resize lost on reload → preference-persistence defect (DEC-011 mechanism). Investigate in this order; never fix layout by absolute positioning or by widening a panel beyond its range.

**Stage 3 completion status: planning `APPROVED` · implementation `NOT_STARTED`.**
