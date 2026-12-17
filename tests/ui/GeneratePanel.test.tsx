import userEvent from '@testing-library/user-event'
import { CanvasCol } from '../../src/app/workspace/CanvasCol'
import { RightDock } from '../../src/app/workspace/RightDock'
import { describe, expect, it, afterEach, vi } from 'vitest'
import { act, render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import type React from 'react'
import { resolveVariantProvider } from '../../src/engine'
import { GeneratePanel } from '../../src/app/workspace/GeneratePanel'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import type { VariantProvider } from '../../src/modules/variants/provider'

// The panel resolves its provider itself; these tests are about the panel
// mechanics (tray, approval), so the resolver is pinned to a SCRIPTED FIXTURE
// provider defined inside this test file's mock factory — never the erased
// mock (SCR-003 revised). An unconfigured app shows Connect-a-model instead.
vi.mock('../../src/engine/ai/provider-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/engine/ai/provider-config')>()
  const fixtureVariantProvider: VariantProvider = {
    async proposeVariants({ context, signal }) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const candidates =
        context.target.kind === 'section'
          ? [
              { componentDefId: context.target.componentDefId!, props: { bgColor: '#101014', padding: { value: 32 } }, explanation: 'A calm, deep-charcoal hero block.', uses: ['tone'], deviatesFrom: [] },
              { componentDefId: context.target.componentDefId!, props: { bgColor: '#1C1C1A' }, explanation: 'The default ink-on-charcoal hero.', uses: ['tone'], deviatesFrom: [] },
            ]
          : [
              { componentDefId: 'button', props: { bgColor: '#1C1C1A', textColor: '#F5F3EC' }, explanation: 'Keeps the ink-on-charcoal pairing.', uses: ['tone'], deviatesFrom: [] },
              { componentDefId: 'button', props: { bgColor: '#101014', textColor: '#EDEBE4' }, explanation: 'A deeper charcoal for a calmer feel.', uses: ['tone'], deviatesFrom: [] },
            ]
      return { candidates }
    },
  }
  return { ...actual, resolveVariantProvider: () => fixtureVariantProvider }
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

/** GeneratePanel reads the workspace controller: every render is provider-wrapped. */
function renderGenerate(store: QuilStore, jsx: React.ReactElement): void {
  render(<WorkspaceControllerProvider store={store}>{jsx}</WorkspaceControllerProvider>)
}

function buildStoreWithButton() {
  const state = createProjectState('proj-gen' as ProjectId, 'GeneratePanel')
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

  return { store, pageId, sectionId, buttonId }
}

function buildStoreWithSectionOnly() {
  const state = createProjectState('proj-gen-sec' as ProjectId, 'GeneratePanel Section')
  const store = new QuilStore(state)

  const pageId = 'page-home' as PageId

  store.dispatch({
    type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home',
  })
  // No sections at all: nothing targetable.

  return { store, pageId }
}

