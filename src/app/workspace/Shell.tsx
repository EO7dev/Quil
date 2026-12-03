// src/app/workspace/Shell.tsx
// Outer container for the workspace: TopBar + 3 resizable panels.
// Panel B = AI rail (left, 320-360px), Panel E = canvas centre (flexible),
// Panel C = design rail (right, 300-340px).
// The project id comes from the route (validated in pages/Workspace.tsx);
// the store restores saved work for that id on init.

import * as React from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../core'
import { TopBar } from './TopBar'
import { CanvasCol } from './CanvasCol'
import { DesignRail } from './DesignRail'
import { AIRail } from './AIRail'
import { QuilStore } from '../store'
import { newCommandId, newId } from '../command-id'

export function Shell({ projectId }: { projectId: ProjectId }): React.ReactElement {
  const [store] = React.useState(() => new QuilStore(createProjectState(projectId, 'Untitled Project')))
  const [activePageId, setActivePageId] = React.useState<PageId | null>(null)
  const [selectedId, setSelectedId] = React.useState<ElementId | null>(null)

  // Keyboard shortcuts (docs/TOOLS.md map): V select, H hand, / insert,
  // Z undo, Shift+Z redo. Each dispatches one command through the store.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Ignore when typing into an input.
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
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

  React.useEffect(() => {
    void store.init()
  }, [store])

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        background: 'var(--bg)',
        color: 'var(--text)',
        fontFamily: 'var(--font-grotesk)',
        margin: 0,
      }}
    >
      <TopBar store={store} />
      <Group
        orientation="horizontal"
        style={{
          height: '100%',
          overflow: 'hidden',
          paddingTop: 'var(--topbar-height)',
        }}
      >
        {/* Panel B — AI rail (left, 320-360px, resizable) */}
        <Panel
          id="ai-panel"
          minSize={320}
          maxSize={360}
          defaultSize={340}
          style={{
            background: 'var(--surface-1)',
            borderRight: 'var(--border-1) solid var(--line)',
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
              background: 'var(--line)',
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
              background: 'var(--line)',
            }}
          />
        </Separator>

        {/* Panel C — Design rail (right), 300-340px, resizable */}
        <Panel
          id="design-panel"
          minSize={300}
          defaultSize={320}
          style={{
            background: 'var(--surface-1)',
            borderLeft: 'var(--border-1) solid var(--line)',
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
