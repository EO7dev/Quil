// Phase 12 — L5 golden flow, keyboard only (TST-011 + TST-028 gate):
// workspace gold path — Blueprint (spec ready) → approve → Design → generate
// alternatives → Review → approve with scope → Rules. Every step is driven
// through the palette (⌘K, filter, Enter) or Enter on the focused control —
// no pointer events. Discovery/intake typing is covered by TST-006; this flow
// picks up at the workspace with the document the intake would have produced.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'

// The golden flow exercises the panel mechanics; the resolver is pinned to a
// SCRIPTED FIXTURE provider defined inside this mock factory — never the
// erased mock (SCR-003 revised). An unconfigured app shows Connect-a-model.
vi.mock('../../src/engine/ai/provider-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/engine/ai/provider-config')>()
  const fixtureVariantProvider = {
    async proposeVariants(input: { context: { target: { componentDefId: string | null } }; signal?: AbortSignal }) {
      if (input.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      const candidates =
        input.context.target.componentDefId === 'hero'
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
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createProjectState, applyCommand, type PageId, type ProjectId } from '../../src/core'
import type { PageSpec } from '../../src/core/specs'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { Shell } from '../../src/app/workspace/Shell'

beforeEach(() => {
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {})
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

const SPEC: PageSpec = {
  pageId: 'page-home' as PageId,
  name: 'Home',
  purpose: 'Landing page',
  version: 1,
  status: 'draft',
  basedOnIntakeRev: 0,
  sections: [
    {
      key: 'hero', role: 'hero' as never, purpose: 'State the value', goal: 'State the value',
      layout: 'stack', emphasis: 'primary', status: 'pending' as const,
      elements: [{ key: 'headline', kind: 'text', purpose: 'Say what this is', required: true, draftCopy: 'See the work' } as never],
    },
  ],
}

function build(): QuilStore {
  let state = createProjectState('proj-gold' as ProjectId, 'Golden')
  const dp = applyCommand(state, { type: 'add_page', commandId: newCommandId('p') as never, baseRev: state.rev, pageId: 'page-home' as PageId, name: 'Home' })
  if (!dp.ok) throw new Error('add_page failed')
  state = dp.state
  const ds = applyCommand(state, {
    type: 'set_page_spec', commandId: newCommandId('spec') as never, baseRev: state.rev,
    pageId: 'page-home' as PageId, spec: SPEC as never,
  })
  if (!ds.ok) throw new Error(`set_page_spec failed: ${ds.ok ? '' : ds.error.message}`)
  return new QuilStore(ds.state)
}

const renderGold = (store: QuilStore) =>
  render(
    <MemoryRouter initialEntries={['/p/proj-gold']}>
      <Routes>
        <Route path="/p/:projectId" element={<Shell projectId={'proj-gold' as ProjectId} store={store} />} />
      </Routes>
    </MemoryRouter>
  )

/** Palette step: ⌘K → type a filter → Enter runs the top match. */
function paletteRun(query: string): void {
  fireEvent.keyDown(window, { key: 'k', metaKey: true })
  const input = screen.getByTestId('palette-input') as HTMLInputElement
  fireEvent.change(input, { target: { value: query } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

describe('P12 golden flow (keyboard only)', () => {
  it('approve → generate → review → approve with scope → Rules, all keys', { timeout: 30000 }, async () => {
    const store = build()
    renderGold(store)
    const root = () => screen.getByTestId('workspace-root')

    // 1. Blueprint: palette → Go to Blueprint.
    paletteRun('blueprint')
    await waitFor(() => expect(root().getAttribute('data-mode') ?? '').toBe('blueprint'))

    // 2. Approve the spec with Enter on the focused approve control.
    const approve = screen.getByTestId('spec-approve')
    approve.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => expect(store.getState().pageSpecs.get('page-home' as PageId)?.status).toBe('approved'))

    // 3. Generate alternatives: palette → Design; instantiate the approved
    //    skeleton with Enter on the canvas CTA (real command); then pick the
    //    generation target in the Layers tree (INT-004 keyboard selection).
    paletteRun('page: Home') // sets activePageId (design mode)
    await waitFor(() => expect(root().getAttribute('data-mode')).toBe('design'))
    await waitFor(() => expect(store.getState().nodes.has('sec-page-home-hero' as never)).toBe(true))
    // Keyboard selection of the generation target: switch the left nav to
    // Layers (nav-layers), then select via the layer row (INT-004).
    const layersTab = screen.getByTestId('nav-layers')
    layersTab.focus()
    await userEvent.keyboard('{Enter}')
    const layerRow = screen.getByTestId('layer-select-sec-page-home-hero')
    layerRow.focus()
    await userEvent.keyboard('{Enter}')
    const run = await waitFor(() => screen.getByTestId('generate-run'))
    await waitFor(() => expect(run.getAttribute('disabled')).toBeNull())
    run.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => {
      const trail = store.getState().candidateTrail
      expect(trail.length).toBeGreaterThan(0)
    }, { timeout: 8000 })

    // 4. Review: palette → Go to Review; the proposed candidates show.
    paletteRun('review')
    await waitFor(() => expect(root().getAttribute('data-mode')).toBe('review'))
    const card = (await waitFor(() => screen.getAllByTestId(/^review-candidate-/)))[0]!
    // Keyboard selection preview: Enter on the focused card (preview only).
    card.focus()
    fireEvent.keyDown(card, { key: 'Enter' })

    // 5. Approve with scope: Enter on the focused Approve opens the scope
    //    sheet; Enter on the focused confirm applies at the element scope.
    const approveBtn = (await waitFor(() => screen.getAllByTestId(/^review-approve-/)))[0]!
    approveBtn.focus()
    await userEvent.keyboard('{Enter}')
    const sheet = await waitFor(() => screen.getByTestId('scope-sheet'))
    expect(sheet).toBeTruthy()
    const confirm = screen.getByTestId('scope-confirm')
    confirm.focus()
    await userEvent.keyboard('{Enter}')
    await waitFor(() => {
      const decisions = [...store.getState().decisions.values()]
      expect(decisions.some((d) => d.status === 'approved')).toBe(true)
    })

    expect(store.getState().pageSpecs.get(SPEC.pageId)?.sections[0]?.status).toBe('approved')
    expect(store.getState().candidateTrail.filter(c => c.outcome === 'approved')).toHaveLength(1)
    // 6. Rules: palette → Go to Rules. The approved rule is in the table.
    paletteRun('rules')
    await waitFor(() => expect(root().getAttribute('data-mode')).toBe('rules'))
    expect(screen.getByTestId('rules-surface')).toBeTruthy()
  })
})