describe('GeneratePanel - variant generation dock', () => {
  it('renders Generate header, target chips, Generate button, instruction input, and scope row', () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    renderGenerate(
      store,
      <GeneratePanel store={store} pageId={pageId} targetId={buttonId as ElementId} onTargetChange={() => {}} />
    )

    expect(screen.getByTestId('generate-panel')).toBeTruthy()
    expect(screen.getByText('Build')).toBeTruthy() // header label
    expect(screen.getByRole('button', { name: 'Generate alternatives' })).toBeTruthy() // the only generation CTA
    expect(screen.getByTestId(`generate-target-${buttonId}`)).toBeTruthy()
    expect(screen.getByTestId('generate-instruction')).toBeTruthy()
    expect(screen.getByTestId('generate-scope-instance')).toBeTruthy()
    expect(screen.getByTestId('generate-scope-screen')).toBeTruthy()
    expect(screen.getByTestId('generate-scope-global')).toBeTruthy()
  })

  it('shows no-targets message when the page has no frames or buttons', () => {
    const { store, pageId } = buildStoreWithSectionOnly()
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={null} onTargetChange={() => {}} />)

    expect(screen.getByText('No frames or buttons on this screen yet. Approve a blueprint first.')).toBeTruthy()
    const runButton = screen.getByRole('button', { name: 'Generate alternatives' })
    expect(runButton.getAttribute('disabled')).toBe('')
  })

  it('generates candidates via the scripted fixture provider and shows them in the tray', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId as ElementId} onTargetChange={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: 'Generate alternatives' }))

    await waitFor(() => {
      expect(screen.getByText(/2 variants/)).toBeTruthy()
    })
    expect(screen.getByText(/2\/3/)).toBeTruthy()
  })

  it('switches target when a different target chip is clicked', () => {
    const { store, pageId, sectionId, buttonId } = buildStoreWithButton()
    const changed: ElementId[] = []
    renderGenerate(
      store,
      <GeneratePanel
        store={store}
        pageId={pageId}
        targetId={buttonId as ElementId}
        onTargetChange={(id) => { if (id) changed.push(id) }}
      />
    )

    fireEvent.click(screen.getByTestId(`generate-target-${sectionId}`))
    expect(changed).toContain(sectionId as ElementId)
  })

  it('approving a candidate applies it via apply_candidate and creates a decision', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId as ElementId} onTargetChange={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: 'Generate alternatives' }))

    await waitFor(() => {
      expect(screen.getByText(/2 variants/)).toBeTruthy()
    })

    // Only the active variant's Approve button is enabled.
    const approveButtons = screen.getAllByRole('button', { name: 'Approve' })
    const enabledApprove = approveButtons.find((b) => !b.hasAttribute('disabled'))
    expect(enabledApprove).toBeDefined()
    fireEvent.click(enabledApprove!)

    await waitFor(() => {
      expect(screen.getByText(/Trail · \d+/)).toBeTruthy()
    })

    // A decision was created at instance scope for the button.
    const decisions = [...store.getState().decisions.values()]
    const instDec = decisions.find((d) => d.scope.kind === 'instance' && d.scope.elementId === buttonId && d.status === 'approved')
    expect(instDec).toBeDefined()
  })

  it('rejecting a candidate records a rejected outcome and removes it from the tray', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId as ElementId} onTargetChange={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: 'Generate alternatives' }))

    await waitFor(() => {
      expect(screen.getByText(/2 variants/)).toBeTruthy()
    })

    // Reject buttons exist for every variant; click the first.
    const rejectButtons = screen.getAllByRole('button', { name: 'Reject' })
    expect(rejectButtons.length).toBeGreaterThan(0)
    fireEvent.click(rejectButtons[0]!)

    await waitFor(() => {
      expect(screen.getByText(/1 variant/)).toBeTruthy()
    })
  })

  it('shows stale count when a candidate predates the current document rev', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId as ElementId} onTargetChange={() => {}} />)

    fireEvent.click(screen.getByRole('button', { name: 'Generate alternatives' }))

    await waitFor(() => {
      expect(screen.getByText(/2 variants/)).toBeTruthy()
    })

    // Bump the document rev so candidates become stale (baseRev < node.rev).
    store.dispatch({
      type: 'set_property', commandId: newCommandId('bump') as never, baseRev: store.getState().rev, targetId: buttonId,
      property: 'label', value: 'Touched',
    })

    await waitFor(() => {
      expect(screen.getByText(/2 candidates/)).toBeTruthy()
    })
  })
})

