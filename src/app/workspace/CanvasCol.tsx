// src/app/workspace/CanvasCol.tsx
// Region E — Canvas column (centre, flexible) — SCR-005 Design mode.
// Canvas top bar: page name, viewport preview preset, fit/100% zoom, read-only
// banner. Artboard below, floating tool strip last. Page switching stays in the
// left-nav Pages list (Phase 5): the centre never duplicates navigation.
// Device presets are viewport PREVIEWS only — no responsive-correctness claims.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Lock } from 'lucide-react'
import {
  newCommandId,
  type QuilStore,
} from '../../engine'
import { CanvasCard } from './CanvasCard'
import { ZoomRow } from './ZoomRow'
import { ToolStrip } from './ToolStrip'
import { useWorkspace } from './controller'

/** Fit zoom for the current viewport preview: deterministic clamp of the
 * 1200px card minus breathing room over the target width. No layout probing. */
function fitZoomFor(preset: 'auto' | 390 | 768 | 1280): number {
  const target = preset === 'auto' ? 720 : preset
  const available = 1200 - 88 // card width minus the 40px breathing on both sides
  return Math.min(200, Math.max(25, Math.floor((available / target) * 100)))
}

const VIEWPORT_OPTIONS: Array<{ value: 'auto' | '390' | '768' | '1280'; label: string }> = [
  { value: 'auto', label: 'Natural width' },
  { value: '390', label: '390 — phone preview' },
  { value: '768', label: '768 — tablet preview' },
  { value: '1280', label: '1280 — desktop preview' },
]

export function CanvasCol({
  store,
  preview = false,
}: {
  store: QuilStore
  /** Read-only preview: resolved page only — no tool strip, no page switcher. */
  preview?: boolean
}): React.ReactElement {
  // Single owner: active page, selection, zoom, tool, viewport preset all come
  // from the workspace controller (Phase 4 fold — no local duplicates).
  const ws = useWorkspace()
  const { activePageId, selectedId, zoom, viewportPreset, readOnly } = ws
  const pageName = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => (activePageId ? s.pages.get(activePageId)?.name ?? null : null), cb),
    () => (activePageId ? store.getState().pages.get(activePageId)?.name ?? null : null)
  )
  const fit = React.useMemo(() => fitZoomFor(viewportPreset), [viewportPreset])

  const generateFromSpec = (): void => {
    if (!activePageId) return
    const result = store.dispatch({
      type: 'instantiate_spec_skeleton',
      commandId: newCommandId('skeleton') as never,
      baseRev: store.getState().rev,
      pageId: activePageId,
    })
    if (!result.ok) ws.setCommandError(result.error)
  }

  if (preview) {
    return (
      <div
        style={{
          flex: 1,
          minHeight: 0,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          flexDirection: 'column',
        }}
      >
        <CanvasCard store={store} pageId={activePageId} selectedId={null} onSelect={() => {}} zoom={zoom} />
      </div>
    )
  }

  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        flexDirection: 'column',
      }}
    >
      {/* Canvas top bar (SCR-005): page name, viewport preview, fit/100%. */}
      <div
        data-testid="canvas-topbar"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: 'var(--space-1) var(--space-4)',
          background: 'var(--panel)',
          borderBottom: 'var(--border-width) solid var(--border)',
          alignSelf: 'stretch',
          flexWrap: 'wrap',
        }}
      >
        <span data-testid="canvas-page-name" style={{ fontSize: 'var(--type-body)', fontWeight: 'var(--weight-body)', color: 'var(--text)' }}>
          {pageName ?? 'No page'}
        </span>
        <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          Viewport preview
          <select
            data-testid="canvas-viewport-preset"
            value={String(viewportPreset)}
            onChange={(e) => ws.setViewportPreset(e.currentTarget.value === 'auto' ? 'auto' : Number(e.currentTarget.value) as 390 | 768 | 1280)}
            title="Viewport preview only — elements do not reflow responsively"
            style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', color: 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
          >
            {VIEWPORT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
        <span style={{ marginLeft: 'auto' }}>
          <ZoomRow zoom={zoom} onZoomChange={ws.setZoom} fitZoom={fit} />
        </span>
      </div>
      {readOnly && (
        <div data-testid="canvas-readonly-banner" role="status" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-1) var(--space-4)', background: 'var(--elevated)', borderBottom: 'var(--border-width) solid var(--border)', alignSelf: 'stretch' }}>
          <Lock size={14} strokeWidth={1.75} aria-hidden="true" />
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)' }}>
            Read-only — another tab is editing. Edits and inserts are disabled until it closes.
          </span>
        </div>
      )}
      <CanvasCard key={String(activePageId)+String(readOnly)}
        store={store}
        pageId={activePageId}
        selectedId={selectedId}
        preview={ws.dockTab === 'build' ? ws.candidatePreview.candidates.find(c =>
          c.id === ws.candidatePreview.activeId && c.targetId === selectedId) : undefined}
        onSelect={ws.setSelectedId}
        zoom={zoom}
        viewportWidth={viewportPreset === 'auto' ? null : viewportPreset}
        onGenerate={generateFromSpec}
        onOpenBlueprint={() => ws.setMode('blueprint')}
        onActivate={readOnly?undefined:()=>{ws.setDockOpen(true);ws.setDockTab('inspect');ws.requestInspectorFocus()}}
      />
      <ToolStrip store={store} pageId={activePageId} />
    </div>
  )
}
