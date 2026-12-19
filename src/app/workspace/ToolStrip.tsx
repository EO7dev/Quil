import { ImagePicker } from './ImageTools'
// src/app/workspace/ToolStrip.tsx
// Region E — Floating bottom-centre tool strip: Select · Insert (DEC-005:
// unavailable controls are hidden — Frame, Text and Hand had no real behaviour
// and are removed rather than shown as no-ops). Select clears the canvas
// selection (through the controller — one owner); Insert dispatches add_element through
// the command bus with a branded command id. The strip stays in flow below the
// canvas card so it never overlaps content.

import './manual.css'
import * as React from 'react'
import { MousePointer2, Plus } from 'lucide-react'
import type { AssetId, ElementId, PageId } from '../../core'
import {
  defaultPropsFor,
  insertableKinds,
  insertParent,
  newCommandId,
  newId,
  type QuilStore,
} from '../../engine'
import { useWorkspace } from './controller'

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

  const [error, setError] = React.useState('')
  const [images, setImages] = React.useState(false)
  React.useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ws.paletteOpen ||
        ws.previewOpen
      )
        return
      if (
        e.target instanceof Element &&
        e.target.closest('input,textarea,select,[contenteditable],[role=dialog],[role=menu]')
      )
        return
      if (e.key === '/' && pageId && !ws.readOnly) {
        e.preventDefault()
        setError('')
        setImages(false)
        ws.setTool('insert')
      } else if (e.key === 'v' || (e.key === 'Escape' && ws.tool === 'insert')) {
        ws.setTool('select')
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [pageId, ws])
  const insertElement = (kind: (typeof insertableKinds)[number] | 'section', assetId?: AssetId) => {
    const state = store.getState()
    if (ws.readOnly || !pageId || !state.pages.has(pageId)) return
    const selected = ws.selectedId && state.nodes.get(ws.selectedId)?.pageId === pageId ? ws.selectedId : null
    const candidate = insertParent(state, selected, pageId)
    const container = candidate && state.nodes.get(candidate)
    const parent =
      container && (container.kind === 'form' || container.kind === 'navigation')
        ? container.parentId
        : candidate
    const sectionId = newId('sec') as ElementId
    const elementId = newId('el') as ElementId
    const baseRev = state.rev
    const section = {
      type: 'add_section' as const,
      commandId: newCommandId('section'),
      baseRev,
      sectionId,
      pageId,
      props: { layout: 'stack' },
    }
    const props = assetId
      ? { assetId, fit: 'cover', alt: state.assets.get(assetId)?.alt || 'Image' }
      : kind === 'section'
        ? {}
        : defaultPropsFor(kind, state)
    if (!props) {
      setError('Upload a PNG before inserting an image.')
      return
    }
    const add = {
      type: 'add_element' as const,
      commandId: newCommandId('insert'),
      baseRev,
      elementId,
      parentId: parent ?? sectionId,
      kind,
      props,
    }
    const result = store.dispatch(
      kind === 'section'
        ? section
        : parent
          ? add
          : {
              type: 'batch',
              commandId: newCommandId('insert-group'),
              commands: [section, add],
            },
    )
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    setError('')
    ws.setSelectedId(kind === 'section' ? sectionId : elementId)
    ws.setDockTab('inspect')
    ws.setDockOpen(true)
    ws.setTool('select')
  }
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        display: 'flex',
        justifyContent: 'center',
        paddingTop: 5,
        minHeight: 0,
      }}
    >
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
              className={active ? 'quil-accent-text' : undefined}
              disabled={tool.id === 'insert' && (ws.readOnly || !pageId)}
              onClick={() => {
                setError('')
                setImages(false)
                ws.setTool(active ? 'select' : tool.id)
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
                background: active ? 'var(--accent)' : 'var(--elevated)',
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
        {activeTool === 'insert' && !ws.readOnly && (
          <div className="quil-tools quil-inserts" role="group" aria-label="Insert element">
            {([...insertableKinds, 'section'] as const).map((kind) => (
              <button
                type="button"
                key={kind}
                data-testid={'insert-' + kind}
                onClick={() => (kind === 'image' ? setImages(!images) : insertElement(kind))}
              >
                {kind}
              </button>
            ))}
            {images && (
              <ImagePicker
                key={String(pageId) + ws.selectedId}
                store={store}
                choose={(id) => insertElement('image', id)}
              />
            )}
            {error && <small role="alert">{error}</small>}
          </div>
        )}
      </div>
    </div>
  )
}
