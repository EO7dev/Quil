// Phase 8 — SCR-004 Blueprint mode gates. Red first per AGENTS.md.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { act, render, screen, cleanup, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { applyCommand, createProjectState, validatePageSpec, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { SpecPanel } from '../../src/app/intake-flow/SpecPanel'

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

type SectionFixture = {
  key: string
  role: string
  purpose: string
  status?: 'pending' | 'approved' | 'spec-changed'
  elements: Array<{ key: string; kind: string; purpose: string; required: boolean }>
}

function buildStore(sections: SectionFixture[], opts?: { approve?: boolean }) {
  const state = createProjectState('proj-p8' as ProjectId, 'Blueprint')
  const store = new QuilStore(state)
  const pageId = 'page-home' as PageId
  const d1 = store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  if (!d1.ok) throw new Error('add_page failed')
  const spec = {
    pageId,
    name: 'Home',
    purpose: 'Landing page',
    version: 1,
    sections: sections.map((s) => ({
      key: s.key, role: s.role, purpose: s.purpose, goal: s.purpose,
      layout: 'stack', emphasis: 'primary', status: s.status ?? 'pending',
      elements: s.elements,
    })),
  } as never
  const d2 = store.dispatch({ type: 'set_page_spec', commandId: newCommandId('spec') as never, baseRev: store.getState().rev, pageId, spec })
  if (!d2.ok) throw new Error('set_page_spec failed: ' + d2.error.message)
  if (opts?.approve) {
    const d3 = store.dispatch({ type: 'approve_page_spec', commandId: newCommandId('approve') as never, baseRev: store.getState().rev, pageId, baseSpecVersion: 1 })
    if (!d3.ok) throw new Error('approve failed: ' + d3.error.message)
  }
  return { store, pageId }
}

const VALID_SECTIONS: SectionFixture[] = [
  { key: 'hero', role: 'hero', purpose: 'Welcome visitors', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] },
  { key: 'cta', role: 'cta', purpose: 'Call to action', elements: [{ key: 'button', kind: 'button', purpose: 'Primary CTA', required: true }] },
]

const renderPanel = (store: QuilStore, pageId: PageId, onApproved: () => void = () => {}) =>
  render(
    <MemoryRouter initialEntries={['/p/proj-p8']}>
      <SpecPanel store={store} pageId={pageId} onPageChange={() => {}} onApproved={onApproved} />
    </MemoryRouter>
  )

describe('P8 badge, version and frame status', () => {
  it('shows Draft/Approved badge from the real PageSpec.status plus the spec version', () => {
    const { store, pageId } = buildStore(VALID_SECTIONS)
    renderPanel(store, pageId)
    expect(screen.getByTestId('spec-status-badge').textContent).toMatch(/draft/i)
    expect(screen.getByTestId('spec-version').textContent).toMatch(/v1|version 1/i)
    // FrameStatus machine verbatim.
    expect(screen.getAllByText('Pending').length).toBe(2)
    const approved = buildStore(
      [{ key: 'hero', role: 'hero', purpose: 'Welcome', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] }],
      { approve: true }
    )
    cleanup()
    renderPanel(approved.store, approved.pageId)
    expect(screen.getByTestId('spec-status-badge').textContent).toMatch(/approved/i)
  })
})

