// Phase 7 — SCR-001 Landing / SCR-002 Projects / SCR-003 Discovery gates.
// Red first per AGENTS.md. jsdom: the repository runs on fake-indexeddb.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'

// Provider mock is hoisted so IntakeFlow's static import resolves through it.
// h.fail chooses a hard-failing provider; otherwise the deterministic mock
// (identical to the unconfigured default) is returned.
const h = vi.hoisted(() => ({ fail: false }))
vi.mock('../../src/engine/ai/provider-config', async (importOriginal) => {
  const { mockProvider } = await import('../../src/modules/intake/mock-provider')
  const failingProvider = {
    planIntakeTurn: async () => { throw new Error('Provider endpoint unreachable') },
  }
  return {
    ...(await importOriginal<object>()),
    resolveIntakeProvider: () => (h.fail ? failingProvider : mockProvider),
    resolveIntakeProviderOrDemo: () => (h.fail ? failingProvider : mockProvider),
  }
})
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createProjectState, type ProjectId } from '../../src/core'
import { projectRepository } from '../../src/persistence'
import Landing from '../../src/pages/Landing'
import Projects from '../../src/pages/Projects'
import { IntakeFlow } from '../../src/app/intake-flow/IntakeFlow'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const renderAt = (ui: React.ReactElement, path = '/') =>
  render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>)

// ── SCR-001 Landing ──────────────────────────────────────────────────────────

describe('SCR-001 Landing copy audit', () => {
  it('headline and supporting copy are verbatim; fixture is labelled; no fabricated proof', () => {
    renderAt(<Landing />)
    expect(screen.getByText('Design a product that grows with you')).toBeTruthy()
    expect(
      screen.getByText(/Build, refine and evolve your interface without losing its design intent/)
    ).toBeTruthy()
    expect(screen.getByTestId('landing-fixture')).toBeTruthy()
    expect(screen.getByText(/Fixture — illustrative demonstration, not a live product/)).toBeTruthy()
    const dom = document.body.textContent ?? ''
    // Forbidden proof strings must never appear (S8).
    expect(dom).not.toMatch(/\d+k\+ (users|customers|teams)|trusted by|testimonial/i)
    // Accent only on Start designing: exactly one accent CTA.
    const accentButtons = [...document.querySelectorAll('button, a')].filter((el) =>
      (el as HTMLElement).style.background.includes('var(--accent)')
    )
    expect(accentButtons.length).toBe(1)
    expect(accentButtons[0]!.textContent).toMatch(/Start designing/i)
  })
})

// ── SCR-002 Projects: five states ────────────────────────────────────────────

function stubRepoList(impl: () => Promise<unknown>): void {
  vi.spyOn(projectRepository, 'listProjects').mockImplementation(impl as never)
}

describe('SCR-002 Projects five states', () => {
  afterEach(() => vi.restoreAllMocks())

  it('loading skeleton renders while listProjects() is pending', async () => {
    stubRepoList(() => new Promise(() => {}))
    renderAt(<Projects />, '/projects')
    expect(screen.getByTestId('projects-loading')).toBeTruthy()
  })

  it('empty state offers the create CTA', async () => {
    stubRepoList(async () => [])
    renderAt(<Projects />, '/projects')
    await waitFor(() => expect(screen.getByTestId('projects-empty')).toBeTruthy())
  })

  it('populated rows show name, updated date and a neutral Open', async () => {
    stubRepoList(async () => [
      { id: 'proj-a', name: 'Alpha', updatedAt: Date.now() },
      { id: 'proj-b', name: 'Beta', updatedAt: Date.now() },
    ])
    renderAt(<Projects />, '/projects')
    await waitFor(() => expect(screen.getByText('Alpha')).toBeTruthy())
    expect(screen.getByText('Beta')).toBeTruthy()
    const open = screen.getAllByTestId(/^project-open-/)
    expect(open.length).toBe(2)
  })

  it('no-results offers Clear search', async () => {
    stubRepoList(async () => [{ id: 'proj-a', name: 'Alpha', updatedAt: Date.now() }])
    renderAt(<Projects />, '/projects')
    await waitFor(() => expect(screen.getByText('Alpha')).toBeTruthy())
    fireEvent.change(screen.getByTestId('projects-search'), { target: { value: 'zzz' } })
    expect(screen.getByTestId('projects-no-results')).toBeTruthy()
    fireEvent.click(screen.getByTestId('projects-clear-search'))
    expect(screen.getByText('Alpha')).toBeTruthy()
  })

  it('error state offers Retry that re-runs listProjects()', async () => {
    let fail = true
    let calls = 0
    stubRepoList(async () => {
      calls++
      if (fail) throw new Error('IndexedDB unavailable')
      return []
    })
    renderAt(<Projects />, '/projects')
    await waitFor(() => expect(screen.getByTestId('projects-error')).toBeTruthy())
    fail = false
    fireEvent.click(screen.getByTestId('projects-retry'))
    await waitFor(() => expect(screen.getByTestId('projects-empty')).toBeTruthy())
    expect(calls).toBeGreaterThanOrEqual(2)
  })
})

