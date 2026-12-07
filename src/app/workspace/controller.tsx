// src/app/workspace/controller.tsx
// Workspace controller (IMP-006 / Phase 4): ONE owner for workspace UI state —
// mode (Blueprint | Design | Review), dock tab (Build | Inspect), dock and
// left-nav visibility, active page, selection, zoom, tool, candidate preview,
// request state and preview. UI state ONLY: never duplicates document state,
// which stays the sole source of truth in the QuilStore (contract §1.1).
//
// Architecture (03 §5.1): the provider holds ONE stable controller instance in
// context; components subscribe via useSyncExternalStore. Narrow consumers use
// useWorkspaceSelector(selector) — the selector must return a primitive or
// referentially stable value (PRE_UI_AUDIT C1: a fresh allocation here is the
// infinite-loop class). A selection change therefore re-renders only panels
// that read selection — regression-tested by render count.
//
// Responsive defaults (03 §6): at ≤1280px the dock starts collapsed; below
// 1100px left nav and dock become overlays, one at a time.
//
// No persistence here: layout widths are saved by Phase 3 (layout-prefs.ts);
// the controller never touches localStorage or IndexedDB (contract prohibition).

import * as React from 'react'
import type { CandidateId, ElementId, PageId } from '../../core'
import type { VariantCandidate } from '../../engine'
import type { CommandError } from '../../core/commands'
import {
  type QuilStore,
} from '../../engine'
export type WorkspaceMode = 'blueprint' | 'design' | 'review' | 'rules'
export type DockTab = 'build' | 'inspect'
export type WorkspaceTool = 'select' | 'insert'

/** One generated proposal in the tray (single owner: this controller —
 * contract §1.1 "candidate preview"). The shape is owned by the engine's
 * variants use case; this alias keeps UI imports unchanged while making the
 * engine the single source of truth (ENG-EXTRACT-001 Phase 4d). */
export type ControllerCandidate = VariantCandidate

export interface CandidatePreview {
  candidates: ControllerCandidate[]
  activeId: CandidateId | null
}

export const EMPTY_PREVIEW: CandidatePreview = { candidates: [], activeId: null }

/** Request state for the Build tab (contract §1.1 "request state"): honest
 * running/error/empty — never fabricated progress. */
export interface RequestState {
  status: 'idle' | 'running' | 'error' | 'empty'
  error: string | null
}

export const IDLE_REQUEST: RequestState = { status: 'idle', error: null }

/** The full controller state. The action methods are part of the state object
 * but are created ONCE per controller and keep stable references across
 * set() calls — destructuring `const { mode, setMode } = useWorkspace()`
 * stays valid and actions never invalidate snapshots. */
export interface WorkspaceState {
  mode: WorkspaceMode
  dockTab: DockTab
  dockOpen: boolean
  leftOpen: boolean
  focusMode: boolean
  /** Command palette open (CMP-044). Open state only — entries are the palette's. */
  paletteOpen: boolean
  /** Space-held temporary pan: ephemeral, never persisted, cleared on keyup. */
  panning: boolean
  activePageId: PageId | null
  selectedId: ElementId | null
  zoom: number
  previewOpen: boolean
  tool: WorkspaceTool
  /** Device preset = viewport PREVIEW width only (no responsive claims). */
  viewportPreset: 'auto' | 390 | 768 | 1280
  /** Bumped when the canvas requests Inspector focus (double-click activate). */
  inspectorFocusReq: number
  candidatePreview: CandidatePreview
  requestState: RequestState
  commandError: CommandError | null
  narrow: boolean // <1100px — panels are overlays
  compact: boolean // ≤1280px — dock collapsed by default, Preview hidden
  phone: boolean // <768px — sheets for editing; Design mode shows limited support
  readOnly: boolean // another tab owns the write lock
  // Stable actions (see above).
  setMode: (mode: WorkspaceMode) => void
  setDockTab: (tab: DockTab) => void
  setDockOpen: (open: boolean) => void
  setLeftOpen: (open: boolean) => void
  setFocusMode: (on: boolean) => void
  setPaletteOpen: (open: boolean) => void
  setPanning: (on: boolean) => void
  setActivePageId: (id: PageId | null) => void
  setSelectedId: (id: ElementId | null) => void
  setZoom: (zoom: number) => void
  setPreviewOpen: (open: boolean) => void
  setTool: (tool: WorkspaceTool) => void
  setViewportPreset: (preset: 'auto' | 390 | 768 | 1280) => void
  requestInspectorFocus: () => void
  setCandidatePreview: (next: CandidatePreview) => void
  setRequestState: (next: RequestState) => void
  setCommandError: (error: CommandError | null) => void
}

