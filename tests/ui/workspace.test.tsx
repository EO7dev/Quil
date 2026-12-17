import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { CanvasCol } from '../../src/app/workspace/CanvasCol'
import { LeftNav } from '../../src/app/workspace/LeftNav'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { Workspace } from '../../src/pages/Workspace'
import { Router } from '../../src/router'
import { setStoredProviderConfig, type ProviderConfig } from '../../src/engine/ai/byok'

const VALID_CONFIG: ProviderConfig = {
  provider: 'anthropic',
  baseUrl: 'https://api.anthropic.com',
  model: 'claude-sonnet-4-5',
  apiKey: 'sk-test-fixture',
}

// testing-library's auto-cleanup only runs when vitest globals are enabled;
// without it, renders leak between tests and duplicate text matches.
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  setStoredProviderConfig(null)
})

beforeEach(() => {
  setStoredProviderConfig(null)
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {})
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
})

function makeStore(): QuilStore {
  const state = createProjectState('proj-test' as ProjectId, 'Test project')
  const store = new QuilStore(state)
  const pageId = 'page-invoices' as PageId

  let result = store.dispatch({
    type: 'add_page',
    commandId: newCommandId('page') as never,
    baseRev: store.getState().rev,
    pageId,
    name: 'Invoices',
  })
  expect(result.ok).toBe(true)

  result = store.dispatch({
    type: 'add_section',
    commandId: newCommandId('section') as never,
    baseRev: store.getState().rev,
    sectionId: 'sec-invoices' as ElementId,
    pageId,
    props: { bgColor: '#101014', padding: { value: 24 } },
  })
  expect(result.ok).toBe(true)

  result = store.dispatch({
    type: 'add_element',
    commandId: newCommandId('el') as never,
    baseRev: store.getState().rev,
    elementId: 'el-invoices-title' as ElementId,
    parentId: 'sec-invoices' as ElementId,
    kind: 'heading',
    props: { text: 'Your invoices', level: 2 },
  })
  expect(result.ok).toBe(true)

  return store
}

describe('command bus: undo/redo', () => {
  it('undoes and redoes a committed change', () => {
    const store = makeStore()
    const elementId = 'el-invoices-title' as ElementId
    expect(store.getState().nodes.has(elementId)).toBe(true)

    // undo/redo schemas are strict — they take no baseRev. One undo steps back
    // exactly one command (the last one: add_element).
    const undoResult = store.dispatch({ type: 'undo', commandId: newCommandId('undo') as never })
    expect(undoResult.ok).toBe(true)
    expect(store.getState().nodes.has(elementId)).toBe(false)

    const redoResult = store.dispatch({ type: 'redo', commandId: newCommandId('redo') as never })
    expect(redoResult.ok).toBe(true)
    expect(store.getState().nodes.has(elementId)).toBe(true)
  })

  it('rejects an undo command carrying a baseRev (strict schema)', () => {
    const store = makeStore()
    const result = store.dispatch({
      type: 'undo',
      commandId: newCommandId('undo') as never,
      baseRev: store.getState().rev,
    } as never)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('INVALID_COMMAND')
  })

  it('is idempotent when the same command id is replayed', () => {
    const store = makeStore()
    const commandId = newCommandId('undo') as never
    const first = store.dispatch({ type: 'undo', commandId })
    expect(first.ok).toBe(true)
    const revAfterFirst = store.getState().rev
    const second = store.dispatch({ type: 'undo', commandId })
    expect(second.ok).toBe(true)
    // Replay must not change state again.
    expect(store.getState().rev).toBe(revAfterFirst)
  })
})

