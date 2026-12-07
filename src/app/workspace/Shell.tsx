// src/app/workspace/Shell.tsx
// Outer container for the workspace (CMP-001 / IMP-004…IMP-011), recomposed to
// the approved layout (03-WORKSPACE-SHELL-PLAN §2):
//
//   ┌────────────────────────── header 52px ──────────────────────────┐
//   ├───────────────────────── activity strip 48px ───────────────────┤
//   ├──────────┬───────────────────────────────┬──────────────────────┤
//   │ left nav │  centre: Blueprint | Design   │ right dock: Build /  │
//   │  272px   │  | Review (minmax(0,1fr))     │ Inspect    332px     │
//   └──────────┴───────────────────────────────┴──────────────────────┘
//
// Separators, not gutters; independent scrolling per region (min-height: 0,
// minmax(0,1fr)); 100dvh app height. The workspace controller owns mode, dock
// tab, visibility, active page, selection, zoom and preview — one owner, no
// competing selection state. Below 1100px the side regions become overlays
// (one at a time); below 1280px the dock starts collapsed.
//
// Store lifecycle is unchanged: init() runs exactly once per store (shared
// in-flight promise); loading/not-found/error render typed recovery screens
// and panels never mount against an unloaded store (dispatch fails closed).

import * as React from 'react'
import { Link } from 'react-router-dom'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { LayoutGrid, Hammer } from 'lucide-react'
import { createProjectState, type ProjectId } from '../../core'
import { TopBar } from './TopBar'
import { ActivityStrip } from './ActivityStrip'
import { LeftNav } from './LeftNav'
import { RightDock } from './RightDock'
import { CanvasCol } from './CanvasCol'
import { SpecPanel } from '../intake-flow/SpecPanel'
import { ReviewBoard } from './ReviewBoard'
import { RulesSurface } from './RulesSurface'
import { StaleBanner } from './StaleBanner'
import { RecoveryScreen } from './RecoveryScreen'
import { describeLoadError } from './load-errors'
import { QuilStore } from '../../engine/store'
import { newCommandId, newId } from '../../engine/command-id'
import { useWorkspaceShortcuts } from './shortcuts'
import { CommandPalette } from './CommandPalette'
import { affectedCount } from '../../core'
import { PersistenceError } from '../../persistence/repository'
import { Card } from '../../ui/primitives/Card'
import { Button } from '../../ui/primitives/Button'
import { Icon } from '../../ui/Icon'
import { WorkspaceControllerProvider, useWorkspace, useMediaQuery } from './controller'
import { loadLayout, makeLayoutSaver, type WorkspaceLayout } from './layout-prefs'


/** One short, non-technical sentence for a typed persistence failure. */

/** The composed workspace: grid rows header/strip/body, resizable body columns.
 * Keyboard shortcuts live here (inside the provider) so V/H can drive the
 * controller selection without a second owner. */
