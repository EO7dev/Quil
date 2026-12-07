import { describe, expect, it, afterEach } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { DecisionList } from '../../src/app/workspace/DecisionList'

afterEach(() => cleanup())

function buildStoreWithContradiction() {
  const state = createProjectState('proj-dl' as ProjectId, 'DecisionList')
  const store = new QuilStore(state)

  const pageId = 'page-home' as PageId
  const sectionId = 'sec-home' as ElementId
  const buttonId = 'el-cta' as ElementId

  store.dispatch({
    type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home',
  })
  store.dispatch({
    type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev, sectionId, pageId,
    props: { bgColor: '#101014', padding: { value: 24 } },
  })
  store.dispatch({
    type: 'add_element', commandId: newCommandId('e') as never, baseRev: store.getState().rev, elementId: buttonId, parentId: sectionId,
    kind: 'button', props: { label: 'Go', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })

  // Global rule for button bgColor → decision dec-0
  store.dispatch({
    type: 'set_property', commandId: newCommandId('g') as never, baseRev: store.getState().rev, targetId: buttonId,
    property: 'bgColor', value: '#202024', scope: { kind: 'global', targetType: 'button' },
  })
  // Instance rule for same button+property, different value → shadowed-rule contradiction
  store.dispatch({
    type: 'set_property', commandId: newCommandId('i') as never, baseRev: store.getState().rev, targetId: buttonId,
    property: 'bgColor', value: '#303034', scope: { kind: 'instance', elementId: buttonId },
  })

  return { store, pageId, sectionId, buttonId }
}

function buildEmptyStore() {
  const state = createProjectState('proj-dl-empty' as ProjectId, 'Empty')
  const store = new QuilStore(state)
  const pageId = 'page-home' as PageId
  store.dispatch({
    type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home',
  })
  return { store, pageId }
}

describe('DecisionList - decisions tab', () => {
  it('renders decision rows with property, value, scope and affected count', () => {
    const { store } = buildStoreWithContradiction()
    render(<DecisionList store={store} onSelectElement={() => {}} />)

    expect(screen.getByTestId('decision-list')).toBeTruthy()
    // Two approved decisions: global + instance for bgColor on the button.
    expect(screen.getAllByTestId(/^decision-row-/).length).toBe(2)
    expect(screen.getAllByText('bgColor').length).toBe(2)
    expect(screen.getAllByText('Global · every button').length).toBe(1)
    expect(screen.getAllByText(/^Instance/).length).toBe(1)
    expect(screen.getAllByText(/affects 1/).length).toBe(2)
  })

  it('shows empty state when there are no decisions', () => {
    const { store } = buildEmptyStore()
    render(<DecisionList store={store} onSelectElement={() => {}} />)

    expect(screen.getByText('No rules yet. Approve a variant and it becomes a rule here.')).toBeTruthy()
  })

  it('make-exception fix pins the losing rule onto the element (instance-scoped set_property)', () => {
    const { store } = buildStoreWithContradiction()
    render(<DecisionList store={store} onSelectElement={() => {}} />)

    // Shadowed-rule contradiction is reported with a make-exception fix button.
    const fixButtons = screen.getAllByTestId(/^contradiction-fix-/)
    expect(fixButtons.length).toBeGreaterThan(0)

    // Click the make-exception fix (the shadowed-rule one labels it "Keep the global rule").
    fireEvent.click(fixButtons[0]!)

    // The fix dispatches set_property with instance scope: a new decision is created.
    const decisions = [...store.getState().decisions.values()]
    const instanceDec = decisions.find(
      (d) => d.scope.kind === 'instance' && d.property === 'bgColor' && d.status === 'approved'
    )
    expect(instanceDec).toBeDefined()
    expect(instanceDec!.value).toBe('#202024') // the global (loser) value pinned onto the element
  })

  it('remove-rule fix supersedes a zero-match rule', () => {
    const state = createProjectState('proj-dl-zero' as ProjectId, 'ZeroMatch')
    const store = new QuilStore(state)

    const pageId = 'page-home' as PageId
    const sectionId = 'sec-home' as ElementId

    store.dispatch({
      type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home',
    })
    store.dispatch({
      type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev, sectionId, pageId,
      props: { bgColor: '#101014', padding: { value: 24 } },
    })
    // A global rule over buttons, but no buttons exist → zero-match contradiction.
    store.dispatch({
      type: 'set_property', commandId: newCommandId('g') as never, baseRev: store.getState().rev, targetId: sectionId,
      property: 'bgColor', value: '#202024', scope: { kind: 'global', targetType: 'button' },
    })

    render(<DecisionList store={store} onSelectElement={() => {}} />)

    const fixButtons = screen.getAllByTestId(/^contradiction-fix-/)
    const removeBtn = fixButtons.find((b) => b.textContent === 'Remove this rule')
    expect(removeBtn).toBeTruthy()

    fireEvent.click(removeBtn!)

    // The rule is superseded: no zero-match contradiction remains.
    const zeroMatch = store.getState().decisions
    const superseded = [...zeroMatch.values()].filter((d) => d.status === 'superseded')
    expect(superseded.length).toBe(1)
  })

  it('clicking an instance-scoped decision row selects the element', () => {
    const { store, buttonId } = buildStoreWithContradiction()
    const selected: ElementId[] = []
    render(<DecisionList store={store} onSelectElement={(id) => selected.push(id)} />)

    fireEvent.click(screen.getByTestId(`decision-row-${[...store.getState().decisions.values()].find((d) => d.scope.kind === 'instance')!.id}`))

    expect(selected).toContain(buttonId)
  })
})
