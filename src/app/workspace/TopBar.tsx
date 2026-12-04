// src/app/workspace/TopBar.tsx
// Region A — Top bar. Full width, 48px, spans all columns.
// Never selection-dependent: identical whether an element is selected or not.
// Shows the live save status from the persistence layer instead of a hardcoded
// "Saved" chip; rename dispatches through the command bus (no command to
// rename a project exists yet — see AGENTS.md stop-and-ask — so the name is
// display-only until addPage/renamePage cover it).

import * as React from 'react'
import { useParams } from 'react-router-dom'
import { Button } from '../../ui/primitives/Button'
import { FeatherPen } from '../../ui/primitives/FeatherPen'
import { Toast } from '../../ui/primitives/Toast'
import { newCommandId } from '../command-id'
import type { QuilStore } from '../store'

export function TopBar({ store }: { store: QuilStore }): React.ReactElement {
  const { projectId } = useParams()
  const [projectName, setProjectName] = React.useState(store.getState().name || 'Untitled Project')
  const [saveStatus, setSaveStatus] = React.useState(store.getSaveStatus())
  const [toastOpen, setToastOpen] = React.useState(false)

  React.useEffect(() => {
    const unsubName = store.subscribe(() => setProjectName(store.getState().name || 'Untitled Project'))
    const unsubSave = store.onSaveStatus((status) => {
      setSaveStatus(status)
      // Show a transient toast on state changes worth surfacing.
      if (status === 'saving' || status === 'error') {
        setToastOpen(true)
      }
    })
    return () => {
      unsubName()
      unsubSave()
    }
  }, [store, projectId])

  const handleUndo = () => {
    // undo/redo schemas are strict: no baseRev field. A branded command id
    // avoids the Date.now() collision that silently dropped repeat clicks.
    store.dispatch({
      type: 'undo',
      commandId: newCommandId('undo') as never,
    })
  }

  const handleRedo = () => {
    store.dispatch({
      type: 'redo',
      commandId: newCommandId('redo') as never,
    })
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

  return (
    <header
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: 'var(--header-h)',
        background: 'var(--shell)',
        borderBottom: 'var(--border-width) solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 var(--space-7)',
        zIndex: 'var(--z-header)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-4)',
        }}
      >
        <span style={{ fontSize: 'var(--type-page-title)', fontFamily: 'var(--font-sans)', fontWeight: 'var(--weight-title)', color: 'var(--text)', letterSpacing: '-0.02em' }}>Quil</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', cursor: 'pointer', padding: 'var(--space-1) var(--space-3)', borderRadius: 'var(--radius-dialog)', border: '1px solid var(--border)', background: 'transparent' }} title={projectName}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontWeight: 'var(--weight-body)', maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{projectName}</span>
        </div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', padding: 'var(--space-1) var(--space-3)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
          <span style={{ width: 6, height: 20, borderRadius: '50%', background: statusIcon, display: 'inline-block' }} />
          <span>{statusText}</span>
        </div>
        <button
          onClick={handleUndo}
          title="Undo"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-1)', minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-3)', background: 'var(--panel)', color: 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)', fontWeight: 'var(--weight-control)', cursor: 'pointer', outline: 'none' }}
        >
          <FeatherPen size={16} />
        </button>
        <button
          onClick={handleRedo}
          title="Redo"
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-1)', minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-3)', background: 'var(--panel)', color: 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)', fontWeight: 'var(--weight-control)', cursor: 'pointer', outline: 'none' }}
        >
          ↷
        </button>
        <Button variant="accent">Preview</Button>
        <a href="/settings" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-2)', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)', fontWeight: 'var(--weight-control)' }}>
          <FeatherPen size={16} />
        </a>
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