export interface WorkspaceController {
  getState(): WorkspaceState
  set(patch: Partial<WorkspaceState>): void
  subscribe(listener: () => void): () => void
  setMode(mode: WorkspaceMode): void
  setDockTab(tab: DockTab): void
  setDockOpen(open: boolean): void
  setLeftOpen(open: boolean): void
  setFocusMode(on: boolean): void
  setActivePageId(id: PageId | null): void
  setSelectedId(id: ElementId | null): void
  setZoom(zoom: number): void
  setPreviewOpen(open: boolean): void
  setTool(tool: WorkspaceTool): void
  setViewportPreset(preset: 'auto' | 390 | 768 | 1280): void
  requestInspectorFocus(): void
  setCandidatePreview(next: CandidatePreview): void
  setRequestState(next: RequestState): void
  setCommandError(error: CommandError | null): void
}

type ControllerData = Omit<WorkspaceState, 'setMode' | 'setDockTab' | 'setDockOpen' | 'setLeftOpen' | 'setFocusMode' | 'setPaletteOpen' | 'setPanning' | 'setActivePageId' | 'setSelectedId' | 'setZoom' | 'setPreviewOpen' | 'setTool' | 'setViewportPreset' | 'requestInspectorFocus' | 'setCandidatePreview' | 'setRequestState' | 'setCommandError'>

export function createWorkspaceController(init: ControllerData): WorkspaceController {
  const listeners = new Set<() => void>()

  const set = (patch: Partial<WorkspaceState>): void => {
    state = { ...state, ...patch }
    listeners.forEach((cb) => cb())
  }

  const actions = {
    setMode: (mode: WorkspaceMode) => set({ mode }),
    setDockTab: (dockTab: DockTab) => set({ dockTab }),
    setDockOpen: (dockOpen: boolean) => set({ dockOpen }),
    setLeftOpen: (leftOpen: boolean) => set({ leftOpen }),
    setFocusMode: (focusMode: boolean) => set({ focusMode }),
    setPaletteOpen: (paletteOpen: boolean) => set({ paletteOpen }),
    setPanning: (panning: boolean) => set({ panning }),
    setActivePageId: (activePageId: PageId | null) => set({ activePageId }),
    setSelectedId: (selectedId: ElementId | null) => set({ selectedId }),
    setZoom: (zoom: number) => set({ zoom }),
    setPreviewOpen: (previewOpen: boolean) => set({ previewOpen }),
    setTool: (tool: WorkspaceTool) => set({ tool }),
    setViewportPreset: (viewportPreset: 'auto' | 390 | 768 | 1280) => set({ viewportPreset }),
    requestInspectorFocus: () => set({ inspectorFocusReq: state.inspectorFocusReq + 1 }),
    setCandidatePreview: (candidatePreview: CandidatePreview) => set({ candidatePreview }),
    setRequestState: (requestState: RequestState) => set({ requestState }),
    setCommandError: (commandError: CommandError | null) => set({ commandError }),
  }

  // The state object carries the (stable) action references so that
  // `const { mode, setMode } = useWorkspace()` keeps working.
  let state: WorkspaceState = { ...init, ...actions }

  return {
    getState: () => state,
    set,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    ...actions,
  }
}

const WorkspaceContext = React.createContext<WorkspaceController | null>(null)

/** The stable controller instance (actions only — no subscription). */
export function useControllerInstance(): WorkspaceController {
  const controller = React.useContext(WorkspaceContext)
  if (!controller) throw new Error('useControllerInstance must be used inside <WorkspaceControllerProvider>')
  return controller
}

/** Whole-state subscription. Re-renders on ANY controller change — use only
 * in components that genuinely depend on many fields; everything else should
 * use useWorkspaceSelector with a narrow selector. */
export function useWorkspace(): WorkspaceState {
  const controller = useControllerInstance()
  return React.useSyncExternalStore(controller.subscribe, controller.getState)
}

/** Narrow subscription: re-renders ONLY when the selected value changes
 * (Object.is). The selector MUST return a primitive or referentially stable
 * value — a fresh allocation is the PRE_UI_AUDIT C1 infinite-loop class. */
