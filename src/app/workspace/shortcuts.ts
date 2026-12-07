// src/app/workspace/shortcuts.ts
// Keyboard completion (IMP-023 / INT-008): ONE listener set for the whole
// workspace, driven by src/app/keymap.ts. Shortcuts are ignored while typing
// in editable fields (F-04 guard, preserved). Escape ordering: close palette
// → cancel ephemeral pan → (Shell effect closes overlays / focus mode) →
// deselect. Delete carries safeguards: an element with children or approved
// rules asks first; cancel mutates nothing.
//
// `enabled` carries the production guard (lifecycle ready, leader, not
// read-only) so the hook itself stays testable against a plain store.

import * as React from 'react'
import type { ElementId } from '../../core'
import type { QuilStore } from '../../engine/store'
import { newCommandId } from '../../engine/command-id'
import { matchKeymap } from '../keymap'
import { useWorkspace } from './controller'

export interface ShortcutsResult {
  /** Element awaiting delete confirmation (safeguard dialog), if any. */
  deleteCandidate: ElementId | null
  confirmDelete: () => void
  cancelDelete: () => void
}

const EDITABLE = (target: EventTarget | null): boolean =>
  target instanceof HTMLInputElement ||
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLElement && target.isContentEditable)

export function useWorkspaceShortcuts({ store, enabled }: { store: QuilStore; enabled: boolean }): ShortcutsResult {
  const ws = useWorkspace()
  const [deleteCandidate, setDeleteCandidate] = React.useState<ElementId | null>(null)

  React.useEffect(() => {
    if (!enabled) return
    const onKey = (e: KeyboardEvent): void => {
      if (EDITABLE(e.target)) return
      // Cmd/Ctrl+K works even while other state is active: it toggles the palette.
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        ws.setPaletteOpen(!ws.paletteOpen)
        return
      }
      // Space: temporary pan while held (ephemeral, restored on release).
      if (e.key === ' ' && !ws.paletteOpen) {
        e.preventDefault()
        if (!ws.panning) ws.setPanning(true)
        return
      }
      if (e.key === 'Escape') {
        if (ws.paletteOpen) {
          e.preventDefault()
          ws.setPaletteOpen(false)
          return
        }
        if (ws.panning) {
          e.preventDefault()
          ws.setPanning(false)
          return
        }
        // Overlays and focus mode are handled by Shell's own Escape effect;
        // deselect only when nothing else claims the key first. The overlay
        // computation mirrors Shell's (narrow → overlays; compact → dock drawer).
        const overlay = ws.narrow
        const dockAsOverlay = !overlay && ws.compact
        const overlayOpen = (overlay && (ws.leftOpen || ws.dockOpen)) || (dockAsOverlay && ws.dockOpen)
        if (overlayOpen || ws.focusMode) return
        if (ws.selectedId) {
          e.preventDefault()
          ws.setSelectedId(null)
        }
        return
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (ws.paletteOpen) return
        const id = ws.selectedId
        if (!id) return
        e.preventDefault()
        const state = store.getState()
        const node = state.nodes.get(id)
        if (!node) return
        const guarded =
          node.childIds.length > 0 ||
          [...state.decisions.values()].some(
            (d) => d.status === 'approved' && d.scope.kind === 'instance' && d.scope.elementId === id
          )
        if (guarded) {
          setDeleteCandidate(id) // confirm dialog; cancel mutates nothing
        } else {
          const result = store.dispatch({
            type: 'remove_element',
            commandId: newCommandId('delete') as never,
            baseRev: state.rev,
            elementId: id,
          })
          if (!result.ok) ws.setCommandError(result.error)
          ws.setSelectedId(null)
        }
        return
      }
      // Remaining map bindings: V/H (clear ephemeral + selection), '/' insert,
      // Z undo, Shift+Z redo. The keymap is the single source of bindings.
      const entry = matchKeymap(e)
      if (!entry) return
      e.preventDefault()
      const state = store.getState()
      if (entry.id === 'undo') {
        const result = store.dispatch({ type: 'undo', commandId: newCommandId('undo') as never })
        if (!result.ok) ws.setCommandError(result.error)
      } else if (entry.id === 'redo') {
        const result = store.dispatch({ type: 'redo', commandId: newCommandId('redo') as never })
        if (!result.ok) ws.setCommandError(result.error)
      } else if (entry.id === 'select-tool' || entry.id === 'hand-tool') {
        ws.setSelectedId(null)
      } else if (entry.id === 'insert-text') {
        const pageId = ws.activePageId ?? [...state.pages.keys()][0] ?? null
        const parent = pageId ? state.pages.get(pageId)?.sectionIds[0] : undefined
        if (!pageId || !parent) return
        const result = store.dispatch({
          type: 'add_element',
          commandId: newCommandId('add') as never,
          baseRev: state.rev,
          elementId: newCommandId('el') as never,
          parentId: parent,
          kind: 'text',
          props: { text: 'Text element' },
        })
        if (!result.ok) ws.setCommandError(result.error)
      }
    }
    const onKeyUp = (e: KeyboardEvent): void => {
      if (e.key === ' ' && ws.panning) ws.setPanning(false)
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [store, ws, enabled])

  const confirmDelete = React.useCallback(() => {
    const id = deleteCandidate
    setDeleteCandidate(null)
    if (!id) return
    const state = store.getState()
    const result = store.dispatch({
      type: 'remove_element',
      commandId: newCommandId('delete-confirm') as never,
      baseRev: state.rev,
      elementId: id,
    })
    if (!result.ok) ws.setCommandError(result.error)
    ws.setSelectedId(null)
  }, [deleteCandidate, store, ws])

  const cancelDelete = React.useCallback(() => setDeleteCandidate(null), [])

  return { deleteCandidate, confirmDelete, cancelDelete }
}
