// src/app/workspace/controller.tsx
// Workspace controller (IMP-006): ONE owner for workspace UI state —
// mode (Blueprint | Design | Review), right-dock tab (Build | Inspect), dock
// and left-nav visibility, active page, selection, zoom and preview. This is
// UI state ONLY: it never duplicates or replaces project document state, which
// stays the sole source of truth in the QuilStore (AGENTS.md invariant 1).
// Selecting an element must not switch the user's dock tab while they are
// writing a prompt — so no component auto-switches dockTab; only the user does.
//
// Responsive defaults (03-WORKSPACE-SHELL-PLAN §6): at <1280px the inspector
// dock starts collapsed; below 1100px the left nav and dock become overlays,
// one at a time; below 768px the same overlay mechanism acts as the sheet
// surface for editing and browsing.

import * as React from 'react'
import type { ElementId, PageId } from '../../core'
import type { QuilStore } from '../store'

export type WorkspaceMode = 'blueprint' | 'design' | 'review'
export type DockTab = 'build' | 'inspect'

export interface WorkspaceControllerValue {
  mode: WorkspaceMode
  setMode: (mode: WorkspaceMode) => void
  dockTab: DockTab
  setDockTab: (tab: DockTab) => void
  dockOpen: boolean
  setDockOpen: (open: boolean) => void
  leftOpen: boolean
  setLeftOpen: (open: boolean) => void
  focusMode: boolean
  setFocusMode: (on: boolean) => void
  activePageId: PageId | null
  setActivePageId: (id: PageId | null) => void
  selectedId: ElementId | null
  setSelectedId: (id: ElementId | null) => void
  zoom: number
  setZoom: (zoom: number) => void
  previewOpen: boolean
  setPreviewOpen: (open: boolean) => void
  narrow: boolean // <1100px — panels are overlays
  compact: boolean // <1280px — Preview hidden first (header collapse order)
  readOnly: boolean // another tab owns the write lock
}

const WorkspaceContext = React.createContext<WorkspaceControllerValue | null>(null)

export function useWorkspace(): WorkspaceControllerValue {
  const value = React.useContext(WorkspaceContext)
  if (!value) throw new Error('useWorkspace must be used inside <WorkspaceControllerProvider>')
  return value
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
  const [mode, setMode] = React.useState<WorkspaceMode>('design')
  const [dockTab, setDockTab] = React.useState<DockTab>('build')
  // Responsive defaults: dock collapsed <1280 (inspector collapsed by default),
  // left nav hidden <1100 where panels become overlays.
  const [dockOpen, setDockOpen] = React.useState(!compact)
  const [leftOpen, setLeftOpen] = React.useState(!narrow)
  const [focusMode, setFocusMode] = React.useState(false)
  const [activePageId, setActivePageId] = React.useState<PageId | null>(null)
  const [selectedId, setSelectedId] = React.useState<ElementId | null>(null)
  const [zoom, setZoom] = React.useState(100)
  const [previewOpen, setPreviewOpen] = React.useState(false)

  // Keep the active page valid when pages change (add/remove). Mirrors the
  // behaviour CanvasCol had, now owned by the controller so the active page
  // persists across mode switches.
  const pagesKey = useSyncExternalStorePages(store)
  React.useEffect(() => {
    if (activePageId && store.getState().pages.has(activePageId)) return
    const first = [...store.getState().pages.keys()][0] ?? null
    setActivePageId(first)
  }, [pagesKey, activePageId, store])

  // Keep the selection valid when the document changes.
  React.useEffect(() => {
    if (selectedId && !store.getState().nodes.has(selectedId)) setSelectedId(null)
  }, [pagesKey, selectedId, store])

  // Focus mode hides both side regions.
  React.useEffect(() => {
    if (focusMode) {
      setLeftOpen(false)
      setDockOpen(false)
    }
  }, [focusMode])

  const value = React.useMemo<WorkspaceControllerValue>(
    () => ({
      mode,
      setMode,
      dockTab,
      setDockTab,
      dockOpen,
      setDockOpen,
      leftOpen,
      setLeftOpen,
      focusMode,
      setFocusMode,
      activePageId,
      setActivePageId,
      selectedId,
      setSelectedId,
      zoom,
      setZoom,
      previewOpen,
      setPreviewOpen,
      narrow,
      compact,
      readOnly,
    }),
    [mode, dockTab, dockOpen, leftOpen, focusMode, activePageId, selectedId, zoom, previewOpen, narrow, compact, readOnly]
  )

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
}

/** Pages-slice key: re-renders only when the page set changes. */
function useSyncExternalStorePages(store: QuilStore): string {
  const keyOf = (s: ReturnType<QuilStore['getState']>) => `${s.pages.size}:${[...s.pages.keys()].join(',')}`
  return React.useSyncExternalStore(
    (cb) => store.subscribeSlice(keyOf, cb),
    () => keyOf(store.getState())
  )
}
