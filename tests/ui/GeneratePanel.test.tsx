import { describe, expect, it, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import type React from 'react'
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
        context.target.componentDefId === 'hero'
          ? [
              { componentDefId: 'hero', props: { bgColor: '#101014', padding: { value: 32 } }, explanation: 'A calm, deep-charcoal hero block.', uses: ['tone'], deviatesFrom: [] },
              { componentDefId: 'hero', props: { bgColor: '#1C1C1A' }, explanation: 'The default ink-on-charcoal hero.', uses: ['tone'], deviatesFrom: [] },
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

afterEach(() => cleanup())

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
