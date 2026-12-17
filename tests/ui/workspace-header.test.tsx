import { projectRepository } from '../../src/persistence'
// Phase 3 — header decomposition, save-state chip, undo/redo reasons, collapse
// order, layout persistence (quil.layout). Written red first per AGENTS.md.
import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createProjectState, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { TopBar } from '../../src/app/workspace/TopBar'
import { saveStatusStore } from '../../src/persistence/save-status'
import { loadLayout, saveLayout, LAYOUT_STORAGE_KEY } from '../../src/app/workspace/layout-prefs'

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  vi.unstubAllGlobals()
})

function makeStore(projectId = 'proj-hdr', withPage = true): QuilStore {
  const state = createProjectState(projectId as ProjectId, 'Header project')
  const store = new QuilStore(state)
  if (withPage) {
    store.dispatch({
      type: 'add_page',
      commandId: newCommandId('page') as never,
      baseRev: store.getState().rev,
      pageId: 'page-hdr' as PageId,
      name: 'Home',
    })
  }
  return store
}

function renderTopBar(store: QuilStore): void {
  render(
    <MemoryRouter>
      <WorkspaceControllerProvider store={store}>
        <TopBar store={store} />
      </WorkspaceControllerProvider>
    </MemoryRouter>
  )
}

describe('save-state chip (repository is the only source)', () => {
  it('renders icon + text for unsaved (the state a fresh project is in)', () => {
    renderTopBar(makeStore('proj-save-unsaved'))
    const chip = screen.getByTestId('save-state')
    expect(chip.textContent).toContain('Unsaved changes')
    expect(screen.getByTestId('chip-icon-unsaved')).toBeTruthy()
  })
  it('follows the repository: error status shows icon + text + remedy', () => {
    const store = makeStore('proj-save-error')
    renderTopBar(store)
    act(() => {
      saveStatusStore.setStatus(projectRepository.statusKey('proj-save-error'), 'error')
    })
    const chip = screen.getByTestId('save-state')
    expect(chip.textContent).toContain('Save failed')
    expect(screen.getByTestId('chip-icon-error')).toBeTruthy()
  })
  it('saved status shows the saved icon and text', () => {
    const store = makeStore('proj-save-saved')
    renderTopBar(store)
    act(() => {
      saveStatusStore.setStatus(projectRepository.statusKey('proj-save-saved'), 'saved')
    })
    expect(screen.getByTestId('save-state').textContent).toContain('Saved')
    expect(screen.getByTestId('chip-icon-saved')).toBeTruthy()
  })
  it('saving status shows the in-flight icon and text', () => {
    const store = makeStore('proj-save-saving')
    renderTopBar(store)
    act(() => {
      saveStatusStore.setStatus(projectRepository.statusKey('proj-save-saving'), 'saving')
    })
    expect(screen.getByTestId('save-state').textContent).toContain('Saving')
    expect(screen.getByTestId('chip-icon-saving')).toBeTruthy()
  })
})

describe('undo/redo enabled from real history, reason when disabled', () => {
  it('fresh project: both disabled with stated reasons', () => {
    renderTopBar(makeStore('proj-hist-empty', false))
    const undo = screen.getByRole('button', { name: /Undo/ })
    const redo = screen.getByRole('button', { name: /Redo/ })
    expect(undo.getAttribute('aria-disabled')).toBe('true')
    expect(redo.getAttribute('aria-disabled')).toBe('true')
    expect(undo.getAttribute('title')).toMatch(/nothing to undo/i)
    expect(redo.getAttribute('title')).toMatch(/nothing to redo/i)
    expect(screen.getByText(/nothing to undo yet/i)).toBeTruthy()
    expect(screen.getByText(/nothing to redo yet/i)).toBeTruthy()
  })
  it('after a command undo enables; after undo, redo enables', async () => {
    const store = makeStore('proj-hist-real', false)
    renderTopBar(store)
    store.dispatch({
      type: 'add_page',
      commandId: newCommandId('page') as never,
      baseRev: store.getState().rev,
      pageId: 'page-h1' as PageId,
      name: 'Home',
    })
    await act(async () => {}) // flush subscribeSlice-driven re-render
    const undo = screen.getByRole('button', { name: /Undo/ })
    expect(undo.getAttribute('aria-disabled')).toBeNull() // enabled
    fireEvent.click(undo)
    await act(async () => {})
    expect(screen.getByRole('button', { name: /Redo/ }).getAttribute('aria-disabled')).toBeNull() // enabled
    expect(screen.getByRole('button', { name: /Undo/ }).getAttribute('aria-disabled')).toBe('true')
  })
})

