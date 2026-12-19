import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, render, screen, fireEvent } from '@testing-library/react'
import { referenceProject, type ElementId, type PageId } from '../../src/core'
import { QuilStore } from '../../src/engine'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { ToolStrip } from '../../src/app/workspace/ToolStrip'
import { Inspector } from '../../src/app/workspace/Inspector'
import { CanvasCard } from '../../src/app/workspace/CanvasCard'
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})
const page = 'page-home' as PageId
const id = 'el-hero-heading' as ElementId
function setup(readOnly = false, selected = id) {
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }))
  const store = new QuilStore(referenceProject())
  render(
    <WorkspaceControllerProvider store={store} readOnly={readOnly}>
      <CanvasCard store={store} pageId={page} selectedId={selected} onSelect={vi.fn()} onActivate={vi.fn()} />
      <Inspector store={store} elementId={selected} />
      <ToolStrip store={store} pageId={page} />
    </WorkspaceControllerProvider>,
  )
  return store
}
it('keeps inserts out of a read-only workspace', () => {
  const store = setup(true)
  expect((screen.getByTestId('quick-tool-insert') as HTMLButtonElement).disabled).toBe(true)
  expect(store.getState().rev).toBe(0)
})
it('offers all element kinds and reverses a manual insertion with one undo', () => {
  const store = setup()
  const before = store.getState().nodes.size
  fireEvent.click(screen.getByTestId('quick-tool-insert'))
  for (const kind of ['heading', 'text', 'button', 'card', 'image', 'navigation', 'form', 'section'])
    expect(screen.getByTestId('insert-' + kind)).toBeTruthy()
  fireEvent.click(screen.getByTestId('insert-button'))
  expect(store.getState().nodes.size).toBe(before + 1)
  expect([...store.getState().nodes.values()].at(-1)?.kind).toBe('button')
  expect(store.dispatch({ type: 'undo', commandId: 'cmd-undo-tool' }).ok).toBe(true)
  expect(store.getState().nodes.size).toBe(before)
})
it('duplicates twice without reusing the first ID', () => {
  const store = setup()
  const before = store.getState().nodes.size
  for (let n = 0; n < 2; n++) fireEvent.click(screen.getByTestId('inspector-duplicate'))
  expect(store.getState().nodes.size).toBe(before + 2)
})
it('can cancel inline edits and commits a replacement once', () => {
  const store = setup()
  const start = store.getState()
  const edit = () => {
    fireEvent.doubleClick(screen.getByTestId('element-' + id))
    return screen.getByLabelText('Edit text on canvas')
  }
  const first = edit()
  fireEvent.change(first, { target: { value: 'Discard' } })
  fireEvent.keyDown(first, { key: 'Escape' })
  expect(store.getState()).toBe(start)
  const next = edit()
  fireEvent.change(next, { target: { value: 'Fresh title' } })
  fireEvent.keyDown(next, { key: 'Enter' })
  expect(store.getState().nodes.get(id)?.props.text).toBe('Fresh title')
  expect(store.getState().rev).toBe(start.rev + 1)
})