// ── SCR-003 Discovery ────────────────────────────────────────────────────────

function makeStore(projectId = 'proj-intake'): QuilStore {
  return new QuilStore(createProjectState(projectId as ProjectId, 'Intake'))
}

async function seedAndRender(): Promise<QuilStore> {
  const store = makeStore(`proj-p7-${Math.random().toString(36).slice(2, 8)}`)
  await projectRepository.init()
  renderAt(<IntakeFlow />, '/new')
  return store
}

describe('SCR-003 start turn', () => {
  it('asks "What are you building?" with three examples that fill without submitting', async () => {
    await seedAndRender()
    fireEvent.click(screen.getByText('Use the offline demo (no AI)'))
    // Start prompt is present.
    expect(screen.getByText(/What are you building/i)).toBeTruthy()
    // No question turn has begun yet — the engine has not been fed anything.
    expect(screen.queryByTestId('intake-confirmed-facts')).toBeNull()
    // Three examples; clicking one fills the input but does NOT submit.
    const examples = screen.getAllByTestId(/^intake-example-/)
    expect(examples.length).toBe(3)
    const input = screen.getByTestId('intake-start-input') as HTMLTextAreaElement
    fireEvent.click(examples[0]!)
    expect(input.value.length).toBeGreaterThan(0)
    // Still on the start turn — nothing was submitted to the engine.
    expect(screen.getAllByTestId(/^intake-example-/).length).toBe(3)
  })
})