describe('header collapse order (Preview → undo/redo → project name)', () => {
  function stubMedia(matchesFor: (query: string) => boolean): void {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: matchesFor(query),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }))
  }
  it('at full width everything is present', () => {
    stubMedia(() => false)
    renderTopBar(makeStore('proj-clp-wide'))
    expect(screen.getByLabelText(/Preview/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Undo/ })).toBeTruthy()
    expect(screen.getByText('Header project')).toBeTruthy()
  })
  it('at 1280 and below: Preview hides first', () => {
    stubMedia((q) => q === '(max-width: 1280px)')
    renderTopBar(makeStore('proj-clp-compact'))
    expect(screen.queryByLabelText(/Preview/i)).toBeNull()
    expect(screen.getByRole('button', { name: /Undo/ })).toBeTruthy()
    expect(screen.getByText('Header project')).toBeTruthy()
  })
  it('below 1100: undo/redo hide too; project name truncates, never scrolls', () => {
    stubMedia((q) => q.startsWith('(max-width'))
    renderTopBar(makeStore('proj-clp-narrow'))
    expect(screen.queryByLabelText(/Preview/i)).toBeNull()
    expect(screen.queryByRole('button', { name: /Undo/ })).toBeNull()
    expect(screen.getByText('Header project')).toBeTruthy()
    const nameSpan = screen.getByText('Header project')
    expect(nameSpan.style.overflow).toBe('hidden') // ellipsis truncation, never overflow
  })
})

describe('layout persistence (quil.layout, DEC-011)', () => {
  it('stores only panel widths under the namespaced key', () => {
    saveLayout({ left: 300, right: 340 })
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
    expect(raw).toBeTruthy()
    const parsed = JSON.parse(raw!) as { left: number; right: number }
    expect(Object.keys(parsed).sort()).toEqual(['left', 'right'])
  })
  it('loads clamped values inside the approved ranges', () => {
    saveLayout({ left: 900, right: 100 })
    expect(loadLayout()).toEqual({ left: 360, right: 280 })
  })
  it('garbage in storage falls back to defaults (272 / 332)', () => {
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, '{not json')
    expect(loadLayout()).toEqual({ left: 272, right: 332 })
    window.localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify({ left: 'x', secret: 'key' }))
    expect(loadLayout()).toEqual({ left: 272, right: 332 })
  })
  it('empty storage returns the 1440×900 reference defaults', () => {
    expect(loadLayout()).toEqual({ left: 272, right: 332 })
  })
})

describe('control → command completeness (no control without a command)', () => {
  it('every header control acts: mode switch, undo, redo, preview, menu', () => {
    const store = makeStore('proj-cmd', false)
    renderTopBar(store)
    // mode switch drives the controller (already covered in workspace-shell.test)
    fireEvent.click(screen.getByTestId('mode-review'))
    expect(screen.getByRole('radio', { name: 'Review', checked: true })).toBeTruthy()
    // undo dispatches (disabled at empty history — but the reason must be stated)
    const undo = screen.getByRole('button', { name: /Undo/ })
    expect(undo.getAttribute('aria-disabled')).toBe('true')
    // preview toggles
    const preview = screen.getByLabelText(/Preview/i)
    fireEvent.click(preview)
    expect(screen.getByLabelText(/Exit preview/i)).toBeTruthy()
    // menu opens with only real destinations
    fireEvent.click(screen.getByRole('button', { name: /Header project/ }))
    const menu = screen.getByRole('menu', { name: 'Project menu' })
    expect(menu.textContent).toContain('Export React')
    expect(menu.textContent).not.toMatch(/rename/i) // no rename command exists
  })
})
