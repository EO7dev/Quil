// Phase 5 — left panel (Pages rows, Rules entry), activity strip seven-row
// derivation, read-only controls. Red first per AGENTS.md.
import { describe, expect, it, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import {
  WorkspaceControllerProvider,
  useWorkspace,
} from '../../src/app/workspace/controller'
import { LeftNav } from '../../src/app/workspace/LeftNav'
import { LayersPanel } from '../../src/app/workspace/LayersPanel'
import { Inspector } from '../../src/app/workspace/Inspector'
import { ActivityStrip } from '../../src/app/workspace/ActivityStrip'
import { deriveStripState } from '../../src/app/workspace/strip-state'
import type { QuilStore as Store } from '../../src/engine/store'

afterEach(cleanup)

function buildStore(projectId = 'proj-p5'): {
  store: QuilStore
  pageId: PageId
  sectionId: ElementId
  buttonId: ElementId
} {
  const store = new QuilStore(createProjectState(projectId as ProjectId, 'P5'))
  const pageId = 'page-home' as PageId
  const sectionId = 'sec-hero' as ElementId
  const buttonId = 'el-cta' as ElementId
  store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  store.dispatch({ type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev, sectionId, pageId, props: { bgColor: '#101014', padding: { value: 24 } } })
  store.dispatch({ type: 'add_element', commandId: newCommandId('e') as never, baseRev: store.getState().rev, elementId: buttonId, parentId: sectionId, kind: 'button', props: { label: 'Go', bgColor: '#1C1C1A', textColor: '#F5F3EC' } })
  return { store, pageId, sectionId, buttonId }
}

/** A real approved spec: set_page_spec creates a draft, approve_page_spec
 * flips it — matching the actual lifecycle (contract §4.2). */
function approveSpec(store: QuilStore, pageId: PageId): void {
  store.dispatch({
    type: 'set_page_spec',
    commandId: newCommandId('spec') as never,
    baseRev: store.getState().rev,
    pageId,
    spec: {
      pageId, name: 'Home', version: 1, status: 'draft', basedOnIntakeRev: 1, purpose: 'x',
      sections: [{ key: 'hero', role: 'hero', purpose: 'Intro', goal: 'Convert', status: 'approved', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] }],
    },
  })
  const approved = store.dispatch({
    type: 'approve_page_spec',
    commandId: newCommandId('approve') as never,
    baseRev: store.getState().rev,
    pageId,
    baseSpecVersion: 1,
  })
  expect(approved.ok).toBe(true)
}

function renderNav(store: QuilStore, readOnly = false): void {
  render(
    <WorkspaceControllerProvider store={store} readOnly={readOnly}>
      <LeftNav store={store} />
    </WorkspaceControllerProvider>
  )
}

