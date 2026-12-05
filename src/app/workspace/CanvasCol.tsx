// src/app/workspace/CanvasCol.tsx
// Region E — Canvas column (centre, flexible).
// Contains: zoom row, artboard card, floating tool strip. Page switching
// moved to the left-nav Pages list (Phase 5): the centre never duplicates
// navigation.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import type { ElementId } from '../../core'
import { CanvasCard } from './CanvasCard'
import { ZoomRow } from './ZoomRow'
import { ToolStrip } from './ToolStrip'
import type { QuilStore } from '../store'
import { useWorkspace } from './controller'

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
      <ZoomRow zoom={zoom} onZoomChange={ws.setZoom} />
      <CanvasCard store={store} pageId={activePageId} selectedId={selectedId} onSelect={ws.setSelectedId} zoom={zoom} />
      {preview ? null : <ToolStrip store={store} pageId={activePageId} />}
    </div>
  )
}
