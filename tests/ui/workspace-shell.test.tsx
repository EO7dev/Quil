// tests/ui/workspace-shell.test.tsx
// Recomposed workspace (IMP-004…011): controller owns mode/dock/selection;
// left nav = Pages/Layers/Rules; right dock = Build/Inspect; activity strip
// carries text statuses; preview is read-only;ToolStrip hides no-op tools.

import { describe, expect, it, afterEach } from 'vitest'
import fs from 'node:fs'
import { render, screen, fireEvent, cleanup } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { WorkspaceControllerProvider, useWorkspace } from '../../src/app/workspace/controller'
import { TopBar } from '../../src/app/workspace/TopBar'
import { ActivityStrip } from '../../src/app/workspace/ActivityStrip'
import { LeftNav } from '../../src/app/workspace/LeftNav'
import { RightDock } from '../../src/app/workspace/RightDock'
import { ToolStrip } from '../../src/app/workspace/ToolStrip'
import { CanvasCol } from '../../src/app/workspace/CanvasCol'
import { Button } from '../../src/ui/primitives/Button'
import { BlueprintEditor } from '../../src/app/workspace/BlueprintEditor'
import { Workspace } from '../../src/pages/Workspace'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

afterEach(() => {
  cleanup()
})

function makeStore(): QuilStore {
  const state = createProjectState('proj-test' as ProjectId, 'Test project')
  const store = new QuilStore(state)
  const pageId = 'page-invoices' as PageId
  store.dispatch({
    type: 'add_page',
    commandId: newCommandId('page') as never,
    baseRev: store.getState().rev,
    pageId,
    name: 'Invoices',
  })
  store.dispatch({
    type: 'add_section',
    commandId: newCommandId('section') as never,
    baseRev: store.getState().rev,
    sectionId: 'sec-home' as ElementId,
    pageId,
    props: { bgColor: '#101014', padding: { value: 24 } },
  })
  store.dispatch({
    type: 'add_element',
    commandId: newCommandId('el') as never,
    baseRev: store.getState().rev,
    elementId: 'el-cta' as ElementId,
    parentId: 'sec-home' as ElementId,
    kind: 'button',
    props: { label: 'Get Started', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })
  return store
}

/** Probe that exposes the controller state for assertions. */
function ControllerProbe(): React.ReactElement {
  const ws = useWorkspace()
  return (
    <>
      <div data-testid="probe" data-mode={ws.mode} data-dock-tab={ws.dockTab} data-selected={ws.selectedId ?? ''} data-preview={ws.previewOpen} />
      <button type="button" aria-label="Open preview in test" data-testid="probe-open-preview" onClick={() => ws.setPreviewOpen(true)} />
    </>
  )
}

function renderNav(store: QuilStore): void {
  render(
    <WorkspaceControllerProvider store={store}>
      <ControllerProbe />
      <LeftNav store={store} />
    </WorkspaceControllerProvider>
  )
}

describe('left navigation (Pages / Layers / Rules)', () => {
  it('lists document pages with honest section counts', () => {
    renderNav(makeStore())
    expect(screen.getByTestId('nav-page-page-invoices')).toBeTruthy()
    expect(screen.getByText('1 section')).toBeTruthy()
  })

  it('adds a page through the real add_page command', () => {
    const store = makeStore()
    renderNav(store)
    fireEvent.click(screen.getByRole('button', { name: /New page/ }))
    expect(store.getState().pages.size).toBe(2)
    expect(screen.getAllByTestId(/^nav-page-page/).length).toBeGreaterThanOrEqual(2)
  })

  it('selects a page as the active page', () => {
    renderNav(makeStore())
    fireEvent.click(screen.getByTestId('nav-page-page-invoices'))
    expect(screen.getByTestId('probe').getAttribute('data-selected') ?? '').toBe('')
    // active page marker is set (aria-current)
    expect(screen.getByTestId('nav-page-page-invoices').getAttribute('aria-current')).toBe('page')
  })

  it('Layers tab shows the layer tree and Rules opens its central workspace surface', () => {
    renderNav(makeStore())
    fireEvent.click(screen.getByTestId('nav-layers'))
    expect(screen.getByText('Get Started')).toBeTruthy()
    fireEvent.click(screen.getByTestId('probe-open-preview'))
    expect(screen.getByTestId('probe').getAttribute('data-preview')).toBe('true')
    fireEvent.click(screen.getByTestId('nav-rules'))
    expect(screen.getByTestId('probe').getAttribute('data-mode')).toBe('rules')
    expect(screen.getByTestId('probe').getAttribute('data-preview')).toBe('false')
  })

  it('shows an honest empty state when the project has no pages', () => {
    const store = new QuilStore(createProjectState('proj-empty' as ProjectId, 'Empty'))
    renderNav(store)
    expect(screen.getByText(/No pages yet/)).toBeTruthy()
  })
})

describe('right contextual dock (Build / Inspect)', () => {
  it('Build is the default tab and shows the generate surface', () => {
    const store = makeStore()
    render(
      <MemoryRouter>
        <WorkspaceControllerProvider store={store}>
          <ControllerProbe />
          <RightDock store={store} />
        </WorkspaceControllerProvider>
      </MemoryRouter>
    )
    expect(screen.getByTestId('probe').getAttribute('data-dock-tab')).toBe('build')
    expect(screen.getByTestId('generate-panel')).toBeTruthy()
  })

  it('switching to Inspect without a selection shows the honest empty state', () => {
    const store = makeStore()
    render(
      <MemoryRouter>
        <WorkspaceControllerProvider store={store}>
          <RightDock store={store} />
        </WorkspaceControllerProvider>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByTestId('dock-inspect'))
    expect(screen.getByText('Nothing selected')).toBeTruthy()
  })
})

describe('header and activity strip', () => {
  it('renders the mode switch with three modes and the live save state', () => {
    const store = makeStore()
    render(
      <MemoryRouter>
        <WorkspaceControllerProvider store={store}>
          <ControllerProbe />
          <TopBar store={store} />
          <ActivityStrip store={store} />
        </WorkspaceControllerProvider>
      </MemoryRouter>
    )
    expect(screen.getByTestId('mode-blueprint')).toBeTruthy()
    expect(screen.getByTestId('mode-design')).toBeTruthy()
    expect(screen.getByTestId('mode-review')).toBeTruthy()
    expect(screen.queryByTestId('mode-rules')).toBeNull()
    expect(screen.getByTestId('save-state').textContent).toContain('Unsaved changes')
    expect(screen.getByTestId('activity-strip').textContent).toContain('Unsaved changes')
  })

  it('mode switch drives the controller without touching the document', () => {
    const store = makeStore()
    const revBefore = store.getState().rev
    render(
      <MemoryRouter>
        <WorkspaceControllerProvider store={store}>
          <ControllerProbe />
          <TopBar store={store} />
        </WorkspaceControllerProvider>
      </MemoryRouter>
    )
    fireEvent.click(screen.getByTestId('mode-blueprint'))
    expect(screen.getByTestId('probe').getAttribute('data-mode')).toBe('blueprint')
    expect(store.getState().rev).toBe(revBefore)
  })

  it('undo and redo dispatch through the command bus', () => {
    const store = makeStore()
    render(
      <MemoryRouter>
        <WorkspaceControllerProvider store={store}>
          <TopBar store={store} />
        </WorkspaceControllerProvider>
      </MemoryRouter>
    )
    expect(store.getState().nodes.has('el-cta' as ElementId)).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(store.getState().nodes.has('el-cta' as ElementId)).toBe(false)
    fireEvent.click(screen.getByRole('button', { name: 'Redo' }))
    expect(store.getState().nodes.has('el-cta' as ElementId)).toBe(true)
  })
})

describe('canvas tool strip honesty (DEC-005)', () => {
  it('hides unavailable tools instead of shipping no-op buttons', () => {
    const store = makeStore()
    render(
      <WorkspaceControllerProvider store={store}>
        <ToolStrip store={store} pageId={'page-invoices' as PageId} />
      </WorkspaceControllerProvider>
    )
    expect(screen.getByRole('button', { name: /Select/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Frame/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /Hand/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Text/ })).toBeNull()
  })
})

describe('preview is read-only', () => {
  it('preview mode hides the tool strip and page switcher', () => {
    const store = makeStore()
    render(
      <WorkspaceControllerProvider store={store}>
        <CanvasCol store={store} preview />
      </WorkspaceControllerProvider>
    )
    expect(screen.getByText('Get Started')).toBeTruthy()
    expect(screen.getByTestId('artboard').classList.contains('quil-artboard')).toBe(true)
    expect((screen.getByText('Get Started') as HTMLElement).style.color).toBe('rgb(245, 243, 236)')
    expect((screen.getByText('Get Started') as HTMLElement).style.fontSize).toBe('14px')
    expect(screen.queryByTestId('quick-tool-select')).toBeNull()
  })
})

describe('workspace typography and contrast', () => {
  it('sets a 17px minimum workspace type scale and an opaque white text token', () => {
    const base = fs.readFileSync('src/ui/base.css', 'utf8')
    const tokens = fs.readFileSync('src/ui/tokens.css', 'utf8')
    for (const token of ['--workspace-type-body', '--workspace-type-secondary', '--workspace-type-control', '--workspace-type-label', '--workspace-type-heading', '--workspace-type-data']) {
      const declaration = tokens.split(';').find(line => line.includes(token + ':'))
      expect(declaration?.split(token + ':').pop()?.trim(), token).toMatch(/^(?:17px|20px|1\.0625rem|1\.25rem)$/)
    }
    expect(tokens).toMatch(/--workspace-text:\s*#FFFFFF/i)
    expect(base).toContain('--type-body: var(--workspace-type-body)')
    expect(base).toContain('color: var(--workspace-text) !important')
    expect(base).toContain(':not(.quil-artboard, .quil-artboard *)')
    expect(base).toContain('.quil-workspace .quil-artboard')
  })

  it('keeps Quil’s accent unchanged and marks accent-filled text surfaces for the accessible foreground', () => {
    const base = fs.readFileSync('src/ui/base.css', 'utf8')
    const tokens = fs.readFileSync('src/ui/tokens.css', 'utf8')
    expect(tokens).toMatch(/--accent:\s*#8BA7FF/i)
    expect(tokens).toMatch(/--accent-on-accent:\s*#0C1428/i)
    expect(base).toContain('.quil-accent-text')
    expect(base).toContain('.quil-accent-text:not(.quil-artboard *)')
    expect(base).toContain('color: var(--accent-on-accent) !important')
    const sources = {
      'BlueprintEditor': fs.readFileSync('src/app/workspace/BlueprintEditor.tsx', 'utf8'),
      'GeneratePanel': fs.readFileSync('src/app/workspace/GeneratePanel.tsx', 'utf8'),
      'Inspector': fs.readFileSync('src/app/workspace/Inspector.tsx', 'utf8'),
      'Lock': fs.readFileSync('src/app/workspace/Lock.tsx', 'utf8'),
      'RulesSurface': fs.readFileSync('src/app/workspace/RulesSurface.tsx', 'utf8'),
      'ScopeSheet': fs.readFileSync('src/app/workspace/ScopeSheet.tsx', 'utf8'),
      'ScreenTabs': fs.readFileSync('src/app/workspace/ScreenTabs.tsx', 'utf8'),
      'SitemapBoard': fs.readFileSync('src/app/workspace/SitemapBoard.tsx', 'utf8'),
      'ToolStrip': fs.readFileSync('src/app/workspace/ToolStrip.tsx', 'utf8'),
    }
    for (const [file, src] of Object.entries(sources)) {
      expect(src, file).toContain('quil-accent-text')
    }
  })

  it('marks only enabled, unpressed accent Buttons for the dark accent foreground', () => {
    render(
      <div className="quil-workspace">
        <Button variant="accent" className="consumer-class" data-testid="accent-button">Generate</Button>
        <Button variant="accent" isPressed data-testid="pressed-accent-button">Pressed</Button>
        <Button variant="accent" isDisabled data-testid="disabled-accent-button">Disabled</Button>
        <Button variant="accent" style={{ background: 'var(--panel)' }} data-testid="custom-fill-button">Custom fill</Button>
      </div>
    )
    expect(screen.getByTestId('accent-button').classList.contains('quil-accent-text')).toBe(true)
    expect(screen.getByTestId('accent-button').classList.contains('consumer-class')).toBe(true)
    expect(screen.getByTestId('pressed-accent-button').classList.contains('quil-accent-text')).toBe(false)
    expect(screen.getByTestId('disabled-accent-button').classList.contains('quil-accent-text')).toBe(false)
    expect(screen.getByTestId('custom-fill-button').classList.contains('quil-accent-text')).toBe(false)
  })

  it('does not apply the accent foreground to neutral controls nested inside an accent Blueprint row', () => {
    render(
      <div className="quil-workspace">
        <BlueprintEditor
          elements={[{ id: 'heading-1', kind: 'heading', label: 'Header' }]}
          onChange={() => undefined}
          onApprove={() => undefined}
        />
      </div>
    )
    const label = screen.getByText('Header')
    fireEvent.click(label)
    expect(label.classList.contains('quil-accent-text')).toBe(true)
    expect(label.parentElement?.querySelector('select')?.classList.contains('quil-accent-text')).toBe(false)
    expect(label.parentElement?.querySelectorAll('button.quil-accent-text')).toHaveLength(3)
  })
})

describe('workspace route recomposition', () => {
  it('fails closed on a malformed project id', () => {
    render(
      <MemoryRouter initialEntries={['/p/UPPERCASE-and-too-long-for-the-schema']}>
        <Routes>
          <Route path="/p/:projectId" element={<Workspace />} />
        </Routes>
      </MemoryRouter>
    )
    expect(screen.getByTestId('workspace-invalid-id')).toBeTruthy()
  })
})
