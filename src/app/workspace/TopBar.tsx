import {PackageExport} from './PackageExport'
// src/app/workspace/TopBar.tsx — decomposed (Phase 3 / CMP-002..006)
// Region A — App header: 52px, in grid flow (NOT fixed over content).
// Parts, each exported for direct composition and testing:
//   ProjectMenu      — wordmark + project dropdown (only real destinations:
//                      All projects, Settings; no rename command → no rename
//                      item, DEF-016; no export — unsupported)
//   ModeSwitch       — Blueprint | Design | Review, wired to the controller
//   SaveStateChip    — icon + text, from the repository ONLY (store.onSaveStatus)
//   UndoRedoControls — enabled/disabled from the REAL undo/redo stacks; when
//                      disabled, the reason is stated (DEC-019)
//   Preview          — real read-only canvas preview toggle (implemented)
// Collapse order under narrow widths (03-WORKSPACE-SHELL-PLAN §3.3):
//   Preview → undo/redo → project name (truncates). Never horizontal scroll.
// Icons are Lucide via the typed Icon wrapper. No raw values.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { CloudStatus } from './CloudStatus'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, Maximize2, PanelLeft } from 'lucide-react'
import { Button } from '../../ui/primitives/Button'
import { Icon } from '../../ui/Icon'
import { Toast } from '../../ui/primitives/Toast'
import {
  exportReact,
  newCommandId,
  type QuilStore,
} from '../../engine'
import { useWorkspace, type WorkspaceMode, useWorkspaceSelector } from './controller'

const MODES: { id: WorkspaceMode; label: string }[] = [
  { id: 'blueprint', label: 'Blueprint' },
  { id: 'design', label: 'Design' },
  { id: 'review', label: 'Review' },
]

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

/** CMP-004 — project dropdown. Only destinations that really exist. */
function useSavedNavigation(store: QuilStore) {
  const navigate = useNavigate()
  return (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    const path = event.currentTarget.pathname
    void store.drain().then(() => { navigate(path, path === '/settings'
      ? { state: { from: '/p/' + store.getState().projectId } } : {}) })
      .catch(() => { /* stay mounted for the save chip's retry action */ })
  }
}

export function ProjectMenu({ store }: { store: QuilStore }): React.ReactElement {
  let phone = false
  try {
    phone = useWorkspaceSelector((st) => st.phone)
  } catch {
    phone = false
  }
  const leave = useSavedNavigation(store)
  const [exportError, setExportError] = React.useState('')
  const download = () => {
    const result = exportReact(store.getState())
    if (!result.ok) { setExportError(result.error); return }
    setExportError('')
    let url: string | undefined
    try {
      url = URL.createObjectURL(new Blob([result.source], { type: 'text/plain;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'Quil.tsx'
      link.click()
    } catch {
      if (url) URL.revokeObjectURL(url)
      setExportError('Could not start the download. Check browser download permissions and retry.')
      return
    }
    const started = url
    window.setTimeout(() => { URL.revokeObjectURL(started) }, 1000)
  }
  const projectName = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => s.name, cb),
    () => store.getState().name || 'Untitled Project'
  )
  const [menuOpen, setMenuOpen] = React.useState(false)
  const menuRef = React.useRef<HTMLDivElement | null>(null)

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

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', minWidth: 0 }}>
      <Link to="/" onClick={leave} style={{ textDecoration: 'none', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-title)', color: 'var(--text)', letterSpacing: '-0.02em' }}>
        Quil
      </Link>
      <div ref={menuRef} style={{ position: 'relative', minWidth: 0, display: phone ? 'none' : undefined }}>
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
              padding: 'var(--space-1)',
              zIndex: 'var(--z-popover)',
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-1)',
            }}
          >
            <button role="menuitem" onClick={download}>Export React</button>
            {exportError && <span role="alert">{exportError}</span>}
            <PackageExport store={store}/>
            <Link to="/projects" role="menuitem" onClick={leave} style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontSize: 'var(--type-control)', textDecoration: 'none' }}>
              All projects
            </Link>
            <Link to="/settings" state={{ from: '/p/' + store.getState().projectId }} role="menuitem" onClick={leave} style={{ padding: 'var(--space-2) var(--space-3)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontSize: 'var(--type-control)', textDecoration: 'none' }}>
              Settings
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

/** CMP-003 — mode switch, wired through the single workspace controller. */
export function ModeSwitch(): React.ReactElement {
  const { mode, setMode, previewOpen, setPreviewOpen, phone } = useWorkspace()
  return (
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
        flexShrink: 1,
        minWidth: 0,
        overflow: 'hidden',
      }}
    >
      {MODES.map((m) => {
        void phone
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
              minHeight: phone ? 'var(--hit-area-touch)' : 'var(--hit-area)',
              padding: phone ? '0 var(--space-2)' : '0 var(--space-3)',
              background: active ? 'var(--selected)' : 'transparent',
              color: active ? 'var(--text)' : 'var(--text-secondary)',
              border: active ? 'var(--border-width) solid var(--accent)' : 'var(--border-width) solid transparent',
              borderRadius: 'calc(var(--radius-control) - 2px)',
              fontFamily: 'var(--font-sans)',
              fontSize: phone ? 'var(--type-data)' : 'var(--type-control)',
              fontWeight: 'var(--weight-control)',
              cursor: 'pointer',
              flexShrink: 1,
              minWidth: 0,
            }}
          >
            {m.label}
          </button>
        )
      })}
    </div>
  )
}

/** CMP-005 — save state chip. Source: the repository, never UI tracking. */
const CHIP_STATUS = {
  saved: { icon: 'saved', text: 'Saved' },
  saving: { icon: 'saving', text: 'Saving…' },
  unsaved: { icon: 'unsaved', text: 'Unsaved changes' },
  error: { icon: 'error', text: 'Save failed' },
} as const