function WorkspaceBody({ store, readOnly }: { store: QuilStore; readOnly: boolean }): React.ReactElement {
  const ws = useWorkspace()
  const overlay = ws.narrow // <1100px — left nav and dock are overlays

  // DEC-008: a non-leader tab that received a flush holds stale state. The
  // banner warns and offers a manual refresh; it never reloads by itself and
  // nothing is merged. Blocks mutations, not navigation.
  const [staleSaveStatus, setStaleSaveStatus] = React.useState(store.getSaveStatus())
  React.useEffect(() => store.onSaveStatus(setStaleSaveStatus), [store])
  const showStaleBanner = readOnly && staleSaveStatus === 'unsaved'

  // Panel widths persist per DEC-011 (localStorage `quil.layout`, separate
  // from project data). Initial sizes come from storage (clamped); resize
  // streams coalesce into one write per burst.
  const [initialLayout] = React.useState<WorkspaceLayout>(() => loadLayout())
  const layoutRef = React.useRef<WorkspaceLayout>(initialLayout)
  const saveLayoutDebounced = React.useMemo(() => makeLayoutSaver(), [])
  const persistPanel = (side: 'left' | 'right', px: number) => {
    layoutRef.current = { ...layoutRef.current, [side]: px }
    saveLayoutDebounced(layoutRef.current)
  }

  // Keyboard completion (IMP-023): one hook driven by src/app/keymap.ts —
  // palette toggle, V/H//, Z undo, Shift+Z redo, Space-hold pan, Delete with
  // safeguards, Escape ordering. The production guard lives here.
  // readOnly already encodes leadership (Shell derives it after init), so the
  // guard needs no repository call on the key path.
  const shortcuts = useWorkspaceShortcuts({ store, enabled: !readOnly })

  // Overlay backdrop closes whichever region is open (one at a time).
  // Compact regime (1101–1280px): the dock is an overlay drawer, collapsed by
  // default (WORKSPACE_SPEC §2 "At 1280px collapse the inspector by default").
  const dockAsOverlay = !overlay && ws.compact
  const overlayOpen = (overlay && (ws.leftOpen || ws.dockOpen)) || (dockAsOverlay && ws.dockOpen)

  // Toggle triggers — Escape closes an overlay and returns focus to the
  // control that opened it (keyboard gate requirement).
  const leftToggleRef = React.useRef<HTMLButtonElement | null>(null)
  const dockToggleRef = React.useRef<HTMLButtonElement | null>(null)
  const dockCompactToggleRef = React.useRef<HTMLButtonElement | null>(null)

  // Escape: close the open overlay (focus → its trigger), else exit focus
  // mode (focus → the header toggle). Editable fields keep their own Escape
  // behaviour (F-04 guard: shortcuts ignored while typing).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      // The palette and pan consume Escape first (shortcuts hook ordering).
      if (ws.paletteOpen || ws.panning) return
      if (overlayOpen) {
        e.preventDefault()
        if (overlay && ws.leftOpen) {
          ws.setLeftOpen(false)
          leftToggleRef.current?.focus()
        } else if (dockAsOverlay) {
          ws.setDockOpen(false)
          dockCompactToggleRef.current?.focus()
        } else if (ws.dockOpen) {
          ws.setDockOpen(false)
          dockToggleRef.current?.focus()
        } else {
          ws.setLeftOpen(false)
          leftToggleRef.current?.focus()
        }
        return
      }
      if (ws.focusMode) {
        e.preventDefault()
        ws.setFocusMode(false)
        document.getElementById('focus-mode-toggle')?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [overlay, overlayOpen, dockAsOverlay, ws])

  return (
    <div
      className='quil-workspace'
      data-testid='workspace-root'
      data-stale-banner={showStaleBanner ? 'shown' : undefined}
      data-selected={ws.selectedId ?? undefined}
      data-panning={ws.panning ? 'true' : undefined}
      data-palette={ws.paletteOpen ? 'open' : 'closed'}
      data-mode={ws.mode}
      style={{
        display: 'grid',
        gridTemplateRows: 'auto auto minmax(0, 1fr)', // header and strip grow with content — never overlap
        height: '100dvh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
        margin: 0,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {showStaleBanner && <StaleBanner onRefresh={() => { window.location.reload() }} />}
      {ws.paletteOpen && <CommandPalette store={store} onClose={() => ws.setPaletteOpen(false)} />}
      {(() => {
        // Delete safeguard dialog (S5): State + reason + confirm/cancel.
        const id = shortcuts.deleteCandidate
        const node = id ? store.getState().nodes.get(id) : undefined
        if (!id || !node) return null
        const rules = affectedCount(store.getState(), { kind: 'instance', elementId: id })
        const reasons: string[] = []
        if (node.childIds.length > 0) reasons.push(`${node.childIds.length} child element${node.childIds.length !== 1 ? 's' : ''} would be removed too`)
        if (rules > 0) reasons.push(`${rules} approved rule${rules !== 1 ? 's' : ''} reference${rules !== 1 ? '' : 's'} this element`)
        return (
          <div data-testid="delete-confirm" role="alertdialog" aria-label="Confirm delete" style={{ position: 'fixed', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--backdrop)', zIndex: 'var(--z-modal)' }}>
            <div style={{ width: 'min(420px, calc(100% - 2 * var(--space-4)))', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-dialog)', padding: 'var(--space-4)', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
              <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>Delete this {node.kind}?</span>
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>{reasons.join(' · ')}</span>
              <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'flex-end' }}>
                <button data-testid="delete-cancel" onClick={shortcuts.cancelDelete} style={{ minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-3)', background: 'var(--elevated)', color: 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)', cursor: 'pointer' }}>Cancel</button>
                <button data-testid="delete-confirm-yes" onClick={shortcuts.confirmDelete} style={{ minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-3)', background: 'var(--danger)', color: 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)', cursor: 'pointer' }}>Delete</button>
              </div>
            </div>
          </div>
        )
      })()}
      <TopBar store={store} />
      <ActivityStrip store={store} />

      <div style={{ position: 'relative', minHeight: 0, display: 'flex' }}>
                {/* Read-only banner (DEC-008): clear warning + manual refresh only. */}
          {readOnly && (
          <div
            role="status"
            aria-live="polite"
            data-testid="workspace-readonly-banner"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              zIndex: 'var(--z-banner)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-3)',
              padding: 'var(--space-2) var(--space-4)',
              background: 'var(--warning-bg)',
              borderBottom: 'var(--border-width) solid var(--border)',
              color: 'var(--warning)',
              fontSize: 'var(--type-data)',
            }}
          >
            <span>Another tab is editing this project. This view is read-only.</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                minHeight: 'var(--hit-area)',
                padding: '0 var(--space-3)',
                background: 'var(--elevated)',
                color: 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontSize: 'var(--type-data)',
                fontWeight: 'var(--weight-control)',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Refresh
            </button>
          </div>
        )}

        {overlayOpen && (
          <div
            onClick={() => {
              ws.setLeftOpen(false)
              ws.setDockOpen(false)
            }}
            style={{ position: 'absolute', inset: 0, background: 'var(--backdrop)', zIndex: 'var(--z-dock)' }}
            aria-hidden="true"
          />
        )}

        {overlay ? (
          <>
            {ws.leftOpen && (
              <div
                data-testid="left-overlay"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: 0,
                  width: '240px', // spec §4: left panel 240px default below 1100
                  zIndex: 'calc(var(--z-dock) + 1)',
                  background: 'var(--elevated)',
                  borderRight: 'var(--border-width) solid var(--border)',
                  transition: 'opacity var(--duration-dock) var(--ease-out), transform var(--duration-dock) var(--ease-out)',
                  animation: 'quil-dock-in-left var(--duration-dock) var(--ease-out)',
                }}
              >
                <LeftNav store={store} />
              </div>
            )}
            {ws.dockOpen && (ws.phone ? (
              <div
                data-testid="dock-sheet"
                style={{
                  position: 'absolute',
                  left: 0,
                  right: 0,
                  bottom: 0,
                  maxHeight: 'min(70vh, 480px)',
                  zIndex: 'calc(var(--z-dock) + 1)',
                  background: 'var(--elevated)',
                  borderTop: 'var(--border-width) solid var(--border)',
                  overflowY: 'auto',
                  transition: 'opacity var(--duration-dock) var(--ease-out), transform var(--duration-dock) var(--ease-out)',
                  animation: 'quil-sheet-in var(--duration-dock) var(--ease-out)',
                }}
              >
                <RightDock store={store} />
              </div>
            ) : (
              <div
                data-testid="dock-overlay"
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  right: 0,
                  width: 'min(var(--right-w), 92vw)',
                  zIndex: 'calc(var(--z-dock) + 1)',
                  background: 'var(--elevated)',
                  borderLeft: 'var(--border-width) solid var(--border)',
                  transition: 'opacity var(--duration-dock) var(--ease-out), transform var(--duration-dock) var(--ease-out)',
                  animation: 'quil-dock-in-right var(--duration-dock) var(--ease-out)',
                }}
              >
                <RightDock store={store} />
              </div>
            ))}
            <CentreRegion store={store} />
          </>
        ) : (
          <Group
            orientation="horizontal"
            style={{ flex: 1, minHeight: 0 }}
          >
            <Panel
              id="left-nav"
              defaultSize={initialLayout.left}
              minSize={240}
              maxSize={360}
              onResize={(size) => persistPanel('left', size.inPixels)}
              style={{ background: 'var(--panel)', display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}
            >
              <LeftNav store={store} />
            </Panel>

            <Separator
              style={{ width: 4, background: 'transparent', position: 'relative' }}
            >
              <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, transform: 'translateX(-50%)', background: 'var(--separator)' }} />
            </Separator>

            <Panel id="centre" minSize={400}>
              <CentreRegion store={store} />
            </Panel>

            <Separator
              style={{ width: 4, background: 'transparent', position: 'relative' }}
            >
              <div style={{ position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, transform: 'translateX(-50%)', background: 'var(--separator)' }} />
            </Separator>

            {!dockAsOverlay && (
              <Panel
                id="right-dock"
                defaultSize={initialLayout.right}
                minSize={280}
                maxSize={400}
                onResize={(size) => persistPanel('right', size.inPixels)}
                style={{ background: 'var(--panel)', display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0 }}
              >
                <RightDock store={store} />
              </Panel>
            )}
          </Group>
        )}

        {/* Compact regime: dock as a right-side overlay drawer (collapsed by
            default; reopened via the dock toggle). */}
        {dockAsOverlay && ws.dockOpen && (
          <div
            data-testid="dock-overlay"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              right: 0,
              width: 'min(var(--right-w), 80vw)',
              zIndex: 'var(--z-dock)',
              background: 'var(--elevated)',
              borderLeft: 'var(--border-width) solid var(--border)',
              transition: 'opacity var(--duration-dock) var(--ease-out), transform var(--duration-dock) var(--ease-out)',
              animation: 'quil-dock-in-right var(--duration-dock) var(--ease-out)',
            }}
          >
            <RightDock store={store} />
          </div>
        )}

        {/* Overlay toggles (overlay regime: both; compact regime: dock only) */}
        {overlay && (
          <div style={{ position: 'absolute', bottom: 'var(--space-3)', right: 'var(--space-3)', display: 'flex', gap: 'var(--space-2)', zIndex: 'calc(var(--z-dock) + 2)' }}>
            <button
              type="button"
              ref={leftToggleRef}
              aria-label="Toggle project navigation"
              aria-pressed={ws.leftOpen}
              onClick={() => {
                ws.setLeftOpen(!ws.leftOpen)
                if (!ws.leftOpen) ws.setDockOpen(false)
              }}
              style={{
                minHeight: 'var(--hit-area-touch)',
                minWidth: 'var(--hit-area-touch)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--elevated)',
                color: 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-dialog)',
                cursor: 'pointer',
              }}
            >
              <LayoutGrid size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
            <button
              type="button"
              ref={dockToggleRef}
              aria-label="Toggle build and inspect dock"
              aria-pressed={ws.dockOpen}
              onClick={() => {
                ws.setDockOpen(!ws.dockOpen)
                if (!ws.dockOpen) ws.setLeftOpen(false)
              }}
              style={{
                minHeight: 'var(--hit-area-touch)',
                minWidth: 'var(--hit-area-touch)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--elevated)',
                color: 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-dialog)',
                cursor: 'pointer',
              }}
            >
              <Hammer size={18} strokeWidth={1.5} aria-hidden="true" />
            </button>
          </div>
        )}
        {dockAsOverlay && (
          <div style={{ position: 'absolute', bottom: 'var(--space-3)', right: 'var(--space-3)', display: 'flex', gap: 'var(--space-2)', zIndex: 'calc(var(--z-dock) + 2)' }}>
            <button
              type="button"
              ref={dockCompactToggleRef}
              aria-label="Toggle build and inspect dock"
              aria-pressed={ws.dockOpen}
              title={ws.dockOpen ? 'Hide the dock' : 'Show the dock'}
              onClick={() => ws.setDockOpen(!ws.dockOpen)}
              style={{
                minHeight: 'var(--hit-area)',
                minWidth: 'var(--hit-area)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: ws.dockOpen ? 'var(--selected)' : 'var(--elevated)',
                color: 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-dialog)',
                cursor: 'pointer',
              }}
            >
              <Icon name="dockRight" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

/** Centre workspace: Blueprint | Design | Review. The active page and valid
 * selection persist across modes — both live in the controller. */
function CentreRegion({ store }: { store: QuilStore }): React.ReactElement {
  const ws = useWorkspace()

  if (ws.previewOpen) {
    // Read-only preview: the resolved page renders without selection overlays,
    // tool strip or generation affordances. Preview never mutates state.
    return (
      <div data-testid="preview-region" style={{ flex: 1, minWidth: 0, minHeight: 0, background: 'var(--canvas)', overflow: 'auto', display: 'flex', flexDirection: 'column' }}>
        <CanvasCol store={store} preview />
      </div>
    )
  }

  return (
    <div
      data-testid={`centre-${ws.mode}`}
      style={{ flex: 1, minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column', background: ws.mode === 'design' ? 'var(--canvas)' : 'var(--shell)' }}
    >
      {ws.mode === 'design' && ws.phone && !ws.previewOpen && (
        <LimitedSupport onBlueprint={() => ws.setMode('blueprint')} onReview={() => ws.setMode('review')} />
      )}
      {ws.mode === 'design' && !ws.phone && (
        <CanvasCol store={store} />
      )}
      {ws.mode === 'blueprint' && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <SpecPanel
            store={store}
            pageId={ws.activePageId}
            onPageChange={ws.setActivePageId}
            onApproved={() => ws.setMode('design')}
          />
        </div>
      )}
      {ws.mode === 'review' && <ReviewBoard store={store} />}
      {ws.mode === 'rules' && <RulesSurface store={store} />}
    </div>
  )
}

/** Below 768px the Design canvas cannot offer precision editing — the mode
 * says so honestly (03 §4) and routes to the surfaces that DO work: page
 * browsing (drawer), Blueprint and Review. No claim of mobile precision. */
function LimitedSupport({ onBlueprint, onReview }: { onBlueprint: () => void; onReview: () => void }): React.ReactElement {
  const rowStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 'var(--space-3)',
    padding: 'var(--space-3)',
    border: 'var(--border-width) solid var(--border)',
    borderRadius: 'var(--radius-control)',
    background: 'var(--panel)',
  }
  return (
    <div
      data-testid="design-limited"
      style={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 'var(--space-3)',
        padding: 'var(--space-4)',
        background: 'var(--canvas)',
        overflowY: 'auto',
      }}
    >
      <p style={{ margin: 0, fontSize: 'var(--type-body)', color: 'var(--text)' }}>
        Limited support on this screen size.
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', maxWidth: 420 }}>
        <div style={rowStyle}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>Browse pages — works. Open the pages drawer with the navigation toggle.</span>
        </div>
        <div style={rowStyle}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>Blueprint — works. Edit and approve the page specification.</span>
          <Button variant="secondary" data-testid="limited-blueprint" onClick={onBlueprint}>
            Open Blueprint
          </Button>
        </div>
        <div style={rowStyle}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>Review — works. Compare and approve generated alternatives.</span>
          <Button variant="secondary" data-testid="limited-review" onClick={onReview}>
            Open Review
          </Button>
        </div>
        <div style={rowStyle}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)' }}>
            Precision canvas editing is not supported here — open Quil on a desktop screen.
          </span>
        </div>
      </div>
    </div>
  )
}