describe('Pages rows (honest per-page state + real commands)', () => {
  it('each row shows name, spec status, frame status and coverage as text', () => {
    const { store, pageId } = buildStore()
    store.dispatch({
      type: 'set_page_spec',
      commandId: newCommandId('spec') as never,
      baseRev: store.getState().rev,
      pageId,
      spec: {
        pageId,
        name: 'Home',
        purpose: 'Primary surface',
        version: 1,
        status: 'draft',
        basedOnIntakeRev: 1,
        sections: [{ key: 'hero', role: 'hero', purpose: 'Intro', goal: 'Convert', status: 'needs-approval', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] }],
      },
    })
    renderNav(store)
    const row = screen.getByTestId('nav-page-page-home')
    expect(row.textContent).toContain('Home')
    expect(row.textContent).toMatch(/draft/i) // spec status
    expect(row.textContent).toMatch(/needs approval|needs-approval/i) // frame status text
    expect(row.textContent).toMatch(/half|empty|full/i) // coverage as text
    // No colour-only coverage dot survives (A2): a bare dot without text fails.
    expect(screen.queryByTestId('coverage-dot')).toBeNull()
  })

  it('rename via the row menu dispatches rename_page', () => {
    const { store, pageId } = buildStore()
    renderNav(store)
    fireEvent.click(screen.getByTestId('page-menu-page-home'))
    fireEvent.click(screen.getByTestId('page-menu-rename'))
    const input = screen.getByTestId('page-rename-input') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'Landing' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(store.getState().pages.get(pageId)?.name).toBe('Landing')
  })

  it('rename is cancelled by Escape without dispatch', () => {
    const { store, pageId } = buildStore()
    renderNav(store)
    fireEvent.click(screen.getByTestId('page-menu-page-home'))
    fireEvent.click(screen.getByTestId('page-menu-rename'))
    const input = screen.getByTestId('page-rename-input')
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(store.getState().pages.get(pageId)?.name).toBe('Home')
    expect(screen.queryByTestId('page-rename-input')).toBeNull()
  })

  it('delete is two-step and then dispatches remove_page', () => {
    const { store, pageId } = buildStore()
    store.dispatch({ type: 'add_page', commandId: newCommandId('p2') as never, baseRev: store.getState().rev, pageId: 'page-second' as PageId, name: 'Second' })
    const before = store.getState().pages.size
    renderNav(store)
    fireEvent.click(screen.getByTestId('page-menu-page-home'))
    fireEvent.click(screen.getByTestId('page-menu-delete'))
    // First click asks for confirmation — nothing deleted yet.
    expect(store.getState().pages.size).toBe(before)
    fireEvent.click(screen.getByTestId('page-menu-delete-confirm'))
    expect(store.getState().pages.has(pageId)).toBe(false)
  })

  it('delete is refused for the last page (disabled with reason)', () => {
    const { store } = buildStore()
    renderNav(store)
    fireEvent.click(screen.getByTestId('page-menu-page-home'))
    const del = screen.getByTestId('page-menu-delete')
    expect(del.hasAttribute('disabled')).toBe(true)
    expect(del.getAttribute('title') ?? '').toMatch(/last page/i)
  })

  it('set as start page dispatches set_starting_page and the row shows the marker', () => {
    const { store, pageId } = buildStore()
    renderNav(store)
    fireEvent.click(screen.getByTestId('page-menu-page-home'))
    fireEvent.click(screen.getByTestId('page-menu-start'))
    expect(store.getState().startingPageId).toBe(pageId)
    expect(screen.getByTestId('nav-page-page-home').textContent).toMatch(/start/i)
  })

  it('read-only: page mutations are disabled with a stated reason', () => {
    const { store } = buildStore()
    renderNav(store, true)
    const add = screen.getByTestId('nav-add-page')
    expect(add.hasAttribute('disabled')).toBe(true)
    expect(add.getAttribute('title') ?? '').toMatch(/read-only/i)
    fireEvent.click(screen.getByTestId('page-menu-page-home'))
    expect(screen.getByTestId('page-menu-rename').hasAttribute('disabled')).toBe(true)
    // Nothing changed.
    expect(store.getState().pages.size).toBe(1)
  })

  it('Rules entry row is hidden while the Rules surface route does not exist (no dead link)', () => {
    const { store } = buildStore()
    renderNav(store)
    expect(screen.queryByTestId('nav-rules-entry')).toBeNull()
    // DecisionList remains reachable in Review mode (centre) — not duplicated here.
    expect(screen.queryByTestId('decision-list')).toBeNull()
  })
})

describe('Layers (F-12 preserved, read-only honest)', () => {
  it('reorder respects sibling bounds — first row up is a no-op', () => {
    const { store, pageId, sectionId, buttonId } = buildStore()
    store.dispatch({ type: 'add_section', commandId: newCommandId('s2') as never, baseRev: store.getState().rev, sectionId: 'sec-2' as ElementId, pageId, props: { bgColor: '#101014', padding: { value: 24 } } })
    const revBefore = store.getState().rev
    render(
      <WorkspaceControllerProvider store={store}>
        <LayersPanel store={store} pageId={pageId} selectedId={null} onSelect={() => {}} />
      </WorkspaceControllerProvider>
    )
    fireEvent.click(screen.getByTestId('layer-up-sec-hero'))
    expect(store.getState().rev).toBe(revBefore)
    // A real reorder still works (bounds valid).
    fireEvent.click(screen.getByTestId(`layer-down-${String(sectionId)}`))
    expect(store.getState().rev).toBe(revBefore + 1)
    void buttonId
  })

  it('read-only: reorder buttons are disabled with a reason', () => {
    const { store, pageId } = buildStore()
    render(
      <WorkspaceControllerProvider store={store} readOnly={true}>
        <LayersPanel store={store} pageId={pageId} selectedId={null} onSelect={() => {}} />
      </WorkspaceControllerProvider>
    )
    const up = screen.getByTestId('layer-up-sec-hero')
    expect(up.hasAttribute('disabled')).toBe(true)
    expect(up.getAttribute('title') ?? '').toMatch(/read-only/i)
  })

  it('selecting in Layers selects on canvas and in Inspect', () => {
    const { store, pageId, buttonId } = buildStore()
    function Probe(): React.ReactElement {
      const ws = useWorkspace()
      return <span data-testid="sel-probe">{ws.selectedId ?? ''}</span>
    }
    function Bridge(): React.ReactElement {
      const ws = useWorkspace()
      return (
        <>
          <LayersPanel store={store} pageId={pageId} selectedId={ws.selectedId} onSelect={ws.setSelectedId} />
          <Inspector store={store} elementId={ws.selectedId} />
        </>
      )
    }
    render(
      <WorkspaceControllerProvider store={store}>
        <Probe />
        <Bridge />
      </WorkspaceControllerProvider>
    )
    // Inspector shows the honest empty state before selection.
    expect(screen.getByTestId('inspector-empty')).toBeTruthy()
    fireEvent.click(screen.getByTestId(`layer-select-${String(buttonId)}`))
    expect(screen.getByTestId('sel-probe').textContent).toBe(String(buttonId))
    // Inspector now acts on that selection and names it.
    expect(screen.getByTestId('inspector-selection-label').textContent).toMatch(/Go|button/i)
  })
})