export function SaveStateChip({ store }: { store: QuilStore }): React.ReactElement {
  const [saveStatus, setSaveStatus] = React.useState(store.getSaveStatus())
  const [toastOpen, setToastOpen] = React.useState(false)

  React.useEffect(() => {
    return store.onSaveStatus((status) => {
      setSaveStatus(status)
      if (status === 'error') setToastOpen(true)
    })
  }, [store])

  const meta = CHIP_STATUS[saveStatus]

  return (
    <>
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
        {/* Status icon + text — never colour alone (WSL-05/07 class). */}
        <Icon name={meta.icon} dense={true} data-testid={`chip-icon-${meta.icon}`} />
        <span aria-live="polite">{meta.text}</span>
        {saveStatus === 'error' && <button onClick={() => void store.drain().catch(() => { setToastOpen(true) })}>Retry save</button>}
      </div>
      {toastOpen && (
        <Toast
          open={toastOpen}
          message={saveStatus === 'error' ? 'Save failed' : 'Saving…'}
          onClose={() => setToastOpen(false)}
        />
      )}
    </>
  )
}

/** CMP-006 — undo/redo. Enabled from the REAL history stacks (F-07); when
 * disabled, the reason is stated via title + describedby (DEC-019). */
export function UndoRedoControls({ store }: { store: QuilStore }): React.ReactElement {
  const { setCommandError } = useWorkspace()
  // History slice: string is Object.is-stable across renders.
  const histKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => `${s.undoStack.length}:${s.redoStack.length}`, cb),
    () => `${store.getState().undoStack.length}:${store.getState().redoStack.length}`
  )
  const [undoDepth, redoDepth] = histKey.split(':').map((n) => parseInt(n, 10))
  const canUndo = (undoDepth ?? 0) > 0
  const canRedo = (redoDepth ?? 0) > 0

  const dispatch = (type: 'undo' | 'redo') => {
    const result = store.dispatch({ type, commandId: newCommandId(type) as never })
    if (!result.ok) {
      // e.g. EMPTY_HISTORY / EMPTY_REDO lost in a race — visible, with remedy.
      setCommandError(result.error)
    }
  }

  return (
    <>
      <Button
        variant="secondary"
        isDisabled={!canUndo}
        reason={canUndo ? undefined : 'Nothing to undo yet'}
        onClick={() => dispatch('undo')}
        aria-label="Undo"
        title={canUndo ? 'Undo (Z)' : 'Undo — nothing to undo yet'}
        style={{ minWidth: 'var(--hit-area-standard)', padding: 0 }}
      >
        <Icon name="undo" />
      </Button>
      <Button
        variant="secondary"
        isDisabled={!canRedo}
        reason={canRedo ? undefined : 'Nothing to redo yet'}
        onClick={() => dispatch('redo')}
        aria-label="Redo"
        title={canRedo ? 'Redo (Shift+Z)' : 'Redo — nothing to redo yet'}
        style={{ minWidth: 'var(--hit-area-standard)', padding: 0 }}
      >
        <Icon name="redo" />
      </Button>
    </>
  )
}

/** AppHeader (CMP-002): composition of the parts above. Not fixed. */
export function TopBar({ store }: { store: QuilStore }): React.ReactElement {
  const leave = useSavedNavigation(store)
  const { narrow, compact, phone, focusMode, setFocusMode, previewOpen, setPreviewOpen } = useWorkspace()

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
        justifyContent: 'space-between', flexWrap: 'wrap',
        padding: '0 var(--space-4)',
        zIndex: 'var(--z-header)',
        gap: 'var(--space-3)',
        position: 'relative',
        minWidth: 0,
      }}
    >
      {/* Collapse order step 3: project name truncates, never overflows. */}
      <ProjectMenu store={store} />

      {/* Centre: mode switch */}
      <ModeSwitch />

      {/* Right: save state, undo/redo, focus, preview, settings */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', minWidth: 0, gap: 'var(--space-2)' }}>
        <SaveStateChip store={store} />
        <CloudStatus id={store.getState().projectId} store={store} />
        {/* Collapse order step 2: undo/redo hide below 1100 (keyboard Z/Shift+Z remain). */}
        {!narrow && <UndoRedoControls store={store} />}
        <button
          type="button"
          id="focus-mode-toggle"
          onClick={() => setFocusMode(!focusMode)}
          title={focusMode ? 'Exit focus mode' : 'Focus mode — hide side panels'}
          aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode'}
          aria-pressed={focusMode}
          style={{ ...iconBtn, background: focusMode ? 'var(--selected)' : 'var(--panel)', display: phone ? 'none' : undefined }}
        >
          {focusMode ? <PanelLeft size={16} strokeWidth={1.5} aria-hidden="true" /> : <Maximize2 size={16} strokeWidth={1.5} aria-hidden="true" />}
        </button>
        {/* Collapse order step 1: Preview hides below 1280. Real read-only preview. */}
        {!compact && (
          <Button
            variant="accent"
            isPressed={previewOpen}
            onClick={() => setPreviewOpen(!previewOpen)}
            aria-label={previewOpen ? 'Exit preview' : 'Preview the current page read-only'}
          >
            {previewOpen ? 'Exit preview' : 'Preview'}
          </Button>
        )}
        <Link
          to="/settings" state={{ from: '/p/' + store.getState().projectId }}
          onClick={leave}
          aria-label="Settings"
          title="Settings"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', color: 'var(--text)' }}
        >
          <Icon name="settings" />
        </Link>
      </div>
    </header>
  )
}
