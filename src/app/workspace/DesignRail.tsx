// src/app/workspace/DesignRail.tsx
// Design rail (right panel): layer tree + inspector for one selected element.
// pageId / selectedId / onSelect come from Shell so selection is coordinated
// with the canvas; nothing here mutates state directly — every change is a
// command dispatched through the store.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import type { ElementId, PageId } from '../../core'
import type { QuilStore } from '../store'
import { LayersPanel } from './LayersPanel'
import { Inspector } from './Inspector'

export function DesignRail({
  store,
  pageId,
  selectedId,
  onSelect,
}: {
  store: QuilStore
  pageId: PageId | null
  selectedId: ElementId | null
  onSelect: (id: ElementId | null) => void
}): React.ReactElement {
  const pageName = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => pageId ? s.pages.get(pageId)?.name ?? '' : '', cb),
    () => pageId ? store.getState().pages.get(pageId)?.name ?? '' : ''
  )

  return (
    <aside style={{ width: '100%', background: 'var(--panel)', borderLeft: 'var(--border-width) solid var(--border)', display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: 'var(--space-3) var(--space-4)', borderBottom: 'var(--border-width) solid var(--border)', background: 'var(--elevated)', minHeight: 'var(--hit-area-standard)' }}>
        <button onClick={() => {}} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 'var(--type-control)', fontFamily: 'var(--font-sans)', fontWeight: 'var(--weight-control)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', cursor: 'pointer' }}>
          <span>Design tree</span>
        </button>
        {pageName && <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{pageName}</span>}
      </header>
      <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: '0 0 40%', minHeight: 0, overflowY: 'auto' }}>
          <LayersPanel store={store} pageId={pageId} selectedId={selectedId} onSelect={onSelect} />
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {selectedId ? <Inspector store={store} elementId={selectedId} /> : (
            <div style={{ padding: 'var(--space-4)', color: 'var(--text-muted)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', height: '100%', minHeight: 0 }}>
              <span>No element selected</span>
              <span>Screen: {pageName ?? '—'}</span>
              <span>Click an element on canvas or in the tree</span>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