export function Shell({ projectId, store: injectedStore }: { projectId: ProjectId; store?: QuilStore }): React.ReactElement {
  const [store] = React.useState(() => injectedStore ?? new QuilStore(createProjectState(projectId, 'Untitled Project')))
  const [lifecycle, setLifecycle] = React.useState(store.getLifecycle())
  const [initError, setInitError] = React.useState<unknown>(null)
  const [readOnly, setReadOnly] = React.useState(false)

  // Initialize once. init() shares one in-flight promise internally, so a
  // StrictMode double-mount cannot load twice, write twice, or race itself.
  React.useEffect(() => {
    let cancelled = false
    setLifecycle(store.getLifecycle())
    if (injectedStore) {
      // Injected stores (tests) arrive ready — the caller owns their state;
      // no IndexedDB load, no lock acquisition.
      if (!cancelled) setLifecycle('ready')
      return () => { cancelled = true }
    }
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
        onProjects={() => { window.location.href = '/projects' }}
      />
    )
  }

  if (lifecycle === 'error') {
    return (
      <RecoveryScreen
        testId="workspace-load-error"
        title="Project could not be loaded"
        body={describeLoadError(initError)}
        onRetry={async () => {
          // Real retry: rerun the loader. A failure keeps this screen up with
          // the mapped message; success flips the lifecycle to ready.
          await store.init()
          setLifecycle(store.getLifecycle())
          setReadOnly(!store.isLeader())
        }}
        onProjects={() => { window.location.href = '/projects' }}
      />
    )
  }

  return (
    <WorkspaceControllerProvider store={store} readOnly={readOnly}>
      <WorkspaceBody store={store} readOnly={readOnly} />
    </WorkspaceControllerProvider>
  )
}