export function useWorkspaceSelector<T>(selector: (state: WorkspaceState) => T): T {
  const controller = useControllerInstance()
  return React.useSyncExternalStore(controller.subscribe, () => selector(controller.getState()))
}

/** Narrow store subscription for workspace components (contract §1.2). The
 * selector MUST return a primitive or referentially stable value. */
export function useControllerSlice<T>(
  store: QuilStore,
  selector: (state: ReturnType<QuilStore['getState']>) => T,
): T {
  return React.useSyncExternalStore(
    (cb) => store.subscribeSlice(selector, cb),
    () => selector(store.getState()),
  )
}

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = React.useState(
    () => typeof window !== 'undefined' && window.matchMedia(query).matches
  )
  React.useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setMatches(mql.matches)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [query])
  return matches
}

export function WorkspaceControllerProvider({
  store,
  readOnly = false,
  children,
}: {
  store: QuilStore
  readOnly?: boolean
  children: React.ReactNode
}): React.ReactElement {
  const narrow = useMediaQuery('(max-width: 1099px)')
  const compact = useMediaQuery('(max-width: 1280px)') // spec: at 1280px the dock is collapsed by default
  const phone = useMediaQuery('(max-width: 767px)') // <768: sheets + limited-support Design state
  const [controller] = React.useState(() =>
    createWorkspaceController({
      mode: 'design',
      dockTab: 'build',
      // Responsive defaults: dock collapsed ≤1280, left nav hidden <1100
      // where panels become overlays.
      dockOpen: false,
      leftOpen: true,
      focusMode: false,
      paletteOpen: false,
      panning: false,
      activePageId: null,
      selectedId: null,
      zoom: 100,
      previewOpen: false,
      tool: 'select',
      viewportPreset: 'auto',
      inspectorFocusReq: 0,
      candidatePreview: EMPTY_PREVIEW,
      requestState: IDLE_REQUEST,
      commandError: null,
      narrow,
      compact,
      phone,
      readOnly,
    })
  )

  // Keep the responsive flags in sync with the media queries. The actions on
  // the state object are stable, so this never invalidates snapshots.
  React.useEffect(() => {
    controller.set({ narrow, compact, phone, readOnly })
  }, [controller, narrow, compact, phone, readOnly])

  // Responsive defaults applied once on mount: dock collapsed ≤1280; below
  // 768 the pages drawer starts closed so the Design limited-support state
  // (or canvas) is the first thing on screen — browsing stays one tap away.
  React.useEffect(() => {
    if (compact) controller.setDockOpen(false)
    if (phone) controller.setLeftOpen(false)
  }, [controller]) // mount-time responsive default

  // Keep the active page valid when pages change (add/remove). Mirrors the
  // behaviour CanvasCol had, now owned by the controller so the active page
  // persists across mode switches.
  const pagesKey = useSyncExternalStorePages(store)
  React.useEffect(() => {
    const current = controller.getState().activePageId
    if (current && store.getState().pages.has(current)) return
    const first = [...store.getState().pages.keys()][0] ?? null
    controller.setActivePageId(first)
  }, [pagesKey, controller, store])

  // Keep the selection valid when the document changes.
  React.useEffect(() => {
    const current = controller.getState().selectedId
    if (current && !store.getState().nodes.has(current)) controller.setSelectedId(null)
  }, [pagesKey, controller, store])

  // Focus mode hides both side regions.
  React.useEffect(() => {
    if (controller.getState().focusMode) {
      controller.setLeftOpen(false)
      controller.setDockOpen(false)
    }
  }, [controller.getState().focusMode]) // focus toggles hide both regions

  // The context value is the STABLE controller instance — children re-render
  // only through their own useSyncExternalStore subscriptions, never because
  // the provider re-rendered.
  return <WorkspaceContext.Provider value={controller}>{children}</WorkspaceContext.Provider>
}

/** Pages-slice key: re-renders only when the page set changes. */
function useSyncExternalStorePages(store: QuilStore): string {
  const keyOf = (s: ReturnType<QuilStore['getState']>) => `${s.pages.size}:${[...s.pages.keys()].join(',')}`
  return React.useSyncExternalStore(
    (cb) => store.subscribeSlice(keyOf, cb),
    () => keyOf(store.getState())
  )
}