import { LayersPanel } from '../../src/app/workspace/LayersPanel'
import { PageCopy } from '../../src/app/workspace/ReuseTools'
import { typography } from '../../src/engine'
it('applies font changes to highlighted words and asks before replacing a rule', () => {
  const store = setup()
  const field = screen.getByTestId('field-input-text') as HTMLInputElement
  field.focus()
  field.setSelectionRange(0, 3)
  fireEvent.select(field)
  fireEvent.change(screen.getByLabelText('Font family'), { target: { value: 'Archivo' } })
  const runs = () => typography(store.getState(), id).runs
  expect(runs()[0]?.end).toBe(3)
  expect(runs()[0]?.values.fontFamily).toBe('Archivo')
  expect(runs()[1]?.values.fontFamily).not.toBe('Archivo')
  fireEvent.change(screen.getByLabelText('Font family'), { target: { value: 'Inter' } })
  fireEvent.click(screen.getByText('Keep existing'))
  expect(runs()[0]?.values.fontFamily).toBe('Archivo')
})
it('changes the project font via a manual answer', () => {
  const store = setup()
  fireEvent.change(screen.getByLabelText('Project default'), { target: { value: 'Space Mono' } })
  expect(screen.getByRole('alert').textContent).toMatch(/weight/)
  expect(store.getState().rev).toBe(0)
  fireEvent.change(screen.getByLabelText('Project default'), { target: { value: 'Inter' } })
  expect(typography(store.getState(), id).runs[0]?.values.fontFamily).toBe('Inter')
})
it('rejects wrong image formats before uploading or inserting', () => {
  const store = setup()
  fireEvent.click(screen.getByTestId('quick-tool-insert'))
  fireEvent.click(screen.getByTestId('insert-image'))
  fireEvent.change(screen.getByLabelText(/Upload PNG/), {
    target: { files: [new File(['bad'], 'bad.jpg', { type: 'image/jpeg' })] },
  })
  expect(screen.getByRole('alert').textContent).toMatch(/PNG/)
  expect(store.getState().rev).toBe(0)
})
it('creates a separate draft page and keeps the source intact', () => {
  const store = setup()
  const source = store.getState().pages.get(page)
  render(
    <WorkspaceControllerProvider store={store} readOnly={false}>
      <PageCopy store={store} id={page} close={vi.fn()} />
    </WorkspaceControllerProvider>,
  )
  fireEvent.click(screen.getByText('Duplicate page'))
  fireEvent.click(screen.getByText('Create draft'))
  expect([...store.getState().pages.values()].at(-1)?.name).toBe(source?.name + ' copy')
  expect(store.getState().pages.get(page)).toEqual(source)
})
it('reorders siblings in Layers and refreshes the outline', () => {
  const store = setup()
  render(
    <WorkspaceControllerProvider store={store} readOnly={false}>
      <LayersPanel store={store} selectedId={id} pageId={page} onSelect={vi.fn()} />
    </WorkspaceControllerProvider>,
  )
  const parent = store.getState().nodes.get(id)!.parentId!
  const peer = store
    .getState()
    .nodes.get(parent)!
    .childIds.find((child) => child !== id)!
  const row = screen.getByTestId('layer-row-' + id)
  const other = screen.getByTestId('layer-row-' + peer)
  fireEvent.dragStart(row)
  fireEvent.drop(other)
  expect(other.nextElementSibling).toBe(row)
})
import { archive } from '../../src/app/workspace/PackageExport'
it('preserves PNG bytes, aligns archive entries and refuses unsafe names', async () => {
  const png = new Uint8Array([137, 80, 78, 71])
  const files = new Map([
    ['Quil.tsx', new TextEncoder().encode('demo')],
    ['assets/' + 'a'.repeat(64) + '.png', png],
  ])
  const data = new Uint8Array(await archive(files).arrayBuffer())
  expect(data.length).toBe(3072)
  expect(data.slice(1536, 1540)).toEqual(png)
  expect(() => archive(new Map([['../escape', png]]))).toThrow()
})
it('refuses stale inline changes without overwriting another edit', () => {
  const store = setup()
  fireEvent.doubleClick(screen.getByTestId('element-' + id))
  const field = screen.getByLabelText('Edit text on canvas')
  fireEvent.change(field, { target: { value: 'Stale' } })
  fireEvent.click(screen.getByTestId('inspector-duplicate'))
  fireEvent.keyDown(field, { key: 'Enter' })
  expect(store.getState().rev).toBe(1)
  expect(store.getState().nodes.get(id)?.props.text).not.toBe('Stale')
  expect(screen.getByRole('alert')).toBeTruthy()
})
it('previews sizing, cancels with Escape and commits exactly once on release', async () => {
  const store = setup(false, 'el-hero-text' as ElementId)
  const handle = await screen.findByTitle('Drag to adjust font size')
  const start = store.getState()
  const down = () => fireEvent.pointerDown(handle, { pointerId: 1, clientX: 0, clientY: 0, button: 0 })
  const up = () => fireEvent.pointerUp(handle, { pointerId: 1, clientX: 0, clientY: 8 })
  down()
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 0, clientY: 8 })
  fireEvent.keyDown(window, { key: 'Escape' })
  up()
  expect(store.getState()).toBe(start)
  down()
  up()
  expect(store.getState().rev).toBe(start.rev + 1)
})

it('does not expose a resize handle for an approved font size', async () => {
  setup()
  await screen.findByTestId('selection-overlay')
  expect(screen.queryByTitle('Drag to adjust font size')).toBeNull()
})
it('opens Insert with slash without intercepting typing', () => {
  setup()
  fireEvent.keyDown(screen.getByTestId('field-input-text'), { key: '/' })
  expect(screen.queryByTestId('insert-form')).toBeNull()
  fireEvent.keyDown(window, { key: '/' })
  expect(screen.getByTestId('insert-form')).toBeTruthy()
  fireEvent.keyDown(window, { key: 'Escape' })
  expect(screen.queryByTestId('insert-form')).toBeNull()
})
it('copies a section with its children and keeps the original intact', () => {
  const section = 'sec-hero' as ElementId
  const store = setup(false, section)
  const before = store.getState()
  fireEvent.click(screen.getByTestId('inspector-duplicate'))
  const state = store.getState()
  expect(state.pages.get(page)?.sectionIds.length).toBe(before.pages.get(page)!.sectionIds.length + 1)
  expect(state.nodes.get(section)).toEqual(before.nodes.get(section))
  expect(state.nodes.size).toBeGreaterThan(before.nodes.size + 1)
})
it('edits navigation labels and adds a valid destination', () => {
  const nav = 'el-nav' as ElementId
  const store = setup(false, nav)
  const field = screen.getByLabelText('Label 1')
  fireEvent.change(field, { target: { value: 'Start' } })
  fireEvent.blur(field)
  const items = () => store.getState().nodes.get(nav)?.props.items as { label: string; pageId: PageId }[]
  expect(items()[0]?.label).toBe('Start')
  const before = items().length
  fireEvent.click(screen.getByText('Add link'))
  expect(items()).toHaveLength(before + 1)
  expect(store.getState().pages.has(items().at(-1)!.pageId)).toBe(true)
})
it('asks before changing a page colour and makes one rule on confirmation', () => {
  const store = setup()
  const before = store.getState()
  const confirm = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true)
  vi.stubGlobal('confirm', confirm)
  fireEvent.change(screen.getByLabelText(/Colour & layout scope/), { target: { value: 'page' } })
  const input = screen.getByLabelText(/Custom /)
  const choose = () => {
    fireEvent.focus(input)
    fireEvent.change(input, { target: { value: '#116699' } })
    fireEvent.blur(input)
  }
  choose()
  expect(store.getState()).toBe(before)
  choose()
  expect(confirm).toHaveBeenCalledTimes(2)
  expect([...store.getState().decisions.values()].at(-1)?.scope).toEqual({
    kind: 'page',
    targetType: 'heading',
    pageId: page,
  })
})
