// src/app/workspace/RightDock.tsx
// Right contextual dock (CMP-006). 332px, two contextual tabs — NOT two
// permanent panels:
//   Build   — AI generation for the current target (GeneratePanel, reused).
//   Inspect — validated property controls for the selection (Inspector,
//             reused) with an honest empty state when nothing is selected.
// Selecting an element NEVER switches the active tab (the user may be writing
// a prompt); only the user switches tabs. Dock visibility is owned by the
// workspace controller (collapsed by default below 1280px).

import * as React from 'react'
import { Hammer, MousePointerClick } from 'lucide-react'
import {
  type QuilStore,
} from '../../engine'
import { GeneratePanel } from './GeneratePanel'
import { Inspector } from './Inspector'
import { useWorkspace, type DockTab } from './controller'

const TABS: { id: DockTab; label: string }[] = [
  { id: 'build', label: 'Build' },
  { id: 'inspect', label: 'Inspect' },
]

export function RightDock({ store }: { store: QuilStore }): React.ReactElement {
  const { dockTab, setDockTab, activePageId, selectedId, setSelectedId } = useWorkspace()

  return (
    <aside
      data-testid="right-dock"
      aria-label="Contextual dock"
      style={{
        width: '100%',
        height: '100%',
        minHeight: 0,
        background: 'var(--panel)',
        borderLeft: 'var(--border-width) solid var(--separator)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div
        role="tablist"
        aria-label="Dock tools"
        style={{
          display: 'flex',
          gap: 'var(--space-1)',
          padding: 'var(--space-2) var(--space-2) 0',
          borderBottom: 'var(--border-width) solid var(--separator)',
          flex: '0 0 auto',
        }}
      >
        {TABS.map((t) => {
          const active = dockTab === t.id
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              data-testid={`dock-${t.id}`}
              onClick={() => setDockTab(t.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-1)',
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-3)',
                background: 'transparent',
                color: active ? 'var(--text)' : 'var(--text-secondary)',
                border: 'none',
                borderBottom: active ? 'var(--focus-width) solid var(--accent)' : 'var(--focus-width) solid transparent',
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--type-control)',
                fontWeight: 'var(--weight-control)',
                cursor: 'pointer',
              }}
            >
              {t.id === 'build' ? (
                <Hammer size={14} strokeWidth={1.5} aria-hidden="true" />
              ) : (
                <MousePointerClick size={14} strokeWidth={1.5} aria-hidden="true" />
              )}
              {t.label}
            </button>
          )
        })}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {dockTab === 'build' ? (
          <GeneratePanel
            store={store}
            pageId={activePageId}
            targetId={selectedId}
            onTargetChange={setSelectedId}
          />
        ) : selectedId ? (
          <Inspector key={selectedId} store={store} elementId={selectedId} />
        ) : (
          <div style={{ padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', color: 'var(--text-secondary)', fontSize: 'var(--type-body)' }}>
            <span style={{ fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)' }}>Nothing selected</span>
            <span>Click an element on the canvas or in the Layers tree to inspect its content, layout and rules.</span>
          </div>
        )}
      </div>
    </aside>
  )
}
