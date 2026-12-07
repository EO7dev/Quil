// src/app/workspace/CommandPalette.tsx
// CMP-044 — the command palette (IMP-023). Opened with Cmd/Ctrl+K (KEYMAP
// 'palette'). Every entry runs a real command or navigation (S4/DEC-005):
// entries map 1:1 to controller actions, store commands or routes, and an
// entry whose precondition does not hold simply does not exist in the list —
// no decorative or disabled-fake items. Each entry shows its shortcut from
// the committed keymap (docs/KEYMAP.md, generated from src/app/keymap.ts).

import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { Command } from 'cmdk'
import { LayoutGrid, MousePointer2, GitCompare, ListChecks, Eye, Undo2, Redo2, Plus, Settings, ZoomIn, ZoomOut, Maximize2, PanelLeft, PanelRight } from 'lucide-react'
import type { QuilStore } from '../../engine/store'
import { newCommandId } from '../../engine/command-id'
import { useWorkspace } from './controller'
import { KEYMAP } from '../keymap'

/** Shortcut text for a keymap id ('' when the command has no binding). */
function shortcutFor(id: string): string {
  return KEYMAP.find((e) => e.id === id)?.keys ?? ''
}

interface PaletteEntry {
  id: string
  label: string
  icon: React.ReactNode
  /** Runs the real command/navigation; the palette closes afterwards. */
  run: () => void
}

/** Build the entry list from what is actually possible right now. Hooks live
 * in the component; this is a pure builder over (store, ws, navigate, run). */
function buildEntries(
  store: QuilStore,
  ws: ReturnType<typeof useWorkspace>,
  navigate: (path: string) => void,
  run: (fn: () => void) => void
): PaletteEntry[] {
  const state = store.getState()
  const entries: PaletteEntry[] = [
    { id: 'mode-blueprint', label: 'Go to Blueprint', icon: <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setMode('blueprint')) },
    { id: 'mode-design', label: 'Go to Design', icon: <MousePointer2 size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setMode('design')) },
    { id: 'mode-review', label: 'Go to Review', icon: <GitCompare size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setMode('review')) },
    { id: 'mode-rules', label: 'Go to Rules', icon: <ListChecks size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setMode('rules')) },
    { id: 'preview', label: ws.previewOpen ? 'Close preview' : 'Open preview', icon: <Eye size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setPreviewOpen(!ws.previewOpen)) },
    { id: 'undo', label: 'Undo', icon: <Undo2 size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => { store.dispatch({ type: 'undo', commandId: newCommandId('undo') as never }) }) },
    { id: 'redo', label: 'Redo', icon: <Redo2 size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => { store.dispatch({ type: 'redo', commandId: newCommandId('redo') as never }) }) },
    { id: 'zoom-in', label: 'Zoom in', icon: <ZoomIn size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setZoom(Math.min(200, ws.zoom + 10))) },
    { id: 'zoom-out', label: 'Zoom out', icon: <ZoomOut size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setZoom(Math.max(50, ws.zoom - 10))) },
    { id: 'zoom-reset', label: 'Reset zoom', icon: <Maximize2 size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setZoom(100)) },
    { id: 'toggle-left', label: ws.leftOpen ? 'Hide page navigation' : 'Show page navigation', icon: <PanelLeft size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setLeftOpen(!ws.leftOpen)) },
    { id: 'toggle-dock', label: ws.dockOpen ? 'Hide tools dock' : 'Show tools dock', icon: <PanelRight size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => ws.setDockOpen(!ws.dockOpen)) },
    { id: 'settings', label: 'Open settings', icon: <Settings size={14} strokeWidth={1.75} aria-hidden="true" />, run: () => run(() => navigate('/settings')) },
  ]
  // Real command with a precondition: adding a page exists only when the
  // document is editable (leader) — the entry is absent otherwise (DEC-005).
  if (store.isLeader()) {
    entries.push({
      id: 'add-page',
      label: 'Add page',
      icon: <Plus size={14} strokeWidth={1.75} aria-hidden="true" />,
      run: () => run(() => {
        const name = `Page ${state.pages.size + 1}`
        store.dispatch({
          type: 'add_page', commandId: newCommandId('add-page') as never,
          baseRev: store.getState().rev,
          pageId: `page-user-${state.pages.size + 1}` as never,
          name,
        })
      }),
    })
  }
  // Page navigation: one entry per existing page.
  for (const page of state.pages.values()) {
    entries.push({
      id: `go-page-${page.id}`,
      label: `Go to page: ${page.name}`,
      icon: <LayoutGrid size={14} strokeWidth={1.75} aria-hidden="true" />,
      run: () => run(() => { ws.setActivePageId(page.id); ws.setMode('design') }),
    })
  }
  return entries
}

export function CommandPalette({ store, onClose }: { store: QuilStore; onClose: () => void }): React.ReactElement {
  const ws = useWorkspace()
  const navigate = useNavigate()
  // Entries are rebuilt per open render — run() wraps each command so the
  // palette closes after running (dialog semantics: Esc = cancel, run = commit+close).
  const run = React.useCallback((fn: () => void) => {
    fn()
    onClose()
  }, [onClose])

  const entries = buildEntries(store, ws, navigate, run)

  return (
    <div
      data-testid="command-palette"
      role="dialog"
      aria-label="Command palette"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: 'var(--space-8)',
        background: 'var(--backdrop)',
        zIndex: 'var(--z-modal)',
      }}
    >
      <Command
        loop
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(520px, calc(100% - 2 * var(--space-4)))',
          maxHeight: '60%',
          overflowY: 'auto',
          background: 'var(--panel)',
          border: 'var(--border-width) solid var(--border)',
          borderRadius: 'var(--radius-dialog)',
          padding: 'var(--space-2)',
        }}
      >
        <Command.Input
          data-testid="palette-input"
          placeholder="Type a command…"
          style={{
            width: '100%',
            minHeight: 'var(--hit-area-standard)',
            background: 'var(--elevated)',
            border: 'var(--border-width) solid var(--border)',
            borderRadius: 'var(--radius-control)',
            color: 'var(--text)',
            padding: '0 var(--space-2)',
            fontFamily: 'var(--font-sans)',
            fontSize: 'var(--type-body)',
          }}
        />
        <Command.Empty style={{ padding: 'var(--space-3)', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          No matching command.
        </Command.Empty>
        <Command.List>
          {entries.map((entry) => (
            <Command.Item
              key={entry.id}
              value={entry.label}
              onSelect={() => entry.run()}
              data-testid={`palette-item-${entry.id}`}
              data-shortcut={shortcutFor(entry.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-2)',
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-2)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text)',
                fontSize: 'var(--type-body)',
                cursor: 'pointer',
              }}
            >
              {entry.icon}
              <span style={{ flex: 1 }}>{entry.label}</span>
              {shortcutFor(entry.id) && (
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                  {shortcutFor(entry.id)}
                </span>
              )}
            </Command.Item>
          ))}
        </Command.List>
      </Command>
    </div>
  )
}
