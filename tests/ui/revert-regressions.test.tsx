import * as images from '../../src/engine/package'
import { MemoryRouter } from 'react-router-dom'
import { ProjectMenu } from '../../src/app/workspace/TopBar'
import { LeftNav } from '../../src/app/workspace/LeftNav'
import { cleanup, render, screen, fireEvent, act } from '@testing-library/react'
import { afterEach, it, expect, vi } from 'vitest'
import { referenceProject, type PageId, type ElementId } from '../../src/core'
import { QuilStore } from '../../src/engine'
import { WorkspaceControllerProvider, useWorkspace } from '../../src/app/workspace/controller'
import { ToolStrip } from '../../src/app/workspace/ToolStrip'
import { CanvasCol } from '../../src/app/workspace/CanvasCol'
import { LayersPanel } from '../../src/app/workspace/LayersPanel'
import { Inspector } from '../../src/app/workspace/Inspector'
import { SpecPanel } from '../../src/app/intake-flow/SpecPanel'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
const home = 'page-home' as PageId
const about = 'page-about' as PageId
const heading = 'el-hero-heading' as ElementId
const byId = (id: string) => screen.getByTestId(id)
function Probe() {
  const ws = useWorkspace()
  return (
    <button
      data-testid="probe"
      onClick={() => {
        ws.setDockTab('build')
        ws.setDockOpen(false)
      }}
    >
      {String(ws.dockOpen)} {ws.dockTab} {ws.selectedId}
    </button>
  )
}
function mount(store = new QuilStore(referenceProject()), selected = heading) {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  render(
    <WorkspaceControllerProvider store={store}>
      <Probe />
      <CanvasCol store={store} />
      <Inspector store={store} elementId={selected} />
      <LayersPanel store={store} selectedId={selected} pageId={home} onSelect={vi.fn()} />
    </WorkspaceControllerProvider>,
  )
  return store
}

it('inserts a first section and text in one reversible revision', () => {
  const store = new QuilStore(referenceProject())
  render(
    <WorkspaceControllerProvider store={store}>
      <ToolStrip store={store} pageId={about} />
    </WorkspaceControllerProvider>,
  )
  fireEvent.click(byId('quick-tool-insert'))
  fireEvent.click(screen.getByTitle('Insert default element into this page'))
  const state = store.getState()
  expect(state.rev).toBe(1)
  const section = state.pages.get(about)?.sectionIds[0]
  const child = section && state.nodes.get(section)?.childIds[0]
  if (!child) throw Error('Expected the section and its first child')
  expect(state.nodes.get(child)?.kind).toBe('text')
  act(() => {
    expect(store.dispatch({ type: 'undo', commandId: 'undo-insert' }).ok).toBe(true)
  })
  expect(store.getState().pages.get(about)?.sectionIds).toEqual([])
  expect(store.getState().nodes.has(child)).toBe(false)
})
it('duplicates twice with unique IDs and rejects stale replay atomically', () => {
  const store = mount()
  const spy = vi.spyOn(store, 'dispatch')
  const start = store.getState()
  fireEvent.click(byId('inspector-duplicate'))
  fireEvent.click(byId('inspector-duplicate'))
  const current = store.getState()
  expect(current.nodes.size).toBe(start.nodes.size + 2)
  const batch = spy.mock.calls[0]?.[0] as { commands: Record<string, unknown>[] }
  expect(batch).not.toHaveProperty('baseRev')
  expect(batch.commands[0]).toMatchObject({ baseRev: start.rev })
  const replay = store.dispatch({
    ...batch,
    commandId: 'replay',
    commands: batch.commands.map((c) => ({ ...c, elementId: 'unused-copy', commandId: 'replay-add' })),
  })
  expect(replay.ok).toBe(false)
  expect(store.getState()).toBe(current)
})
it('refreshes nested labels and sibling order without changing root sections', () => {
  const store = mount()
  const input = byId('field-input-text')
  fireEvent.change(input, { target: { value: 'Updated heading' } })
  fireEvent.blur(input)
  expect(byId('layer-select-' + heading).textContent).toBe('Updated heading')
  fireEvent.click(byId('layer-down-' + heading))
  expect(byId('layer-row-el-hero-text').nextElementSibling).toBe(byId('layer-row-' + heading))
  fireEvent.click(byId('inspector-delete'))
  expect(store.getState().nodes.has(heading)).toBe(false)
  expect(screen.queryByTestId('layer-row-' + heading)).toBeNull()
})
it.each(['', 'invalid', '99'])('rolls back rejected numeric input %j', (raw) => {
  const store = mount()
  const field = byId('field-input-fontSize') as HTMLInputElement
  const original = field.value
  fireEvent.change(field, { target: { value: raw } })
  fireEvent.blur(field)
  expect(field.value).toBe(original)
  expect(store.getState().rev).toBe(0)
  expect(byId('inline-error')).toBeTruthy()
})
it('does not show a rejected colour as selected', () => {
  const store = mount(undefined, 'el-hero-cta' as ElementId)
  const contrast = byId('colour-contrast-bgColor').textContent
  const swatch = screen.getAllByTestId(/^swatch-.*-bgColor$/).at(-1)
  if (!swatch) throw Error('Expected a background swatch')
  fireEvent.click(swatch)
  expect(swatch.getAttribute('aria-pressed')).toBe('false')
  expect(byId('colour-contrast-bgColor').textContent).toBe(contrast)
  expect(store.getState().rev).toBe(0)
})
it('opens Inspect on double click without restoring inline tools', () => {
  mount()
  fireEvent.click(byId('probe'))
  fireEvent.doubleClick(byId('element-' + heading))
  expect(byId('probe').textContent).toBe('true inspect ' + heading)
  expect(screen.queryByLabelText('Edit text on canvas')).toBeNull()
  expect(document.querySelector('[data-resize-property], input[type=file]')).toBeNull()
  expect(screen.queryByLabelText('Project default')).toBeNull()
})
it('renders saved font ranges and preserves the surrounding text', () => {
  const store = new QuilStore(referenceProject())
  expect(
    store.dispatch({
      type: 'set_typography',
      commandId: 'range-font',
      targetId: heading,
      baseRev: 0,
      targetRev: 0,
      scope: 'instance',
      range: { start: 0, end: 6 },
      property: 'fontFamily',
      value: 'Archivo',
    }).ok,
  ).toBe(true)
  mount(store)
  const root = byId('element-' + heading)
  expect(root.querySelector('span')?.style.fontFamily).toBe('Archivo')
  expect(root.querySelector('span')?.textContent).toBe('Design')
  expect(root.textContent).toBe('Design once. Apply everywhere.')
})
it('saves the chosen blueprint element kind', () => {
  const store = new QuilStore(referenceProject())
  const spec = {
    pageId: about,
    name: 'About',
    purpose: 'Details',
    version: 1,
    sections: [
      {
        key: 'plans',
        role: 'pricing',
        purpose: 'Compare plans',
        goal: 'Choose',
        layout: 'centered',
        elements: [{ key: 'cta', kind: 'button', required: true, purpose: 'Buy' }],
      },
    ],
  }
  expect(
    store.dispatch({ type: 'set_page_spec', commandId: 'set-spec', baseRev: 0, pageId: about, spec }).ok,
  ).toBe(true)
  render(<SpecPanel store={store} pageId={about} onPageChange={vi.fn()} onApproved={vi.fn()} />)
  fireEvent.click(byId('spec-edit-toggle'))
  if (byId('spec-disclose-plans').getAttribute('aria-expanded') === 'false')
    fireEvent.click(byId('spec-disclose-plans'))
  fireEvent.change(screen.getByLabelText('New element type in plans'), { target: { value: 'image' } })
  fireEvent.change(screen.getByLabelText('New element key in plans'), { target: { value: 'photo' } })
  fireEvent.change(screen.getByLabelText('New element purpose in plans'), { target: { value: 'Show plans' } })
  fireEvent.click(byId('spec-add-element-plans'))
  expect(
    store
      .getState()
      .pageSpecs.get(about)
      ?.sections[0]?.elements.find((el) => el.key === 'photo')?.kind,
  ).toBe('image')
})