describe('canvas renders the document', () => {
  it('shows pages from the store, not hardcoded demo screens (Pages list owns page switching)', () => {
    const store = makeStore()
    render(
      <WorkspaceControllerProvider store={store}>
        <LeftNav store={store} />
      </WorkspaceControllerProvider>
    )

    // The page from the document is present in the Pages list.
    expect(screen.getByText('Invoices')).toBeTruthy()
    // The old hardcoded demo screens are gone.
    expect(screen.queryByText('Clients')).toBeNull()
    expect(screen.queryByText('Home')).toBeNull()
  })

  it('renders resolved element content on the canvas', () => {
    const store = makeStore()
    render(
      <WorkspaceControllerProvider store={store}>
        <CanvasCol store={store} />
      </WorkspaceControllerProvider>
    )
    // Role-specific query: the text appears on the heading, and its ancestor
    // section has the same text content, so a bare text query matches twice.
    expect(screen.getByRole('heading', { name: 'Your invoices' })).toBeTruthy()
  })

  it('shows an empty state when the page has no sections', () => {
    const store = new QuilStore(createProjectState('proj-empty' as ProjectId, 'Empty'))
    store.dispatch({
      type: 'add_page',
      commandId: newCommandId('page') as never,
      baseRev: store.getState().rev,
      pageId: 'page-empty' as PageId,
      name: 'Empty page',
    })
    render(
      <WorkspaceControllerProvider store={store}>
        <CanvasCol store={store} />
      </WorkspaceControllerProvider>
    )
    // The page name shows both in the tab strip and in the empty-state copy.
    expect(screen.getAllByText(/Empty page/).length).toBeGreaterThan(0)
    expect(screen.getByText(/no sections on this page yet/i)).toBeTruthy()
  })
})

describe('workspace route', () => {
  it('fails closed on a malformed project id', () => {
    render(
      <MemoryRouter initialEntries={['/p/UPPERCASE-and-too-long-for-the-schema']}>
        <Routes>
          <Route path="/p/:projectId" element={<Workspace />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByTestId('workspace-invalid-id')).toBeTruthy()
    expect(screen.getByText('Invalid project link')).toBeTruthy()
  })

  it('does not start without BYOK: the route shows the Connect-a-model gate (SCR-003 revised)', () => {
    // Config is session-only memory; beforeEach cleared it.
    render(
      <MemoryRouter initialEntries={['/p/proj-abc-123']}>
        <Routes>
          <Route path="/p/:projectId" element={<Workspace />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByTestId('workspace-byok-gate')).toBeTruthy()
    expect(screen.getByTestId('connect-model')).toBeTruthy()
    expect(screen.getByTestId('connect-model-settings').textContent).toMatch(/Settings/)
    // The Shell never mounts — no canvas, no AI surface.
    expect(screen.queryByTestId('workspace-root')).toBeNull()
    expect(screen.queryByTestId('workspace-invalid-id')).toBeNull()
  })

  it('starts once BYOK is set: the gate is gone and the Shell mounts', () => {
    setStoredProviderConfig(VALID_CONFIG)
    render(
      <MemoryRouter initialEntries={['/p/proj-abc-123']}>
        <Routes>
          <Route path="/p/:projectId" element={<Workspace />} />
        </Routes>
      </MemoryRouter>
    )
    // No gate, no invalid-id screen — the workspace path is live. (The Shell
    // itself renders its own loading/empty state for an unknown project.)
    expect(screen.queryByTestId('workspace-byok-gate')).toBeNull()
    expect(screen.queryByTestId('workspace-invalid-id')).toBeNull()
  })
})

describe('app router (entry surface)', () => {
  // The shipped bug: index.tsx rendered <Shell/> directly, so only the
  // workspace existed in the browser and every other route was unreachable.
  // Router owns a BrowserRouter, so each case sets the URL before rendering.
  it('routes / to the landing page, not the workspace', () => {
    window.history.pushState({}, '', '/')
    render(<Router />)
    expect(screen.getByText('Design a product that grows with you')).toBeTruthy()
    expect(screen.queryByTestId('canvas-card')).toBeNull()
  })

  it('routes /new to the intake flow with the BYOK gate', async () => {
    window.history.pushState({}, '', '/new')
    render(<Router />)
    expect(await screen.findByTestId('intake-flow')).toBeTruthy()
    // Unconfigured: the gate is the honest Connect-a-model state.
    expect(screen.getByTestId('connect-model')).toBeTruthy()
    expect(screen.getByTestId('connect-model-settings').textContent).toMatch(/Settings/)
  })

  it('routes /projects to the projects page', () => {
    window.history.pushState({}, '', '/projects')
    render(<Router />)
    expect(screen.getByText('Projects', { selector: 'h1' })).toBeTruthy()
  })

  it('routes /settings to the settings page', () => {
    window.history.pushState({}, '', '/settings')
    render(<Router />)
    expect(screen.getByText('Settings', { selector: 'h1' })).toBeTruthy()
  })

  it('routes an unknown path back to landing', () => {
    window.history.pushState({}, '', '/nope')
    render(<Router />)
    expect(screen.getByText('Design a product that grows with you')).toBeTruthy()
  })
})
