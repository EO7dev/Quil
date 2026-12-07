// src/app/workspace/ToolStrip.tsx
// Region E — Floating bottom-centre tool strip: Select · Insert (DEC-005:
// unavailable controls are hidden — Frame, Text and Hand had no real behaviour
// and are removed rather than shown as no-ops). Select clears the canvas
// selection (through the controller — one owner); Insert dispatches add_element through
// the command bus with a branded command id. The strip stays in flow below the
// canvas card so it never overlaps content.

import * as React from 'react'
import { MousePointer2, Plus } from 'lucide-react'
import type { ElementId, PageId } from '../../core'
import { defaultPropsFor, insertParent, insertableKinds } from '../../engine/element-ops'
import { newCommandId, newId } from '../../engine/command-id'
import type { QuilStore } from '../../engine/store'
import { useWorkspace } from './controller'
import { describeApplyError } from './apply-messages'

interface Tool {
  id: 'select' | 'insert'
  label: string
  shortcut: string
  icon: React.ReactNode
}

const TOOLS: Tool[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: <MousePointer2 size={14} strokeWidth={1.5} /> },
  { id: 'insert', label: 'Insert', shortcut: '/', icon: <Plus size={14} strokeWidth={1.5} /> },
]

export function ToolStrip({
  store,
  pageId,
}: {
  store: QuilStore
  pageId: PageId | null
}): React.ReactElement {
  // Single owner: the active tool lives in the workspace controller (Phase 4).
  const ws = useWorkspace()
  const activeTool = ws.tool

  const insertElement = (kind: string) => {
    const elKind = kind as typeof insertableKinds[number]
    if (!insertableKinds.includes(elKind)) return
    const state = store.getState()
    const parentId = insertParent(state, null, pageId)
    if (!parentId) {
      ws.setCommandError({
        code: 'PARENT_MISSING',
        rule: 'insert',
        target: pageId ?? 'page',
        message: 'No container to insert into',
      })
      return
    }
    const props = defaultPropsFor(elKind, state)
    if (!props) return
    const result = store.dispatch({
      type: 'add_element',
      commandId: newCommandId('add') as never,
      baseRev: state.rev,
      elementId: newId('el') as ElementId,
      parentId,
      kind: elKind,
      props,
    })
    if (!result.ok) ws.setCommandError(result.error)
  }

  return (
    <div style={{ position: 'relative', width: '100%', display: 'flex', justifyContent: 'center', paddingTop: 5, minHeight: 0 }}>
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-1)',
          background: 'var(--panel)',
          border: 'var(--border-width) solid var(--border)',
          borderRadius: 'var(--radius-dialog)',
          padding: 'var(--space-1)',
          alignItems: 'center',
        }}
      >
        {TOOLS.map((tool) => {
          const active = activeTool === tool.id
          return (
            <button
              key={tool.id}
              onClick={() => {
                ws.setTool(tool.id)
                // Select clears the canvas selection — through the one owner.
                if (tool.id === 'select') ws.setSelectedId(null)
              }}
              data-testid={`quick-tool-${tool.id}`}
              aria-pressed={active}
              title={`${tool.label} (${tool.shortcut})`}
              style={{
                minHeight: 'var(--hit-area-standard)',
                minWidth: 'var(--hit-area-standard)',
                padding: `0 var(--space-2)`,
                background: active ? 'var(--selected)' : 'var(--elevated)',
                color: active ? 'var(--text)' : 'var(--text-secondary)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-sans)',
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
              minHeight: 'var(--hit-area-standard)',
              minWidth: 'var(--hit-area-standard)',
              padding: '0 var(--space-3)',
              background: 'var(--accent)',
              color: 'var(--accent-on-accent)',
              border: 'var(--border-width) solid var(--border)',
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