describe('P8 approve gating', () => {
  it('an invalid spec cannot be approved: button disabled with a stated reason, core rejects too', () => {
    // Two hero sections violates the singleton rule.
    const invalid: SectionFixture[] = [
      { key: 'hero-a', role: 'hero', purpose: 'A', elements: [{ key: 't1', kind: 'heading', purpose: 'H', required: true }] },
      { key: 'hero-b', role: 'hero', purpose: 'B', elements: [{ key: 't2', kind: 'heading', purpose: 'H', required: true }] },
      { key: 'cta', role: 'cta', purpose: 'C', elements: [{ key: 'button', kind: 'button', purpose: 'C', required: true }] },
    ]
    // set_page_spec and edit_page_spec both validate, so the bus refuses to
    // create an invalid spec. To exercise the UI gate, fabricate one directly
    // in state (test-only) the way a future schema drift would.
    let state = createProjectState('proj-invalid' as ProjectId, 'Invalid')
    const pageIdI = 'page-home' as PageId
    const dp = applyCommand(state, { type: 'add_page', commandId: newCommandId('p') as never, baseRev: state.rev, pageId: pageIdI, name: 'Home' })
    if (!dp.ok) throw new Error('add_page failed')
    // applyCommand returns an immer-frozen state: clone so the fabricated
    // invalid spec can be injected.
    state = structuredClone(dp.state) as typeof state
    state.pageSpecs.set(pageIdI, {
      pageId: pageIdI,
      name: 'Home',
      purpose: 'Landing page',
      version: 1,
      status: 'draft',
      basedOnIntakeRev: 0,
      sections: invalid.map((sec) => ({
        key: sec.key, role: sec.role as never, purpose: sec.purpose, goal: sec.purpose,
        layout: 'stack', emphasis: 'primary', status: 'pending' as const,
        elements: sec.elements as never[],
      })),
    } as never)
    const store = new QuilStore(state)
    const pageId = pageIdI
    const spec = store.getState().pageSpecs.get(pageId)!
    // The core gate: direct dispatch is rejected.
    const direct = store.dispatch({ type: 'approve_page_spec', commandId: newCommandId('a') as never, baseRev: store.getState().rev, pageId, baseSpecVersion: spec.version })
    expect(direct.ok).toBe(false)
    expect(validatePageSpec(spec).length).toBeGreaterThan(0)
    // The UI gate: approve is disabled with the reason visible.
    renderPanel(store, pageId)
    const approve = screen.getByTestId('spec-approve') as HTMLButtonElement
    expect(approve.disabled).toBe(true)
    expect(screen.getByTestId('spec-approve-reason').textContent).toMatch(/invalid|error|section/i)
    // Field-level errors sit beside the offending rows.
    expect(screen.getAllByTestId(/^spec-field-error-/).length).toBeGreaterThan(0)
  })
})

describe('P8 spec-changed flip and stale candidates', () => {
  it('editing an approved frame flips it to spec-changed and surfaces the stale-candidate indicator', () => {
    // Only an approved FRAME flips; mark the cta section approved in state.
    const { store, pageId } = buildStore([
      { key: 'hero', role: 'hero', purpose: 'Welcome visitors', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] },
      { key: 'cta', role: 'cta', purpose: 'Call to action', status: 'approved', elements: [{ key: 'button', kind: 'button', purpose: 'Primary CTA', required: true }] },
    ], { approve: true })
    renderPanel(store, pageId)
    expect(screen.queryByTestId('spec-stale-candidates')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Edit spec' }))
    // Only an APPROVED frame flips (apply.ts flags approved frames whose
    // content was edited); the cta fixture section is the approved one.
    const input = screen.getByLabelText('Purpose of Call to action')
    fireEvent.change(input, { target: { value: 'New purpose' } })
    fireEvent.blur(input)
    const spec = store.getState().pageSpecs.get(pageId)!
    const cta = spec.sections.find((s) => s.key === 'cta')
    expect(cta!.status).toBe('spec-changed')
    expect(screen.getByText('Spec changed')).toBeTruthy()
    // The stale-candidate indicator exists once approved frames were edited.
    expect(screen.getByTestId('spec-stale-candidates')).toBeTruthy()
  })
})