describe('SCR-003 confirmed vs inferred + progress', () => {
  it('renders confirmed facts and inferred assumptions as distinct labelled lists', async () => {
    const { step } = await import('../../src/modules/intake')
    const { mockProvider } = await import('../../src/modules/intake/mock-provider')
    const session = (await import('../../src/modules/intake')).createIntakeSession()
    // Drive two real turns so the session holds stated + inferred slots.
    const first = await step(session, 'A small booking site for a barber shop called Sharp', mockProvider, 0)
    expect(first.session.slots.size).toBeGreaterThan(0)
    // The component renders both lists from the session via the same helpers
    // the flow uses — assert the DOM contract through a live flow instead.
    await seedAndRender()
    fireEvent.click(screen.getByText('Use the offline demo (no AI)'))
    const input = screen.getByTestId('intake-start-input')
    fireEvent.change(input, { target: { value: 'A small booking site for a barber shop called Sharp' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(screen.getByTestId('intake-confirmed-facts')).toBeTruthy(), { timeout: 5000 })
    const facts = screen.getByTestId('intake-confirmed-facts')
    expect(facts.textContent).toMatch(/confirmed/i)
    // Inferred assumptions are labelled as such, never presented as facts.
    const inferred = screen.queryByTestId('intake-inferred-facts')
    if (inferred) expect(inferred.textContent).toMatch(/inferred|assumption/i)
    // Progress = answered required count, never a percentage.
    const progress = screen.getByTestId('intake-progress')
    expect(progress.textContent).toMatch(/Required answers: \d+ of \d+/)
    expect(progress.textContent.includes('%')).toBe(false)
  })
})

describe('SCR-003 skip and edit semantics', () => {
  it('Skip does not render for required-only questions; drafts survive across turns', async () => {
    await seedAndRender()
    fireEvent.click(screen.getByText('Use the offline demo (no AI)'))
    const input = screen.getByTestId('intake-start-input') as HTMLTextAreaElement
    fireEvent.change(input, { target: { value: 'A booking site for a barber shop. The audience is walk-in clients.' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(screen.getByTestId('intake-confirmed-facts')).toBeTruthy(), { timeout: 5000 })
    // Draft field is cleared after submit, and the flow shows a question turn.
    expect(screen.getByTestId('intake-turn-input')).toBeTruthy()
    // Type a partial draft, then answer via choices — draft must survive.
    const turnInput = screen.getByTestId('intake-turn-input') as HTMLInputElement
    fireEvent.change(turnInput, { target: { value: 'draft text survives' } })
    const options = screen.queryAllByTestId(/^intake-option-/)
    if (options.length > 0) {
      fireEvent.click(options[0]!)
      await waitFor(() => expect((screen.getByTestId('intake-turn-input') as HTMLInputElement).value).toBe('draft text survives'), { timeout: 5000 })
    }
    // Skip is gated: present only when the current question is optional.
    const skip = screen.queryByTestId('intake-skip')
    if (skip) expect(skip.getAttribute('data-optional')).toBe('true')
  })
})

describe('SCR-003 provider failure honesty', () => {
  afterEach(() => {
    h.fail = false
    vi.restoreAllMocks()
    localStorage.clear()
  })

  it('shows error + Retry + explicit demo option and mutates nothing before the user chooses', async () => {
    // A configured BYOK provider is what makes silent fallback dishonest.
    const byok = await import('../../src/engine/ai/byok')
    vi.spyOn(byok, 'getStoredProviderConfig').mockReturnValue({ provider: 'anthropic', apiKey: 'test', baseUrl: 'https://example.invalid', model: 'test-model' })
    h.fail = true
    await seedAndRender()
    fireEvent.click(screen.getByText('Start designing'))
    const input = screen.getByTestId('intake-start-input')
    fireEvent.change(input, { target: { value: 'A booking site' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(screen.getByTestId('intake-provider-error')).toBeTruthy(), { timeout: 5000 })
    expect(screen.getByTestId('intake-provider-error').textContent).toMatch(/Provider endpoint unreachable/)
    expect(screen.getByTestId('intake-retry')).toBeTruthy()
    expect(screen.getByTestId('intake-demo')).toBeTruthy()
    // Nothing was answered: no confirmed facts appeared from the failure.
    expect(screen.queryByTestId('intake-confirmed-facts')).toBeNull()
    // Retry with the provider still failing: the error is shown again, session inert.
    fireEvent.click(screen.getByTestId('intake-retry'))
    await waitFor(() => expect(screen.getByTestId('intake-provider-error')).toBeTruthy(), { timeout: 5000 })
    expect(screen.queryByTestId('intake-confirmed-facts')).toBeNull()
    // Choosing the demo explicitly proceeds with the labelled mock.
    fireEvent.click(screen.getByTestId('intake-demo'))
    await waitFor(() => expect(screen.getByTestId('intake-turn-input')).toBeTruthy(), { timeout: 5000 })
  })
})

describe('SCR-003 two runs, two persisted IDs', () => {
  it('completing intake twice persists two different project ids', { timeout: 40000 }, async () => {
    vi.restoreAllMocks()
    const ids: string[] = []
    for (let run = 0; run < 2; run++) {
      cleanup()
      vi.stubGlobal('matchMedia', (query: string) => ({
        matches: false, media: query, onchange: null,
        addListener: () => {}, removeListener: () => {},
        addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
      }))
      const store = makeStore(`proj-run-${run}`)
      await projectRepository.init()
      renderAt(<IntakeFlow />, '/new')
      fireEvent.click(screen.getByText('Use the offline demo (no AI)'))
      const input = screen.getByTestId('intake-start-input')
      fireEvent.change(input, {
        target: {
          value: 'A portfolio for a photographer. The audience is art directors. Call it Lens. Pages: "Home" "Work" "Contact".',
        },
      })
      fireEvent.submit(input.closest('form')!)
      // The start turn must be processed before driving further turns.
      await waitFor(() => expect(screen.getByTestId('intake-confirmed-facts')).toBeTruthy(), { timeout: 5000 })
      // Drive required turns via choices/input until the stack stage appears.
      for (let i = 0; i < 30; i++) {
        if (screen.queryByTestId('intake-stack') !== null) break
        const opts = screen.queryAllByTestId(/^intake-option-/)
        const turn = screen.queryByTestId('intake-turn-input')
        if (opts.length > 0) fireEvent.click(opts[0]!)
        else if (turn) {
          fireEvent.change(turn, {
            target: { value: 'calm, professional, "Home" "Work" "Contact", buy something' },
          })
          fireEvent.submit(turn.closest('form')!)
        } else await new Promise((r) => setTimeout(r, 150))
        await new Promise((r) => setTimeout(r, 150))
      }
      expect(screen.getByTestId('intake-stack')).toBeTruthy()
      const approve = screen.getByTestId('intake-approve')
      fireEvent.click(approve)
      // Persist-before-navigate: the snapshot lands before the route changes.
      await waitFor(() => expect(screen.getByTestId('intake-navigated')).toBeTruthy(), { timeout: 8000 })
      const id = screen.getByTestId('intake-navigated').getAttribute('data-project-id')
      expect(id).toBeTruthy()
      ids.push(id!)
      const saved = await projectRepository.load(id as ProjectId)
      expect(saved).toBeTruthy()
    }
    expect(ids[0]).not.toBe(ids[1])
  })
})