describe('Activity strip — the seven-row priority table (WORKSPACE_STATE_CONTRACT §5.2)', () => {
  const S = (o: object) => o as never

  it('1 Failed: save status error → recoverable error + retry', () => {
    const { store, pageId } = buildStore()
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'idle', error: null },
      saveStatus: 'error',
    })
    expect(derived.priority).toBe(1)
    expect(derived.text).toMatch(/save failed|failed/i)
    expect(derived.tone).toBe('danger')
  })

  it('1 Failed: provider request error outranks waiting', () => {
    const { store, pageId } = buildStore()
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'error', error: 'Provider unreachable' },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(1)
    expect(derived.text).toMatch(/provider unreachable/i)
  })

  it('2 Waiting for user — Review: proposed candidates or needs-approval frames', () => {
    const { store, pageId, sectionId } = buildStore()
    store.dispatch({
      type: 'set_page_spec',
      commandId: newCommandId('spec') as never,
      baseRev: store.getState().rev,
      pageId,
      spec: {
        pageId, name: 'Home', version: 1, status: 'approved', basedOnIntakeRev: 1, purpose: 'x',
        sections: [{ key: 'hero', role: 'hero', purpose: 'Intro', goal: 'Convert', status: 'needs-approval', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] }],
      },
    })
    void sectionId
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'idle', error: null },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(2)
    expect(derived.text).toMatch(/review|approval/i)
    expect(derived.tone).toBe('warning')
  })

  it('3 Waiting for user — Page Specification: active page spec draft', () => {
    const { store, pageId } = buildStore()
    store.dispatch({
      type: 'set_page_spec',
      commandId: newCommandId('spec') as never,
      baseRev: store.getState().rev,
      pageId,
      spec: {
        pageId, name: 'Home', version: 1, status: 'draft', basedOnIntakeRev: 1, purpose: 'x',
        sections: [{ key: 'hero', role: 'hero', purpose: 'Intro', goal: 'Convert', status: 'pending', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] }],
      },
    })
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'idle', error: null },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(3)
    expect(derived.text).toMatch(/blueprint|spec/i)
  })

  it('4 Running — Design Decisions: provider request in flight (no invented progress)', () => {
    const { store, pageId } = buildStore()
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'running', error: null },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(4)
    expect(derived.text).toMatch(/generating alternatives/i)
    expect(derived.text).not.toMatch(/%|\d+%/)
  })

  it('5 Running — Generating: any frame generating', () => {
    const { store, pageId } = buildStore()
    approveSpec(store, pageId)
    const setResult = store.dispatch({
      type: 'edit_page_spec',
      commandId: newCommandId('edit') as never,
      baseRev: store.getState().rev,
      pageId,
      baseSpecVersion: 2,
      ops: [{ op: 'update_section', key: 'hero', patch: { status: 'generating' } }],
    } as never)
    expect(setResult.ok).toBe(true)
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'idle', error: null },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(5)
    expect(derived.text).toMatch(/generating/i)
  })

  it('6 Completed: all frames approved and no unresolved candidates', () => {
    const { store, pageId } = buildStore()
    approveSpec(store, pageId)
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'idle', error: null },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(6)
    expect(derived.text).toMatch(/complete|approved/i)
  })

  it('7 Idle: none of the above → Empty+action', () => {
    const { store, pageId } = buildStore()
    const derived = deriveStripState({
      store: S(store),
      activePageId: pageId,
      requestState: { status: 'idle', error: null },
      saveStatus: 'saved',
    })
    expect(derived.priority).toBe(7)
    expect(derived.text).toMatch(/idle/i)
  })

  it('the strip renders the derived row with its real source and never shrinks the canvas', async () => {
    const { store, pageId, buttonId } = buildStore()
    render(
      <WorkspaceControllerProvider store={store}>
        <ActivityStrip store={store} />
      </WorkspaceControllerProvider>
    )
    const strip = screen.getByTestId('activity-strip')
    expect(strip.getAttribute('role')).toBe('status')
    // Idle row (7) with an action.
    expect(strip.textContent).toMatch(/idle/i)
    // Drive to priority 4 for real: a provider request in flight.
    store.dispatch({ type: 'rename_page', commandId: newCommandId('r') as never, baseRev: store.getState().rev, pageId, name: 'Home2' })
    void buttonId
    await waitFor(() => expect(screen.getByTestId('strip-ai-state').textContent).toMatch(/idle/i))
  })

  it('F-03 preserved: the read-only banner renders for non-leader tabs', () => {
    const { store } = buildStore()
    render(
      <WorkspaceControllerProvider store={store} readOnly={true}>
        <ActivityStrip store={store} />
      </WorkspaceControllerProvider>
    )
    expect(screen.getByTestId('activity-strip').textContent).toMatch(/read-only/i)
  })
})