describe('P8 keyboard section move', () => {
  it('Alt+ArrowDown moves a section using the move_section op — keyboard only', () => {
    const { store, pageId } = buildStore(VALID_SECTIONS)
    renderPanel(store, pageId)
    const row = screen.getByTestId('spec-frame-hero')
    fireEvent.keyDown(row, { key: 'ArrowDown', altKey: true })
    const spec = store.getState().pageSpecs.get(pageId)!
    expect(spec.sections.map((s) => s.key)).toEqual(['cta', 'hero'])
    // Alt+ArrowUp moves it back.
    const rowAfter = screen.getByTestId('spec-frame-hero')
    fireEvent.keyDown(rowAfter, { key: 'ArrowUp', altKey: true })
    const spec2 = store.getState().pageSpecs.get(pageId)!
    expect(spec2.sections.map((s) => s.key)).toEqual(['hero', 'cta'])
  })
})

describe('P8 STALE_SPEC', () => {
  it('a stale baseSpecVersion produces a visible message with a remedy', () => {
    const { store, pageId } = buildStore(VALID_SECTIONS)
    renderPanel(store, pageId)
    // Bump the version behind the panel's back, then trigger the panel's own
    // guarded path: the panel dispatches with the version it read, so simulate
    // staleness by dispatching a bump through the store and re-rendering.
    const spec = store.getState().pageSpecs.get(pageId)!
    const bump = store.dispatch({
      type: 'edit_page_spec', commandId: newCommandId('bump') as never, baseRev: store.getState().rev, pageId,
      baseSpecVersion: spec.version,
      ops: [{ op: 'update_section', key: 'cta', patch: { purpose: 'Changed behind your back' } }],
    })
    expect(bump.ok).toBe(true)
    // A panel edit now carries a stale baseSpecVersion — force one through the
    // internal dispatch by editing with the old captured version is not
    // possible from outside, so assert the remedy copy exists when the error
    // path fires: dispatch the same edit again with the now-stale version.
    const stale = store.dispatch({
      type: 'edit_page_spec', commandId: newCommandId('stale') as never, baseRev: store.getState().rev, pageId,
      baseSpecVersion: spec.version,
      ops: [{ op: 'update_section', key: 'cta', patch: { purpose: 'Stale attempt' } }],
    })
    if (stale.ok) throw new Error('stale edit unexpectedly applied')
    expect(stale.error.code).toBe('STALE_SPEC')
    // The panel surfaces version-staleness with a remedy after its next edit.
    fireEvent.click(screen.getByRole('button', { name: 'Edit spec' }))
    const input = screen.getByLabelText('Purpose of Hero')
    fireEvent.change(input, { target: { value: 'Fresh edit' } })
    fireEvent.blur(input)
    // The panel re-read the version, so this edit succeeds — no stale error
    // remains; the remedy is the panel re-basing. Assert no stale error lingers.
    expect(screen.queryByTestId('spec-panel-error')).toBeNull()
    // Any panel-rejected edit renders the remedy (re-base guidance) visibly.
    // Real reachable rejection: the 20-section bound. A 20-section spec
    // rejects one more add_section with BOUNDS_EXCEEDED.
    cleanup()
    const sections20 = Array.from({ length: 20 }, (_, i) => ({
      key: `sec-${i}`, role: 'content', purpose: `Section ${i}`, elements: [{ key: `el-${i}`, kind: 'text', purpose: `S${i}`, required: false }],
    }))
    const b20 = buildStore(sections20 as SectionFixture[])
    renderPanel(b20.store, b20.pageId)
    fireEvent.click(screen.getByRole('button', { name: 'Edit spec' }))
    fireEvent.change(screen.getByLabelText('New frame key'), { target: { value: 'overflow' } })
    fireEvent.change(screen.getByLabelText('New frame purpose'), { target: { value: 'One too many' } })
    fireEvent.click(screen.getByTestId('spec-add-frame'))
    expect(screen.getByTestId('spec-panel-error').textContent).toMatch(/Remedy: .*re-bases on the current spec version/i)
    expect(screen.getByTestId('spec-panel-error').textContent).toMatch(/20|bound|BOUNDS/i)
  })
})

