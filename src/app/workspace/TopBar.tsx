// src/app/workspace/TopBar.tsx
// Region A — App header (CMP-002). 52px, in grid flow (not fixed over content).
// Contains: project menu (links to Projects/Settings — no fake rename, DEF-016),
// the Blueprint|Design|Review mode switch (CMP-003), the live save state with
// text semantics (never colour-only), Undo/Redo (real command-bus dispatches)
// and Preview (a real read-only canvas preview toggle). Icons are Lucide.
// Never selection-dependent.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, Maximize2, Minimize2, Redo2, Settings, Undo2 } from 'lucide-react'
import { Button } from '../../ui/primitives/Button'
import { Toast } from '../../ui/primitives/Toast'
import { newCommandId } from '../command-id'
import type { QuilStore } from '../store'
import { useWorkspace, type WorkspaceMode } from './controller'

const MODES: { id: WorkspaceMode; label: string }[] = [
  { id: 'blueprint', label: 'Blueprint' },
  { id: 'design', label: 'Design' },
  { id: 'review', label: 'Review' },
]

export function TopBar({ store }: { store: QuilStore }): React.ReactElement {
  const { mode, setMode, previewOpen, setPreviewOpen, focusMode, setFocusMode } = useWorkspace()
  const projectName = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => s.name, cb),
    () => store.getState().name || 'Untitled Project'
  )
  const [saveStatus, setSaveStatus] = React.useState(store.getSaveStatus())
  const [toastOpen, setToastOpen] = React.useState(false)
  const [menuOpen, setMenuOpen] = React.useState(false)
  const menuRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    return store.onSaveStatus((status) => {
      setSaveStatus(status)
      if (status === 'error') setToastOpen(true)
    })
  }, [store])

  React.useEffect(() => {
    if (!menuOpen) return
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDocClick)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const handleUndo = () => {
    store.dispatch({ type: 'undo', commandId: newCommandId('undo') as never })
  }
  const handleRedo = () => {
    store.dispatch({ type: 'redo', commandId: newCommandId('redo') as never })
  }

  const statusText = {
    saved: 'Saved',
    saving: 'Saving…',
    unsaved: 'Unsaved changes',
    error: 'Save failed — retrying',
  }[saveStatus] ?? 'Saved'

  const statusIcon = {
    saved: 'var(--success)',
    saving: 'var(--accent)',
    unsaved: 'var(--warning)',
    error: 'var(--danger)',
  }[saveStatus] ?? 'var(--success)'

  const iconBtn = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 'var(--hit-area-standard)',
    minWidth: 'var(--hit-area-standard)',
    background: 'var(--panel)',
    color: 'var(--text)',
    border: 'var(--border-width) solid var(--border)',
    borderRadius: 'var(--radius-control)',
    cursor: 'pointer',
  } as const

  return (
    <header
      data-testid="workspace-header"
      className="quil-appheader"
      style={{
        minHeight: 'var(--header-h)',
        background: 'var(--shell)',
        borderBottom: 'var(--border-width) solid var(--separator)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 var(--space-4)',
        zIndex: 'var(--z-header)',
        gap: 'var(--space-4)',
        position: 'relative',
      }}
    >
      {/* Left: wordmark + project menu */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
        <Link to="/" style={{ textDecoration: 'none', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-title)', color: 'var(--text)', letterSpacing: '-0.02em' }}>
          Quil
        </Link>
        <div ref={menuRef} style={{ position: 'relative', minWidth: 0 }}>
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-1)',
              minHeight: 'var(--hit-area-standard)',
              padding: '0 var(--space-2)',
              borderRadius: 'var(--radius-control)',
              border: 'var(--border-width) solid var(--border)',
              background: 'var(--panel)',
              color: 'var(--text)',
              fontSize: 'var(--type-control)',
              fontWeight: 'var(--weight-control)',
              cursor: 'pointer',
              maxWidth: 220,
            }}
          >
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{projectName}</span>
            <ChevronDown size={14} strokeWidth={1.5} aria-hidden="true" />
          </button>
          {menuOpen && (
            <div
              role="menu"
              aria-label="Project menu"
              style={{
                position: 'absolute',
                top: 'calc(100% + var(--space-1))',
                left: 0,
                minWidth: 180,
                background: 'var(--elevated)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-dialog)',
                boxShadow: 'var(--shadow-2)',
                padding: 'var(--space-1)',
                zIndex: 'var(--z-popover)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-1)',
              }}
            >
              <Link to="/projects" role="menuitem" onClick={() => setMenuOpen(false)} style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontSize: 'var(--type-control)', textDecoration: 'none' }}>
                All projects
              </Link>
              <Link to="/settings" role="menuitem" onClick={() => setMenuOpen(false)} style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontSize: 'var(--type-control)', textDecoration: 'none' }}>
                Settings
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Centre: mode switch (Blueprint | Design | Review) */}
      <div
        role="radiogroup"
        aria-label="Workspace mode"
        style={{
          display: 'flex',
          gap: 'var(--space-1)',
          background: 'var(--panel)',
          border: 'var(--border-width) solid var(--border)',
          borderRadius: 'var(--radius-control)',
          padding: 'var(--space-1)',
        }}
      >
        {MODES.map((m) => {
          const active = mode === m.id
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={active}
              data-testid={`mode-${m.id}`}
              onClick={() => {
                setMode(m.id)
                if (previewOpen) setPreviewOpen(false)
              }}
              style={{
                minHeight: 'var(--hit-area)',
                padding: '0 var(--space-3)',
                background: active ? 'var(--selected)' : 'transparent',
                color: active ? 'var(--text)' : 'var(--text-secondary)',
                border: active ? 'var(--border-width) solid var(--accent)' : 'var(--border-width) solid transparent',
                borderRadius: 'calc(var(--radius-control) - 2px)',
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--type-control)',
                fontWeight: 'var(--weight-control)',
                cursor: 'pointer',
              }}
            >
              {m.label}
            </button>
          )
        })}
      </div>

      {/* Right: save state, undo/redo, focus, preview, settings */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <div
          data-testid="save-state"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            padding: '0 var(--space-2)',
            minHeight: 'var(--hit-area-standard)',
            background: 'var(--panel)',
            border: 'var(--border-width) solid var(--border)',
            borderRadius: 'var(--radius-control)',
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-mono)',
            color: 'var(--text-secondary)',
          }}
        >
          <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: statusIcon, display: 'inline-block' }} />
          <span>{statusText}</span>
        </div>
        <button type="button" onClick={handleUndo} title="Undo (Z)" aria-label="Undo" style={iconBtn}>
          <Undo2 size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button type="button" onClick={handleRedo} title="Redo (Shift+Z)" aria-label="Redo" style={iconBtn}>
          <Redo2 size={16} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setFocusMode(!focusMode)}
          title={focusMode ? 'Exit focus mode' : 'Focus mode — hide side panels'}
          aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
          aria-pressed={focusMode}
          style={{ ...iconBtn, background: focusMode ? 'var(--selected)' : 'var(--panel)' }}
        >
          {focusMode ? <Minimize2 size={16} strokeWidth={1.5} aria-hidden="true" /> : <Maximize2 size={16} strokeWidth={1.5} aria-hidden="true" />}
        </button>
        <Button
          variant="accent"
          isPressed={previewOpen}
          onClick={() => setPreviewOpen(!previewOpen)}
          aria-label={previewOpen ? 'Exit preview' : 'Preview the current page read-only'}
        >
          {previewOpen ? 'Exit preview' : 'Preview'}
        </Button>
        <Link
          to="/settings"
          aria-label="Settings"
          title="Settings"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', color: 'var(--text)' }}
        >
          <Settings size={16} strokeWidth={1.5} aria-hidden="true" />
        </Link>
      </div>
      {toastOpen && (
        <Toast
          open={toastOpen}
          message={saveStatus === 'error' ? 'Save failed — retrying' : 'Saving…'}
          onClose={() => setToastOpen(false)}
        />
      )}
    </header>
  )
}