it('renders verified images, keeps alt text and releases object URLs', async () => {
  const state = referenceProject()
  for (const asset of state.assets.values()) asset.digest = 'a'.repeat(64)
  const read = vi
    .spyOn(images, 'readProjectImage')
    .mockResolvedValue(new Blob(['png'], { type: 'image/png' }))
  const revoke = vi.fn()
  class PreviewURL extends URL {
    static createObjectURL = vi.fn(() => 'blob:preview')
    static revokeObjectURL = revoke
  }
  vi.stubGlobal('URL', PreviewURL)
  mount(new QuilStore(state))
  const image = await screen.findByAltText('Placeholder artwork')
  expect(image.getAttribute('src')).toBe('blob:preview')
  expect(read).toHaveBeenCalledTimes(1)
  cleanup()
  expect(revoke).toHaveBeenCalledWith('blob:preview')
})
it('keeps an accessible fallback when asset verification fails', async () => {
  const state = referenceProject()
  for (const asset of state.assets.values()) asset.digest = 'a'.repeat(64)
  vi.spyOn(images, 'readProjectImage').mockRejectedValue(Error('corrupt image'))
  mount(new QuilStore(state))
  const fallback = await screen.findByRole('img', { name: 'Placeholder artwork' })
  expect(fallback.querySelector('img')).toBeNull()
  expect(fallback.textContent).toContain('Placeholder artwork')
})

it('keeps page navigation and source export without the reverted copy or package menus', () => {
  const store = new QuilStore(referenceProject())
  render(
    <MemoryRouter>
      <WorkspaceControllerProvider store={store}>
        <ProjectMenu store={store} />
        <LeftNav store={store} />
        <CanvasCol store={store} />
      </WorkspaceControllerProvider>
    </MemoryRouter>,
  )
  fireEvent.click(byId('nav-page-' + about))
  expect(byId('canvas-page-name').textContent).toBe('About')
  fireEvent.click(byId('page-menu-' + about))
  expect(byId('page-menu-rename')).toBeTruthy()
  expect(screen.queryByText('Duplicate page')).toBeNull()
  expect(screen.queryByText('Use as template')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: store.getState().name }))
  expect(screen.getByText('Export React')).toBeTruthy()
  expect(screen.queryByText('Check export with images')).toBeNull()
})
