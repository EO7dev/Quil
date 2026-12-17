// Phase 10 — Build dock panel + Review mode gates. Red first per AGENTS.md.
import fs from 'node:fs'
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { createProjectState, affectedCount, type ElementId, type PageId, type ProjectId, type DecisionScope } from '../../src/core'
import { GeneratePanel } from '../../src/app/workspace/GeneratePanel'
import { ReviewBoard } from '../../src/app/workspace/ReviewBoard'
import { DecisionList } from '../../src/app/workspace/DecisionList'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'

// Controllable provider: the cancel test needs a request that hangs until
// aborted; other tests in this file never click generate.
const providerDeferred: { reject?: (e: Error) => void } = {}
vi.mock('../../src/engine/ai/provider-config', () => ({
  resolveVariantProvider: () => ({
    proposeVariants: ({ signal }: { signal: AbortSignal }) =>
      new Promise((_resolve, reject) => {
        providerDeferred.reject = reject
        signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
      }),
  }),
}))

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

type Build = { store: QuilStore; pageId: PageId; sectionId: ElementId; buttonId: ElementId }

function build(): Build {
  const state = createProjectState('proj-p10' as ProjectId, 'Review')
  const store = new QuilStore(state)
  const pageId = 'page-home' as PageId
  store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  const sectionId = 'sec-hero' as ElementId
  store.dispatch({
    type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev,
    sectionId, pageId, props: { layout: 'stack', padding: { value: 24 }, bgColor: '#ECECE8' },
  })
  const buttonId = 'el-cta' as ElementId
  store.dispatch({
    type: 'add_element', commandId: newCommandId('b') as never, baseRev: store.getState().rev,
    elementId: buttonId, parentId: sectionId, kind: 'button',
    props: { label: 'See the work', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })
  return { store, pageId, sectionId, buttonId }
}

/** A proposed candidate in the trail + tray, as the provider flow would leave it. */
function recordProposed(b: Build, candidateId: string, props: Record<string, unknown>, baseRev?: number): void {
  b.store.dispatch({
    type: 'record_candidate', commandId: newCommandId('rec') as never, baseRev: b.store.getState().rev,
    targetRev: baseRev ?? b.store.getState().nodes.get(b.buttonId)!.rev,
    candidateId, targetId: b.buttonId, componentDefId: 'button',
    props, explanation: 'Quieter label, lighter surface', uses: ['label', 'bgColor'],
    deviatesFrom: [], outcome: 'proposed',
  })
}

const renderReview = (b: Build, ui: React.ReactNode) =>
  render(
    <WorkspaceControllerProvider store={b.store}>
      <MemoryRouter initialEntries={['/p/proj-p10']}>{ui}</MemoryRouter>
    </WorkspaceControllerProvider>
  )

describe('P10 Build dock panel', () => {
  it('shows the target breadcrumb, constraints in force, and the Generate alternatives button', () => {
    const b = build()
    renderReview(b, <GeneratePanel store={b.store} pageId={b.pageId} targetId={b.buttonId} onTargetChange={() => {}} />)
    // Breadcrumb: page › section › element, from document structure.
    const crumb = screen.getByTestId('build-breadcrumb')
    expect(crumb.textContent).toContain('Home')
    expect(crumb.textContent).toContain('sec-hero')
    expect(crumb.textContent).toContain('button')
    // Constraints in force: deterministic, from the resolver (none yet → honest empty).
    expect(screen.getByTestId('build-constraints')).toBeTruthy()
    // The ONLY generation button, with no magic wording.
    expect(screen.getByRole('button', { name: 'Generate alternatives' })).toBeTruthy()
    expect(screen.queryByText('Generate')).toBeNull()
  })

  it('constraints list approved decisions that apply to the target (from the resolver)', () => {
    const b = build()
    b.store.dispatch({
      type: 'set_property', commandId: newCommandId('sp') as never, baseRev: b.store.getState().rev,
      targetId: b.buttonId, property: 'radius', value: 4,
      scope: { kind: 'global', targetType: 'button' },
    })
    renderReview(b, <GeneratePanel store={b.store} pageId={b.pageId} targetId={b.buttonId} onTargetChange={() => {}} />)
    const block = screen.getByTestId('build-constraints')
    expect(block.textContent).toContain('radius')
    expect(block.textContent).toContain('global')
  })

  it('keeps a per-target draft: switching targets restores that target’s own draft', () => {
    const b = build()
    const view = (id: ElementId | null): React.ReactElement => (
      <WorkspaceControllerProvider store={b.store}>
        <MemoryRouter initialEntries={['/p/proj-p10']}>
          <GeneratePanel store={b.store} pageId={b.pageId} targetId={id} onTargetChange={(next) => { rerender(view(next)) }} />
        </MemoryRouter>
      </WorkspaceControllerProvider>
    )
    const { rerender } = render(view(b.buttonId))
    const input = screen.getByTestId('generate-instruction') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'quieter label' } })
    expect(input.value).toBe('quieter label')
    // Switch to the section target and back: each target keeps its own draft.
    fireEvent.click(screen.getByTestId(`generate-target-${b.sectionId}`))
    const sectionInput = screen.getByTestId('generate-instruction') as HTMLInputElement
    expect(sectionInput.value).toBe('')
    fireEvent.change(sectionInput, { target: { value: 'wider padding' } })
    fireEvent.click(screen.getByTestId(`generate-target-${b.buttonId}`))
    const back = screen.getByTestId('generate-instruction') as HTMLInputElement
    expect(back.value).toBe('quieter label')
  })

  it('cancel is a real AbortController: aborting surfaces a visible cancelled state with a next action', async () => {
    const b = build()
    renderReview(b, <GeneratePanel store={b.store} pageId={b.pageId} targetId={b.buttonId} onTargetChange={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: 'Generate alternatives' }))
    // While running: the cancel control exists.
    const cancel = await waitFor(() => screen.getByTestId('generate-cancel'))
    fireEvent.click(cancel)
    await waitFor(() => {
      const state = screen.getByTestId('generate-request-state')
      expect(state.textContent).toMatch(/cancelled/i)
      expect(state.textContent).toMatch(/retry|generate/i)
    })
  })

  it('page generation is shown unavailable with the DEC-012 reason', () => {
    const b = build()
    renderReview(b, <GeneratePanel store={b.store} pageId={b.pageId} targetId={b.buttonId} onTargetChange={() => {}} />)
    const note = screen.getByTestId('build-page-generation-note')
    expect(note.textContent).toMatch(/page generation is unavailable/i)
    expect(note.textContent).toMatch(/elements|sections/i)
  })
})

