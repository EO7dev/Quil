// src/app/workspace/ToolStrip.tsx
// Region E — Floating bottom-centre tool strip: Select · Frame · Text · Insert · Hand.
// Select is active by default. The strip stays with the canvas card
// (in-flow below it, 5px gap) so it never overlaps content. Insert dispatches
// add_element through the command bus with a branded command id.

import * as React from 'react'
import { Crop, Layout, Type, Plus, Hand } from 'lucide-react'
import type { ElementId, PageId } from '../../core'
import { defaultPropsFor, insertParent, insertableKinds } from '../element-ops'
import { newCommandId, newId } from '../command-id'
import type { QuilStore } from '../store'

type ToolId = 'select' | 'frame' | 'text' | 'insert' | 'hand'
interface Tool {
  id: ToolId
  label: string
  shortcut: string
  icon: React.ReactNode
}

const TOOLS: Tool[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: <Crop size={14} strokeWidth={1.5} /> },
  { id: 'frame', label: 'Frame', shortcut: '—', icon: <Layout size={14} strokeWidth={1.5} /> },
  { id: 'text', label: 'Text', shortcut: '—', icon: <Type size={14} strokeWidth={1.5} /> },
  { id: 'insert', label: 'Insert', shortcut: '/', icon: <Plus size={14} strokeWidth={1.5} /> },
  { id: 'hand', label: 'Hand', shortcut: 'H', icon: <Hand size={14} strokeWidth={1.5} /> },
]

export function ToolStrip({ store, pageId }: { store: QuilStore; pageId: PageId | null }): React.ReactElement {
  const [activeTool, setActiveTool] = React.useState<ToolId>('select')

  const insertElement = (kind: string) => {
    const elKind = kind as typeof insertableKinds[number]
    if (!insertableKinds.includes(elKind)) return
    const state = store.getState()
    const parentId = insertParent(state, null, pageId)
    if (!parentId) return
    const props = defaultPropsFor(elKind, state)
    if (!props) return
    store.dispatch({
      type: 'add_element',
      commandId: newCommandId('add') as never,
      baseRev: state.rev,
      elementId: newId('el') as ElementId,
      parentId,
      kind: elKind,
      props,
    })
  }

  return (
    <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center', paddingTop: 5, minHeight: 0 }}>
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-1)',
          background: 'var(--surface-1)',
          border: 'var(--border-1) solid var(--line)',
          borderRadius: 'var(--radius-panel)',
          boxShadow: 'var(--shadow-1)',
          padding: 'var(--space-1)',
          alignItems: 'center',
        }}
      >
        {TOOLS.map((tool) => {
          const active = activeTool === tool.id
          return (
            <button
              key={tool.id}
              onClick={() => setActiveTool(tool.id)}
              data-testid={`quick-tool-${tool.id}`}
              aria-pressed={active}
              title={`${tool.label} (${tool.shortcut})`}
              style={{
                minHeight: 'var(--target-min)',
                minWidth: 'var(--target-min)',
                padding: `0 var(--space-2)`,
                background: active ? 'var(--accent)' : 'var(--surface-2)',
                color: active ? 'var(--accent-text)' : 'var(--text)',
                border: 'var(--border-1) solid var(--line)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-grotesk)',
                fontSize: 'var(--type-control)',
                fontWeight: 'var(--weight-control)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 'var(--space-1)',
              }}
            >
              {tool.icon}
              <span>{tool.label}</span>
            </button>
          )
        })}
        {activeTool === 'insert' && (
          <button
            type="button"
            title="Insert default element into this page"
            onClick={() => void insertElement('text')}
            style={{
              minHeight: 'var(--target-min)',
              minWidth: 'var(--target-min)',
              padding: '0 var(--space-3)',
              background: 'var(--accent)',
              color: 'var(--accent-text)',
              border: 'var(--border-3) solid var(--accent)',
              borderRadius: 'var(--radius-control)',
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--type-control)',
              fontWeight: 'var(--weight-control)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-1)',
            }}
          >
            <Plus size={14} strokeWidth={1.5} />
            <span>Insert</span>
          </button>
        )}
      </div>
    </div>
  )
}