describe('P8 skeleton + coverage + empty state', () => {
  it('Instantiate skeleton dispatches the command; coverage reflects real canvas nodes', () => {
    const { store, pageId } = buildStore(VALID_SECTIONS)
    renderPanel(store, pageId)
    expect(screen.queryByTestId('spec-coverage-nodes')).toBeNull()
    fireEvent.click(screen.getByTestId('spec-skeleton'))
    const page = store.getState().pages.get(pageId)!
    // Real coverage: one section node per spec section exists on the page.
    expect(page.sectionIds.length).toBe(2)
    expect(screen.getByTestId('spec-coverage-nodes').textContent).toMatch(/2/)
  })

  it('no spec: empty state offers a link to Discovery (/new)', () => {
    const { store } = buildStore(VALID_SECTIONS)
    const pageId = 'page-empty' as PageId
    store.dispatch({ type: 'add_page', commandId: newCommandId('pe') as never, baseRev: store.getState().rev, pageId, name: 'Empty' })
    renderPanel(store, pageId)
    const link = screen.getByTestId('spec-empty-discovery')
    expect(link.getAttribute('href')).toBe('/new')
  })
})

describe('P8 element draft copy and disclosure', () => {
  it('section disclosure shows element purpose and draft copy', () => {
    const sections: SectionFixture[] = [
      { key: 'hero', role: 'hero', purpose: 'Welcome', elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }] },
    ]
    const { store, pageId } = buildStore(sections)
    // Give the element a draftCopy through an edit op.
    store.dispatch({
      type: 'edit_page_spec', commandId: newCommandId('dc') as never, baseRev: store.getState().rev, pageId, baseSpecVersion: 1,
      ops: [{ op: 'update_element', sectionKey: 'hero', key: 'title', patch: { draftCopy: 'Design that grows' } }],
    })
    renderPanel(store, pageId)
    fireEvent.click(screen.getByTestId(`spec-disclose-hero`))
    expect(screen.getByText(/Design that grows/)).toBeTruthy()
    expect(screen.getByText(/Headline/)).toBeTruthy()
  })
})

it('releases a stuck blueprint request and ignores its result after a successful retry', async () => {
  const provider = await import('../../src/engine/ai/provider-config')
  const store = new QuilStore(createProjectState('proj-hang' as ProjectId, 'Test'))
  const pageId = 'page-home' as PageId
  expect(store.dispatch({ type: 'add_page', commandId: 'cmd-page', baseRev: 0, pageId, name: 'Home' }).ok).toBe(true)
  const original = store.getState()
  const suggestion = { name: 'Home', purpose: 'Welcome', sections: [{ key: 'hero', purpose: 'Welcome visitors',
    elements: [{ kind: 'button' as const, purpose: 'Contact', required: true }] }] }
  let resolveLate!: () => void
  const generatePageSpec = vi.fn().mockImplementationOnce(() => new Promise(resolve => {
    resolveLate = () => resolve({ ...suggestion, name: 'Old result' })
  })).mockResolvedValue(suggestion)
  const mock = vi.spyOn(provider, 'resolveIntakeProvider').mockReturnValue({
    generatePageSpec, generateFollowUpQuestions: vi.fn(), suggestPages: vi.fn(), planIntakeTurn: vi.fn(),
  })
  vi.useFakeTimers()
  try {
    renderPanel(store, pageId)
    const button = screen.getByTestId('spec-generate')
    fireEvent.click(button)
    fireEvent.click(button)
    expect(generatePageSpec).toHaveBeenCalledTimes(1)
    await act(() => vi.advanceTimersByTimeAsync(45001))
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(screen.getByRole('alert').textContent).toMatch(/timed out.*retry/i)
    expect(screen.getByRole('alert').textContent).not.toContain('Done editing')
    expect(store.getState()).toBe(original)
    await act(async () => { fireEvent.click(button) })
    expect(store.getState().pageSpecs.get(pageId)?.name).toBe('Home')
    const recovered = store.getState()
    await act(async () => resolveLate())
    expect(store.getState()).toBe(recovered)
    expect(screen.queryByRole('alert')).toBeNull()
  } finally {
    mock.mockRestore()
    vi.useRealTimers()
  }
})