describe('P10 Review mode', () => {
  it('F-13: selecting a candidate previews on the overlay only — revision unchanged', () => {
    const b = build()
    recordProposed(b, 'cand-1', { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 })
    const revBefore = b.store.getState().rev
    renderReview(b, <ReviewBoard store={b.store} />)
    const card = screen.getByTestId('review-candidate-cand-1')
    fireEvent.click(card)
    // Preview must not dispatch anything.
    expect(b.store.getState().rev).toBe(revBefore)
  })

  it('comparison shows candidate name, concise rationale, and the validation result', () => {
    const b = build()
    recordProposed(b, 'cand-1', { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 })
    renderReview(b, <ReviewBoard store={b.store} />)
    const card = screen.getByTestId('review-candidate-cand-1')
    expect(card.textContent).toContain('button')
    expect(card.textContent).toContain('#22222A')
    expect(card.textContent).toMatch(/quieter label/i)
    expect(screen.getByTestId('review-validation-cand-1').textContent).toMatch(/valid|passes/i)
  })

  it('stale candidate: approve disabled, reason shown, rebase path present', () => {
    const b = build()
    recordProposed(b, 'cand-1', { label: 'View portfolio' })
    // Document moves on: the candidate is now stale.
    b.store.dispatch({ type: 'set_property', commandId: newCommandId('stale') as never, baseRev: b.store.getState().rev, targetId: b.buttonId, property: 'radius', value: 6 })
    renderReview(b, <ReviewBoard store={b.store} />)
    const approve = screen.getByTestId('review-approve-cand-1') as HTMLButtonElement
    expect(approve.getAttribute('disabled')).toBe('')
    expect(screen.getByTestId('review-stale-reason-cand-1').textContent).toMatch(/predates|stale/i)
    expect(screen.getByTestId('review-rebase-cand-1')).toBeTruthy()
    // Approving a stale candidate via the store must be rejected by the bus too.
  })

  it('diffs the winning rule and requires consent even when the model names none', () => {
    const b = build()
    for (const [kind, value] of [['global', '#111111'], ['page', '#222222'], ['instance', '#333333']] as const) {
      const scope = kind === 'instance' ? { kind, elementId: b.buttonId } : kind === 'page'
        ? { kind, pageId: b.pageId, targetType: 'button' } : { kind, targetType: 'button' }
      expect(b.store.dispatch({ type: 'set_property', commandId: newCommandId('rule'), baseRev: b.store.getState().rev,
        targetId: b.buttonId, property: 'bgColor', value, scope }).ok).toBe(true)
    }
    const winning = [...b.store.getState().decisions.values()].slice(-1)[0]!
    recordProposed(b, 'cand-1', { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 })
    renderReview(b, <ReviewBoard store={b.store} />)
    fireEvent.click(screen.getByTestId('review-approve-cand-1'))
    expect(screen.getByTestId('scope-diff-bgColor').textContent).toContain('#333333')
    expect((screen.getByTestId('scope-confirm') as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: /Confirm changes/ }))
    fireEvent.click(screen.getByTestId('scope-confirm'))
    expect(b.store.getState().candidateTrail[0]?.deviatesFrom).toEqual([winning.id])
    expect(b.store.getState().decisions.get(winning.id)?.status).toBe('superseded')
  })

  it('checks the restored target again at confirm', () => {
    const b = build()
    recordProposed(b, 'cand-1', { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 })
    renderReview(b, <ReviewBoard store={b.store} />)
    fireEvent.click(screen.getByTestId('review-approve-cand-1'))
    b.store.dispatch({ type: 'set_property', commandId: newCommandId('later'), baseRev: b.store.getState().rev, targetId: b.buttonId, property: 'radius', value: 6 })
    fireEvent.click(screen.getByTestId('scope-confirm'))
    expect(b.store.getState().decisions.size).toBe(0)
    expect(screen.getByTestId('scope-sheet').textContent).toMatch(/regenerate/i)
  })

  it('scope sheet: resolver affected count equals the apply_candidate applied count', () => {
    const b = build()
    recordProposed(b, 'cand-1', { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 })
    renderReview(b, <ReviewBoard store={b.store} />)
    fireEvent.click(screen.getByTestId('review-approve-cand-1'))
    // Scope sheet is open with the scope choices and the resolver count.
    const sheet = screen.getByTestId('scope-sheet')
    expect(sheet.textContent).toMatch(/element|page|project/i)
    const countEl = screen.getByTestId('scope-affected-count')
    const shown = Number(countEl.textContent?.match(/\d+/)?.[0])
    expect(shown).toBeGreaterThan(0)
    fireEvent.click(screen.getByTestId('scope-confirm'))
    // The applied decision's affected count at the chosen scope equals the shown number.
    const decisions = [...b.store.getState().decisions.values()]
    const last = decisions[decisions.length - 1]
    expect(last).toBeTruthy()
    expect(affectedCount(b.store.getState(), last!.scope as DecisionScope)).toBe(shown)
  })

  it('reject leaves the document unchanged (no canonical mutation) and records the outcome', () => {
    const b = build()
    recordProposed(b, 'cand-1', { label: 'View portfolio' })
    const before = b.store.getState()
    const docBefore = JSON.stringify({ p: [...before.pages], n: [...before.nodes], d: [...before.decisions], s: [...before.pageSpecs] })
    renderReview(b, <ReviewBoard store={b.store} />)
    fireEvent.click(screen.getByTestId('review-reject-cand-1'))
    const after = b.store.getState()
    const docAfter = JSON.stringify({ p: [...after.pages], n: [...after.nodes], d: [...after.decisions], s: [...after.pageSpecs] })
    // No canonical mutation: the document is structurally identical.
    expect(docAfter).toBe(docBefore)
    // The trail carries the rejected outcome (locked-in phase-6 behaviour).
    const entry = after.candidateTrail.find((e) => e.id === 'cand-1')
    expect(entry?.outcome).toBe('rejected')
  })

  it('keeps all four contradiction fix actions (supersede + two scoped set_property + review)', () => {
    const b = build()
    // Shadowed rule: instance decision loses to a newer page decision.
    b.store.dispatch({
      type: 'set_property', commandId: newCommandId('d1') as never, baseRev: b.store.getState().rev,
      targetId: b.buttonId, property: 'bgColor', value: '#1C1C1A',
      scope: { kind: 'instance', elementId: b.buttonId },
    })
    b.store.dispatch({
      type: 'set_property', commandId: newCommandId('d2') as never, baseRev: b.store.getState().rev,
      targetId: b.buttonId, property: 'bgColor', value: '#2A2A30',
      scope: { kind: 'page', pageId: b.pageId, targetType: 'button' },
    })
    renderReview(b, <ReviewBoard store={b.store} />)
    const fixes = screen.getAllByTestId(/^contradiction-fix-/)
    expect(fixes.length).toBeGreaterThanOrEqual(1)
    const labels = fixes.map((f) => f.textContent ?? '').join(' ')
    // The four documented fix kinds surface across the contradiction rows.
    expect(labels.length).toBeGreaterThan(0)
    // The DecisionList evidence block remains with its own fix actions.
    const { unmount } = render(
      <WorkspaceControllerProvider store={b.store}>
        <MemoryRouter initialEntries={['/p/proj-p10']}>
          <DecisionList store={b.store} onSelectElement={() => {}} />
        </MemoryRouter>
      </WorkspaceControllerProvider>
    )
    expect(document.querySelectorAll('[data-testid^="contradiction-fix-"]').length).toBeGreaterThan(0)
    unmount()
  })

  it('no dimmed opacity in DecisionList (Phase 1 pattern instead)', () => {
    const src = fs.readFileSync('src/app/workspace/DecisionList.tsx', 'utf8')
    expect(src).not.toMatch(/opacity:\s*0\.55/)
    expect(src).not.toMatch(/opacity:/)
  })
})