describe('Proposal failure and recovery', () => {
  const proposal = { componentDefId: 'button', props: { bgColor: '#101014', textColor: '#EDEBE4' },
    explanation: 'Fixture', uses: [], deviatesFrom: [] }
  it('does not show or persist a partial tray when one proposal cannot be recorded', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    const initial = store.getState()
    vi.spyOn(resolveVariantProvider()!, 'proposeVariants').mockResolvedValueOnce({
      candidates: [proposal, { ...proposal, explanation: 'x'.repeat(281) }],
    })
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId} onTargetChange={() => {}} />)
    fireEvent.click(screen.getByTestId('generate-run'))
    await waitFor(() => expect(screen.queryByTestId('generate-cancel')).toBeNull())
    expect(screen.getByTestId('generate-request-state').textContent).toMatch(/retry|again/i)
    expect(screen.queryByText(/2 variants/)).toBeNull()
    expect(store.getState()).toBe(initial)
    fireEvent.click(screen.getByTestId('generate-run'))
    await screen.findByText(/2 variants/)
    expect(store.getState().candidateTrail).toHaveLength(2)
  })

  it('ignores a late provider after switching targets and keeps the replacement tray', async () => {
    const { store, pageId, buttonId, sectionId } = buildStoreWithButton()
    let late!: () => void
    vi.spyOn(resolveVariantProvider()!, 'proposeVariants').mockImplementationOnce(() =>
      new Promise(resolve => { late = () => resolve({ candidates: [proposal] }) }))
    const view = (id: ElementId) => <WorkspaceControllerProvider store={store}>
      <GeneratePanel store={store} pageId={pageId} targetId={id} onTargetChange={() => {}} />
    </WorkspaceControllerProvider>
    const ui = render(view(buttonId))
    fireEvent.click(screen.getByTestId('generate-run'))
    ui.rerender(view(sectionId))
    expect(screen.queryByTestId('generate-cancel')).toBeNull()
    fireEvent.click(screen.getByTestId('generate-run'))
    await screen.findByText(/2 variants/)
    const current = store.getState()
    await act(async () => late())
    expect(store.getState()).toBe(current)
    expect(current.candidateTrail.map(c => c.targetId)).toEqual([sectionId, sectionId])
    expect(screen.getByText(/2 variants/)).toBeTruthy()
  })

  it('ends a timed out generation even if the provider never observes abort', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    vi.useFakeTimers()
    vi.spyOn(resolveVariantProvider()!, 'proposeVariants').mockImplementationOnce(() => new Promise(() => {}))
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId} onTargetChange={() => {}} />)
    fireEvent.click(screen.getByTestId('generate-run'))
    await act(() => vi.advanceTimersByTimeAsync(30001))
    expect(screen.queryByTestId('generate-cancel')).toBeNull()
    expect(screen.getByTestId('generate-request-state').textContent).toMatch(/timed out/i)
    expect(store.getState().candidateTrail).toHaveLength(0)
    vi.useRealTimers()
    fireEvent.click(screen.getByTestId('generate-run'))
    await screen.findByText(/2 variants/)
  })

  it('keeps the active proposal when the bus refuses rejection, then retries once', async () => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId} onTargetChange={() => {}} />)
    fireEvent.click(screen.getByTestId('generate-run'))
    await screen.findByText(/2 variants/)
    const before = store.getState()
    vi.spyOn(store, 'dispatch').mockReturnValueOnce({ ok: false,
      error: { code: 'READ_ONLY', message: 'Read only', rule: 'single-writer', target: 'store' } })
    const reject = () => fireEvent.click(screen.getAllByRole('button', { name: 'Reject' })[0]!)
    reject()
    expect(screen.getByTestId('generate-request-state').textContent).toMatch(/read-only/i)
    expect(screen.getByText(/2 variants/)).toBeTruthy()
    expect(store.getState()).toBe(before)
    reject()
    expect(store.getState().candidateTrail.map(c => c.outcome)).toEqual(['rejected', 'proposed'])
    expect(screen.queryByTestId('generate-error')).toBeNull()
  })
})

it('records and approves a target with a maximum-length element id', async () => {
  const { store, pageId, sectionId } = buildStoreWithButton()
  const id = ('el-' + 'x'.repeat(61)) as ElementId
  expect(store.dispatch({ type: 'add_element', commandId: 'cmd-long', baseRev: store.getState().rev,
    elementId: id, parentId: sectionId, kind: 'button',
    props: { label: 'Long', bgColor: '#1C1C1A', textColor: '#F5F3EC' } }).ok).toBe(true)
  renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={id} onTargetChange={() => {}} />)
  fireEvent.click(screen.getByTestId('generate-run'))
  await screen.findByText(/2 variants/)
  expect(store.getState().candidateTrail).toHaveLength(2)
  fireEvent.click(screen.getAllByRole('button', { name: 'Approve' })[0]!)
  expect(store.getState().candidateTrail[0]).toMatchObject({ outcome: 'approved', targetId: id })
  expect(store.getState().seenCandidateIds).toHaveLength(1)
})

