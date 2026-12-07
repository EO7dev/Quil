// src/app/workspace/LayersPanel.tsx
// Page outline: select and reorder siblings. Reordering is a move_element
// command through the command bus.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import type { DesignElement, ElementId, PageId, ProjectState } from '../../core'
import type { QuilStore } from '../../engine/store'
import { newCommandId } from '../../engine/command-id'
import { useWorkspace } from './controller'

function labelFor(node: DesignElement): string {
  const props = node.props as Record<string, unknown>
  for (const key of ['text', 'label', 'alt']) {
    const value = props[key]
    if (typeof value === 'string' && value.trim()) {
      return value.length > 32 ? `${value.slice(0, 32)}…` : value
    }
  }
  return node.kind
}

function flatten(state: ProjectState, ids: readonly ElementId[], depth = 0, out: { id: ElementId; depth: number }[] = []): { id: ElementId; depth: number }[] {
  for (const id of ids) {
    const node = state.nodes.get(id)
    if (!node) continue
    out.push({ id, depth })
    flatten(state, node.childIds, depth + 1, out)
  }
  return out
}

export function LayersPanel({
  store,
  pageId,
  selectedId,
  onSelect,
}: {
  store: QuilStore
  pageId: PageId | null
  selectedId: ElementId | null
  onSelect: (id: ElementId) => void
}): React.ReactElement {
  // Read-only tabs cannot mutate: reorder controls disable with a stated
  // reason (the controller carries the single-writer flag).
  let readOnly = false
  try {
    readOnly = useWorkspace().readOnly
  } catch {
    readOnly = !store.isLeader() && store.getLifecycle() === 'ready'
  }
  // The snapshot must be a value-stable primitive: `?? []` returns a fresh
  // array on every getSnapshot call, and React's useSyncExternalStore then
  // sees a "new" value each check and re-renders forever (max update depth).
  // A joined string is stable and changes exactly when the section list does.
  const sectionsKey = useSyncExternalStore(
    (cb) =>
      store.subscribeSlice(
        (s) => (pageId ? (s.pages.get(pageId)?.sectionIds ?? []).join('|') : ''),
        cb
      ),
    () =>
      pageId
        ? (store.getState().pages.get(pageId)?.sectionIds ?? []).join('|')
        : ''
  )
  void sectionsKey // forces re-render when the page's section list changes

  const page = pageId ? store.getState().pages.get(pageId) : undefined
  const rows = page ? flatten(store.getState(), page.sectionIds) : []

  const move = (id: ElementId, delta: -1 | 1): void => {
    if (readOnly) return
    const node = store.getState().nodes.get(id)
    if (!node) return
    const siblings = node.parentId ? store.getState().nodes.get(node.parentId)?.childIds : store.getState().pages.get(node.pageId)?.sectionIds
    if (!siblings) return
    const index = siblings.indexOf(id)
    const target = index + delta
    if (index < 0 || target < 0 || target >= siblings.length) return
    store.dispatch({
      type: 'move_element',
      commandId: newCommandId('move'),
      baseRev: store.getState().rev,
      elementId: id,
      newParentId: node.parentId,
      index: target,
    })
  }

  return (
    <div
      data-testid="layers-panel"
      style={{
        marginBottom: 'var(--space-2)',
        padding: 'var(--space-2)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-control)',
        background: 'var(--panel)',
      }}
    >
      <div style={{ fontSize: 'var(--type-data)', marginBottom: 'var(--space-1)' }}>Layers</div>
      {rows.length === 0 && (
        <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>No elements on this page</div>
      )}
      {rows.map((row) => {
        const node = store.getState().nodes.get(row.id)
        if (!node) return null
        const selected = row.id === selectedId
        return (
          <div
            key={String(row.id)}
            data-testid={`layer-row-${String(row.id)}`}
            style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', paddingLeft: row.depth * 12 }}
          >
            <button
              data-testid={`layer-select-${String(row.id)}`}
              aria-pressed={selected}
              onClick={() => onSelect(row.id)}
              style={{
                flex: 1,
                minHeight: 'var(--hit-area-standard)',
                textAlign: 'left',
                padding: '0 var(--space-1)',
                background: selected ? 'var(--selected)' : 'transparent',
                color: 'var(--text)',
                border: 'none',
                borderLeft: selected ? '2px solid var(--accent)' : '2px solid transparent',
                borderRadius: 'var(--radius-control)',
                fontSize: 'var(--type-data)',
                fontFamily: 'var(--font-sans)',
                cursor: 'pointer',
              }}
            >
              {labelFor(node)}
            </button>
            <button
              data-testid={`layer-up-${String(row.id)}`}
              aria-label={`Move ${node.kind} up`}
              disabled={readOnly}
              title={readOnly ? 'Read-only — another tab is editing this project' : 'Move this layer up among its siblings'}
              onClick={() => move(row.id, -1)}
              style={reorderButtonStyle(readOnly)}
            >
              ↑
            </button>
            <button
              data-testid={`layer-down-${String(row.id)}`}
              aria-label={`Move ${node.kind} down`}
              disabled={readOnly}
              title={readOnly ? 'Read-only — another tab is editing this project' : 'Move this layer down among its siblings'}
              onClick={() => move(row.id, 1)}
              style={reorderButtonStyle(readOnly)}
            >
              ↓
            </button>
          </div>
        )
      })}
    </div>
  )
}

/** Reorder button: disabled = solid --text-secondary + 1px dashed --border +
 * cursor not-allowed + reason on the title (contrast rule for disabled). */
function reorderButtonStyle(disabled: boolean): React.CSSProperties {
  return {
    minHeight: 'var(--hit-area-standard)',
    minWidth: 'var(--hit-area-standard)',
    background: disabled ? 'transparent' : 'var(--elevated)',
    color: disabled ? 'var(--text-secondary)' : 'var(--text)',
    border: disabled ? '1px dashed var(--border)' : '1px solid var(--border)',
    borderRadius: 'var(--radius-control)',
    cursor: disabled ? 'not-allowed' : 'pointer',
  }
}