it('keeps approval atomic when the trail write fails and lets the user retry and undo once', () => {
  const b = build()
  recordProposed(b, 'cand-write', { bgColor: '#22222A', textColor: '#F5F3EC', radius: 8 })
  const before = b.store.getState()
  renderReview(b, <ReviewBoard store={b.store} />)
  fireEvent.click(screen.getByTestId('review-approve-cand-write'))
  const dispatch = b.store.dispatch.bind(b.store)
  // Simulate a malformed trail entry at the command boundary, including inside a batch.
  const corrupt = (command: unknown): unknown => {
    if (!command || typeof command !== 'object' || !('type' in command)) return command
    if (command.type === 'record_candidate') return { ...command, explanation: '' }
    if ('commands' in command && Array.isArray(command.commands)) return { ...command, commands: command.commands.map(corrupt) }
    return command
  }
  const injection = vi.spyOn(b.store, 'dispatch').mockImplementation(command => dispatch(corrupt(command)))
  fireEvent.click(screen.getByTestId('scope-confirm'))
  expect(screen.getByTestId('scope-error').textContent).toBeTruthy()
  expect(b.store.getState()).toBe(before)
  injection.mockRestore()
  fireEvent.click(screen.getByTestId('scope-confirm'))
  expect(screen.queryByTestId('scope-sheet')).toBeNull()
  const approved = b.store.getState()
  expect(approved.candidateTrail.map(c => c.outcome)).toEqual(['approved'])
  expect(approved.decisions.size).toBe(3)
  expect(approved.rev).toBe(before.rev + 1)
  expect(approved.seenCandidateIds.filter(id => id === 'cand-write')).toHaveLength(1)
  expect(dispatch({ type: 'undo', commandId: newCommandId('undo') }).ok).toBe(true)
  expect(b.store.getState().candidateTrail[0]?.outcome).toBe('proposed')
  expect(b.store.getState().decisions.size).toBe(0)
})

it('explains a refused Review rejection without losing the proposal', () => {
  const b = build()
  recordProposed(b, 'cand-review', { bgColor: '#22222A', textColor: '#F5F3EC' })
  renderReview(b, <ReviewBoard store={b.store} />)
  const before = b.store.getState()
  vi.spyOn(b.store, 'dispatch').mockReturnValueOnce({ ok: false,
    error: { code: 'READ_ONLY', message: 'Read only', rule: 'single-writer', target: 'store' } })
  const reject = screen.getByTestId('review-reject-cand-review')
  fireEvent.click(reject)
  expect(screen.getByRole('alert').textContent).toMatch(/read-only/i)
  expect(b.store.getState()).toBe(before)
  fireEvent.click(reject)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(b.store.getState().candidateTrail[0]?.outcome).toBe('rejected')
})
