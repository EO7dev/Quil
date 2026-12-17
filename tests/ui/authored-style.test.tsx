import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { demoProject, type ElementId } from '../../src/core'
import { exportReact, QuilStore } from '../../src/engine'
import { CanvasCard } from '../../src/app/workspace/CanvasCard'
import { Inspector } from '../../src/app/workspace/Inspector'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'

afterEach(cleanup)
function setup() {
  const state = demoProject()
  const id = 'card-test' as ElementId
  const section = state.nodes.get('sec-demo' as ElementId)
  if (!section) throw Error('Missing section')
  section.childIds.push(id)
  state.nodes.set(id, { id, kind: 'card', parentId: section.id, pageId: section.pageId, rev: 0, childIds: [],
    props: { gap: { value: 27 }, borderColor: '#123456', borderWidth: 3, shadow: 'shadow-2' } })
  const store = new QuilStore(state)
  render(<WorkspaceControllerProvider store={store}>
    <CanvasCard store={store} pageId={section.pageId} selectedId={id} onSelect={() => {}} />
    <Inspector store={store} elementId={id} />
  </WorkspaceControllerProvider>)
  return store
}

it('shows gap and never clears it on unchanged blur or blank input', () => {
  const store = setup()
  const before = store.getState()
  const input = screen.getByTestId('field-input-gap') as HTMLInputElement
  expect(input.value).toBe('27')
  fireEvent.blur(input)
  expect(store.getState()).toBe(before)
  fireEvent.change(input, { target: { value: '' } })
  fireEvent.blur(input)
  expect(screen.getByRole('alert').textContent).toMatch(/number/i)
  expect(store.getState()).toBe(before)
})

it('renders matching borders and shadow in canvas and React export', () => {
  const store = setup()
  const style = screen.getByTestId('element-card-test').style
  expect(style.borderWidth).toBe('3px')
  expect(style.borderColor).toBe('rgb(18, 52, 86)')
  expect(style.borderStyle).toBe('solid')
  expect(style.boxShadow).toBe('0 4px 10px #0002')
  const result = exportReact(store.getState())
  if (!result.ok) throw Error(result.error)
  for (const [key, value] of Object.entries({ borderWidth: 3, borderColor: '#123456', borderStyle: 'solid', boxShadow: style.boxShadow }))
    expect(result.source).toContain(JSON.stringify(key) + ':' + JSON.stringify(value))
})
