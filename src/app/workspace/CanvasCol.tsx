// src/app/workspace/CanvasCol.tsx
// Region E — Canvas column (centre, flexible).
// Contains: screen tabs strip, zoom row, artboard card, floating tool strip.
// The screen list is a view of the document: pages come from the store,
// never hardcoded. Coverage is derived from sections/elements per page.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import type { ElementId, PageId, ProjectState } from '../../core'
import { CanvasCard } from './CanvasCard'
import { ZoomRow } from './ZoomRow'
import { ScreenTabs } from './ScreenTabs'
import { ToolStrip } from './ToolStrip'
import type { QuilStore } from '../store'
import { useWorkspace } from './controller'

export type ScreenCoverage = 'full' | 'half' | 'empty'

/** Coverage hint derived from the document: 0 sections = empty, then a
 * rough sections-vs-elements ratio. A hint for the tab dot, not a promise. */
function coverageOf(state: ProjectState, pageId: PageId): ScreenCoverage {
  const page = state.pages.get(pageId)
  if (!page || page.sectionIds.length === 0) return 'empty'
  const elementCount = page.sectionIds.reduce((acc, sectionId) => {
    const section = state.nodes.get(sectionId)
    return acc + (section ? 1 + section.childIds.length : 0)
  }, 0)
  return elementCount >= page.sectionIds.length * 3 ? 'full' : 'half'
}

export function CanvasCol({
  store,
  preview = false,
}: {
  store: QuilStore
  /** Read-only preview: resolved page only — no tool strip, no page switcher. */
  preview?: boolean
}): React.ReactElement {
  // Single owner: active page, selection, zoom and tool all come from the
  // workspace controller (Phase 4 fold — no local duplicates).
  const ws = useWorkspace()
  const { activePageId, selectedId, zoom } = ws
  const onScreenChange = ws.setActivePageId
  const pageStateKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => `${s.pages.size}:${[...s.pages.keys()].join(',')}`, cb),
    () => `${store.getState().pages.size}:${[...store.getState().pages.keys()].join(',')}`
  )
  void pageStateKey // forces re-render when pages change
  const pages = [...store.getState().pages.values()].map((page) => ({
    id: page.id,
    name: page.name,
    coverage: coverageOf(store.getState(), page.id),
  }))

  // Active-page validity is owned by the controller (one effect there;
  // a second copy here was a duplicate owner and is removed).

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        flexDirection: 'column',
      }}
    >
      {preview ? null : <ScreenTabs
        screens={pages}
        activeScreenId={activePageId}
        onScreenChange={(id) => onScreenChange((id as PageId) ?? null)}
      />}
      <ZoomRow zoom={zoom} onZoomChange={ws.setZoom} />
      <CanvasCard store={store} pageId={activePageId} selectedId={selectedId} onSelect={ws.setSelectedId} zoom={zoom} />
      {preview ? null : <ToolStrip store={store} pageId={activePageId} />}
    </div>
  )
}