it('returns to an actionable state after a malformed provider response and retries once', async () => {
  const { store, pageId, buttonId } = buildStoreWithButton()
  const before = store.getState()
  const provider = vi.spyOn(resolveVariantProvider()!, 'proposeVariants')
    .mockResolvedValueOnce(JSON.parse('{"candidates":null}'))
  renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId} onTargetChange={() => {}} />)
  fireEvent.click(screen.getByTestId('generate-run'))
  await screen.findByTestId('generate-error')
  expect(screen.getByTestId('generate-error').textContent).toMatch(/retry|again/i)
  expect(screen.queryByTestId('generate-cancel')).toBeNull()
  expect(store.getState()).toBe(before)
  fireEvent.click(screen.getByTestId('generate-run'))
  await screen.findByText(/2 variants/)
  expect(provider).toHaveBeenCalledTimes(2)
  expect(store.getState().candidateTrail).toHaveLength(2)
})

it('offers three layout-only alternatives for a generic section and approves without recoloring', async () => {
  const { store, pageId, sectionId } = buildStoreWithButton()
  const { sectionVariants } = await import('../fixtures/section-variants')
  vi.spyOn(resolveVariantProvider()!, 'proposeVariants').mockImplementationOnce(sectionVariants.proposeVariants)
  renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={sectionId} onTargetChange={() => {}} />)
  fireEvent.click(screen.getByLabelText('Vary layout only'))
  fireEvent.click(screen.getByTestId('generate-run'))
  await screen.findByText(/3 variants/)
  expect(store.getState().candidateTrail.map(c => c.props)).toEqual([{ layout: 'split' }, { layout: 'grid-3' }, { layout: 'stack' }])
  expect(store.getState().decisions.size).toBe(0)
  fireEvent.click(screen.getAllByRole('button', { name: 'Approve' })[0]!)
  expect([...store.getState().decisions.values()].map(d => [d.property, d.value])).toEqual([['layout', 'split']])
})

it('uses keyboard selection, previews a different layout on canvas and commits only that layout', async () => {
  const user = userEvent.setup()
  const { store, sectionId } = buildStoreWithButton()
  const { sectionVariants } = await import('../fixtures/section-variants')
  vi.spyOn(resolveVariantProvider()!, 'proposeVariants').mockImplementationOnce(sectionVariants.proposeVariants)
  renderGenerate(store, <><CanvasCol store={store} /><RightDock store={store} /></>)
  const press = async (control: HTMLElement, key = '{Enter}') => {
    control.focus()
    expect(document.activeElement).toBe(control)
    await user.keyboard(key)
  }
  await press(await screen.findByTestId('generate-target-' + sectionId))
  await press(screen.getByLabelText('Vary layout only'), ' ')
  await press(screen.getByTestId('generate-run'))
  await screen.findByText(/3 variants/)
  const canvas = screen.getByTestId('element-' + sectionId)
  expect(canvas.style.flexDirection).toBe('row')
  const before = store.getState()
  await press(screen.getAllByRole('button', { name: 'Preview' })[1]!)
  expect(canvas.style.gridTemplateColumns).toBe('repeat(3, 1fr)')
  expect(store.getState()).toBe(before)
  expect(before.nodes.get(sectionId)?.props.layout).toBeUndefined()
  expect(before.decisions.size).toBe(0)
  await press(screen.getAllByRole('button', { name: 'Approve' })[1]!)
  expect([...store.getState().decisions.values()].map(d => [d.property, d.value])).toEqual([['layout', 'grid-3']])
  expect(canvas.style.gridTemplateColumns).toBe('repeat(3, 1fr)')
})

it.each([['AUTH', /key/i], ['RATE_LIMITED', /limit/i], ['INVALID_RESPONSE', /invalid/i]])(
  'reports %s with a safe remedy and no raw model content', async (code, message) => {
    const { store, pageId, buttonId } = buildStoreWithButton()
    const before = store.getState()
    vi.spyOn(resolveVariantProvider()!, 'proposeVariants').mockRejectedValueOnce({ code, message: 'private provider payload' })
    renderGenerate(store, <GeneratePanel store={store} pageId={pageId} targetId={buttonId} onTargetChange={() => {}} />)
    fireEvent.click(screen.getByTestId('generate-run'))
    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toMatch(message)
    expect(alert.textContent).not.toContain('private provider payload')
    expect(store.getState()).toBe(before)
  })
