// src/app/workspace/Shell.tsx
// Outer container for the workspace: TopBar + 3 resizable panels.
// Panel B = AI rail (left, 320-360px), Panel E = canvas centre (flexible),
// Panel C = design rail (right, 300-340px).
// The project id comes from the route (validated in pages/Workspace.tsx);
// the store restores saved work for that id on init.
//
// Store lifecycle: init() runs exactly once per store (shared in-flight
// promise). While it runs the workspace shows a loading state; a not-found
// or failed load renders a typed recovery screen and panels never mount, so
// no component can dispatch against a store that has not loaded (dispatch
// also fails closed — see QuilStore.dispatch).

import * as React from 'react'
import { Link } from 'react-router-dom'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../core'
import { TopBar } from './TopBar'
import { CanvasCol } from './CanvasCol'
import { DesignRail } from './DesignRail'
import { AIRail } from './AIRail'
import { QuilStore } from '../store'
import { newCommandId, newId } from '../command-id'
import { PersistenceError } from '../../persistence/repository'
import { Card } from '../../ui/primitives/Card'
import { Button } from '../../ui/primitives/Button'

function RecoveryScreen({ title, body, testId }: { title: string; body: string; testId: string }): React.ReactElement {
  return (
    <div
      role="alert"
      data-testid={testId}
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <Card padded style={{ maxWidth: 480 }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>
          {title}
        </h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-4)' }}>
          {body}
        </p>
        <Link to="/projects">
          <Button variant="accent">Back to projects</Button>
        </Link>
      </Card>
    </div>
  )
}

/** One short, non-technical sentence for a typed persistence failure. */
function describeLoadError(err: unknown): string {
  if (err instanceof PersistenceError) {
    switch (err.code) {
      case 'FUTURE_SCHEMA':
        return 'This project was saved by a newer version of Quil. Update the app and reload.'
      case 'CORRUPT_SNAPSHOT':
        return 'The saved project data is damaged and no intact backup snapshot could be restored.'
      case 'STALE_BASE':
        return 'The saved changes could not be replayed onto the project snapshot.'
      default:
        return 'The project could not be loaded from browser storage.'
    }
  }
  if (err instanceof Error && /timed out/i.test(err.message)) {
    return 'Loading the project from browser storage timed out.'
  }
  return 'The project could not be loaded from browser storage.'
}

export function Shell({ projectId }: { projectId: ProjectId }): React.ReactElement {
  const [store] = React.useState(() => new QuilStore(createProjectState(projectId, 'Untitled Project')))
  const [activePageId, setActivePageId] = React.useState<PageId | null>(null)
  const [selectedId, setSelectedId] = React.useState<ElementId | null>(null)
  const [lifecycle, setLifecycle] = React.useState(store.getLifecycle())
  const [initError, setInitError] = React.useState<unknown>(null)
  const [readOnly, setReadOnly] = React.useState(false)

  // Keyboard shortcuts (docs/TOOLS.md map): V select, H hand, / insert,
  // Z undo, Shift+Z redo. Each dispatches one command through the store.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ignore when typing into an input.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (store.getLifecycle() !== 'ready' || !store.isLeader()) return
      const state = store.getState()
      const pageId = [...state.pages.keys()][0] ?? null
      if (e.key === 'v' || e.key === 'V') {
        setSelectedId(null)
      } else if (e.key === 'h' || e.key === 'H') {
        setSelectedId(null)
      } else if (e.key === '/' && pageId) {
        const parent = state.pages.get(pageId)?.sectionIds[0]
        if (!parent) return
        store.dispatch({
          type: 'add_element',
          commandId: newCommandId('add') as never,
          baseRev: state.rev,
          elementId: newId('el') as never,
          parentId: parent,
          kind: 'text',
          props: { text: 'Text element' },
        })
      } else if (e.key === 'z' && !e.shiftKey) {
        store.dispatch({ type: 'undo', commandId: newCommandId('undo') as never })
      } else if (e.key === 'z' && e.shiftKey) {
        store.dispatch({ type: 'redo', commandId: newCommandId('redo') as never })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [store])

  // Initialize once. init() shares one in-flight promise internally, so a
  // StrictMode double-mount cannot load twice, write twice, or race itself.
  React.useEffect(() => {
    let cancelled = false
    setLifecycle(store.getLifecycle())
    store
      .init()
      .then(() => {
        if (!cancelled) {
          setLifecycle(store.getLifecycle())
          setReadOnly(!store.isLeader())
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setInitError(err)
          setLifecycle(store.getLifecycle())
        }
      })
    return () => {
      cancelled = true
      // Release the write lock and stop timers when navigating away so the
      // next project (or another tab) can acquire the lock immediately.
      store.dispose()
    }
  }, [store])

  if (lifecycle === 'initializing' || lifecycle === 'uninitialized') {
    return (
      <div
        data-testid="workspace-loading"
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--shell)',
          color: 'var(--text-muted)',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-body)',
        }}
        role="status"
        aria-live="polite"
      >
        Loading project…
      </div>
    )
  }

  if (lifecycle === 'not-found') {
    return (
      <RecoveryScreen
        testId="workspace-not-found"
        title="Project not found"
        body="No project exists for this link. Projects are created through the intake flow — start a new project there."
      />
    )
  }

  if (lifecycle === 'error') {
    return (
      <RecoveryScreen
        testId="workspace-load-error"
        title="Project could not be loaded"
        body={describeLoadError(initError)}
      />
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
        margin: 0,
      }}
    >
      {readOnly && (
        <div
          role="status"
          aria-live="polite"
          data-testid="workspace-readonly-banner"
          style={{
            position: 'fixed',
            top: 'var(--header-h)',
            left: 0,
            right: 0,
            zIndex: 'var(--z-header)',
            padding: 'var(--space-2) var(--space-7)',
            background: 'var(--elevated)',
            borderBottom: 'var(--border-width) solid var(--border)',
            color: 'var(--text-secondary)',
            fontSize: 'var(--type-data)',
          }}
        >
          Another tab is editing this project. This view is read-only.
        </div>
      )}
      <TopBar store={store} />
      <Group
        orientation="horizontal"
        style={{
          height: '100%',
          overflow: 'hidden',
          paddingTop: readOnly
            ? 'calc(var(--header-h) + 40px)' // banner height + padding
            : 'var(--header-h)',
        }}
      >
        {/* Panel B — AI rail (left, 320-360px, resizable) */}
        <Panel
          id="ai-panel"
          minSize={320}
          maxSize={360}
          defaultSize={340}
          style={{
            background: 'var(--panel)',
            borderRight: 'var(--border-width) solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          {/* AI rail content — page picker → round-2 questions → page spec → variants */}
          <AIRail store={store} />
        </Panel>

        <Separator
          style={{
            width: 4,
            cursor: 'ew-resize',
            background: 'transparent',
            position: 'relative',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: 0,
              bottom: 0,
              width: 1,
              transform: 'translateX(-50%)',
              background: 'var(--border)',
            }}
          />
        </Separator>

        {/* Panel E — Canvas column (centre), flexible */}
        <Panel
          id="canvas-panel"
          minSize={400}
          style={{
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <CanvasCol
            store={store}
            activePageId={activePageId}
            onScreenChange={setActivePageId}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        </Panel>

        <Separator
          style={{
            width: 4,
            cursor: 'ew-resize',
            background: 'transparent',
            position: 'relative',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: 0,
              bottom: 0,
              width: 1,
              transform: 'translateX(-50%)',
              background: 'var(--border)',
            }}
          />
        </Separator>

        {/* Panel C — Design rail (right), 300-340px, resizable */}
        <Panel
          id="design-panel"
          minSize={300}
          defaultSize={320}
          style={{
            background: 'var(--panel)',
            borderLeft: 'var(--border-width) solid var(--border)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <DesignRail store={store} pageId={activePageId} selectedId={selectedId} onSelect={setSelectedId} />
        </Panel>
      </Group>
    </div>
  )
}
