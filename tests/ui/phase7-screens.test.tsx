// Phase 7 — SCR-001 Landing / SCR-002 Projects / SCR-003 Discovery gates.
// Red first per AGENTS.md. jsdom: the repository runs on fake-indexeddb.
//
// SCR-003 revised: the mock provider is erased. Intake only runs when a BYOK
// config is stored (setStoredProviderConfig), and the provider behind the flow
// is the scripted fixture defined inside the hoisted mock factory below —
// test-only, never in src/. Provider failures surface honestly: error + Retry,
// and no demo button exists to fall back to.
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import type { AIProvider } from '../../src/modules/intake/provider'
import { setStoredProviderConfig, type ProviderConfig } from '../../src/engine/ai/byok'

const VALID_CONFIG: ProviderConfig = {
  provider: 'anthropic',
  baseUrl: 'https://api.anthropic.com',
  model: 'claude-sonnet-4-5',
  apiKey: 'sk-test-fixture',
}

const h = vi.hoisted(() => ({ fail: false }))

// The scripted fixture intake provider (and a hard-failing twin) are built
// inside the mock factory: resolveIntakeProvider returns the failing provider
// when h.fail is set, otherwise the deterministic keyword fixture.
vi.mock('../../src/engine/ai/provider-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/engine/ai/provider-config')>()

  const REQUIRED = ['siteType', 'purpose', 'audience', 'primaryAction', 'pages', 'tone']
  const TONE_WORDS = ['calm', 'bold', 'playful', 'professional', 'luxurious', 'warm', 'technical', 'minimal']
  const SITE_TYPES = [
    { re: /booking/i, value: 'booking' },
    { re: /portfolio/i, value: 'portfolio' },
    { re: /shop|store|e-?commerce/i, value: 'ecommerce' },
    { re: /saas|dashboard|web app/i, value: 'saas' },
    { re: /blog/i, value: 'blog' },
    { re: /docs|documentation/i, value: 'docs' },
  ]
  const ACTIONS = [
    { re: /buy|purchase|order/i, value: 'purchase' },
    { re: /book|appointment/i, value: 'book' },
    { re: /sign[- ]?up|register/i, value: 'sign-up' },
    { re: /contact|email/i, value: 'contact' },
    { re: /donate/i, value: 'donate' },
  ]
  const ASK_COPY: Record<string, { question: string; options?: string[] }> = {
    siteType: { question: 'What kind of site are you building — a shop, a portfolio, or a booking site?', options: ['Marketing', 'E-commerce', 'Portfolio', 'Booking', 'SaaS'] },
    purpose: { question: 'What does your business or project do?' },
    audience: { question: 'Who is the site for? Name one group of people.' },
    primaryAction: { question: 'What is the one thing a visitor should do on the site?', options: ['Buy something', 'Book an appointment', 'Sign up', 'Contact you', 'Donate'] },
    pages: { question: 'Which pages does the site need? Name one.' },
    tone: { question: 'How should the site feel — calm, bold, professional, or something else?', options: ['Calm', 'Bold', 'Playful', 'Professional', 'Minimal'] },
  }

  type StateView = Record<string, unknown>

  const slotEntry = (state: StateView, slot: string): { value?: unknown } | undefined =>
    state[slot] as { value?: unknown } | undefined

  function extractTurn(state: StateView, turn: string) {
    const updates: Array<{ slot: string; value: unknown; basis: 'stated'; confidence: number; evidence: string }> = []
    const push = (slot: string, value: unknown, evidence: string): void => {
      updates.push({ slot, value, basis: 'stated', confidence: 0.95, evidence: evidence.slice(0, 280) })
    }
    const has = (slot: string): boolean => slotEntry(state, slot)?.value !== undefined

    if (!has('siteType')) {
      for (const t of SITE_TYPES) {
        const m = turn.match(t.re)
        if (m) { push('siteType', t.value, m[0]); break }
      }
    }
    if (!has('purpose')) push('purpose', turn.slice(0, 280), turn.slice(0, 80))
    if (!has('audience')) {
      const m = turn.match(/audience (?:is|are) ([^.,]+?)(?:\.|,|$)/i) ?? turn.match(/for ([^.,—]+?)(?: called|\.|,|—|$)/i)
      if (m) push('audience', [m[1]!.trim()], m[0])
    }
    if (!has('primaryAction')) {
      for (const a of ACTIONS) {
        const m = turn.match(a.re)
        if (m) { push('primaryAction', a.value, m[0]); break }
      }
    }
    if (!has('pages')) {
      const names = [...turn.matchAll(/"([^"]{1,60})"/g)].map((m) => ({ name: m[1]!, purpose: `The ${m[1]} page` }))
      if (names.length > 0) push('pages', names, `"${names[0]!.name}"`)
    }
    if (!has('tone')) {
      const words = new Set(turn.toLowerCase().split(/\W+/))
      const tones = TONE_WORDS.filter(w => words.has(w))
      if (tones.length > 0) push('tone', tones.slice(0, 3), tones[0]!)
    }
    return updates
  }

  const fixtureIntakeProvider: AIProvider = {
    async planIntakeTurn(input) {
      const updates = extractTurn(input.state, input.userTurn)
      const merged: StateView = { ...input.state }
      for (const u of updates) merged[u.slot] = { value: u.value }
      const gap = REQUIRED.find((slot) => slotEntry(merged, slot)?.value === undefined) ?? null
      const next = gap
        ? { kind: 'ask' as const, slots: [gap], question: ASK_COPY[gap]!.question, options: ASK_COPY[gap]!.options, why: 'This helps shape the next design decisions.' }
        : { kind: 'done' as const }
      return { updates, next }
    },
    async generateFollowUpQuestions() {
      return [{ id: 'purpose', question: 'What does your business or project do?', skippable: false }]
    },
    async suggestPages() {
      return []
    },
    async generatePageSpec(input) {
      return {
        name: input.pageName,
        purpose: `The ${input.pageName} page`,
        sections: [{ key: 'hero', purpose: 'State the value', elements: [{ key: 'headline', kind: 'heading', purpose: 'Say what this is', required: true }] }],
      }
    },
  }

  const failingProvider: AIProvider = {
    async planIntakeTurn() { throw new Error('Provider endpoint unreachable') },
    async generateFollowUpQuestions() { throw new Error('Provider endpoint unreachable') },
    async suggestPages() { throw new Error('Provider endpoint unreachable') },
    async generatePageSpec() { throw new Error('Provider endpoint unreachable') },
  }

  return {
    ...actual,
    resolveIntakeProvider: () => (h.fail ? failingProvider : fixtureIntakeProvider),
  }
})

import { act, render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import type { ProjectId } from '../../src/core'
import { projectRepository } from '../../src/persistence'
import Landing from '../../src/pages/Landing'
import Projects from '../../src/pages/Projects'
import { IntakeFlow } from '../../src/app/intake-flow/IntakeFlow'
import { webcrypto } from 'node:crypto'
import { draftOwner, saveDraft, type Draft } from '../../src/app/intake-flow/draft'

beforeEach(async () => {
  await saveDraft(draftOwner(), null)
  sessionStorage.clear()
  setStoredProviderConfig(null)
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
  setStoredProviderConfig(null)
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

// Every intake test runs with a stored BYOK config — the flow cannot start
// without one (SCR-003 revised), so the fixture provider is the only way in.
async function seedConfiguredFlow(): Promise<void> {
  setStoredProviderConfig(VALID_CONFIG)
  await projectRepository.init()
  renderAt(<IntakeFlow />, '/new')
  fireEvent.click(await screen.findByText('Start designing'))
}

describe('SCR-003 start turn', () => {
  it('asks "What are you building?" with three examples that fill without submitting', async () => {
    await seedConfiguredFlow()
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
    // The engine drives the same scripted fixture the UI uses — two real
    // step() calls put stated slots into the session.
    const { resolveIntakeProvider } = await import('../../src/engine/ai/provider-config')
    const provider = resolveIntakeProvider()
    expect(provider).toBeTruthy()
    const intake = await import('../../src/modules/intake')
    const session = intake.createIntakeSession()
    const first = await intake.step(session, 'A small booking site for a barber shop called Sharp', provider!, 0)
    expect(first.session.slots.size).toBeGreaterThan(0)
    expect(first.error).toBeUndefined()

    // The component renders both lists from the session via the same helpers
    // the flow uses — assert the DOM contract through a live flow instead.
    await seedConfiguredFlow()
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
    await seedConfiguredFlow()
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
  })

  it('shows error + Retry, mutates nothing, and offers no demo fallback', async () => {
    // A configured BYOK provider is what makes silent fallback dishonest.
    h.fail = true
    await seedConfiguredFlow()
    const input = screen.getByTestId('intake-start-input')
    fireEvent.change(input, { target: { value: 'A booking site' } })
    fireEvent.submit(input.closest('form')!)
    await waitFor(() => expect(screen.getByTestId('intake-provider-error')).toBeTruthy(), { timeout: 5000 })
    expect(screen.getByTestId('intake-provider-error').textContent).toMatch(/Provider endpoint unreachable/)
    expect(screen.getByTestId('intake-retry')).toBeTruthy()
    // SCR-003 revised: no demo/offline fallback exists — the control is gone.
    expect(screen.queryByTestId('intake-demo')).toBeNull()
    // Nothing was answered: no confirmed facts appeared from the failure.
    expect(screen.queryByTestId('intake-confirmed-facts')).toBeNull()
    // Retry with the provider still failing: the error is shown again, session inert.
    fireEvent.click(screen.getByTestId('intake-retry'))
    await waitFor(() => expect(screen.getByTestId('intake-provider-error')).toBeTruthy(), { timeout: 5000 })
    expect(screen.queryByTestId('intake-confirmed-facts')).toBeNull()
  })
})

describe('SCR-003 two runs, two persisted IDs', () => {
  it('completing intake twice persists two different project ids', { timeout: 40000 }, async () => {
    const ids: string[] = []
    for (let run = 0; run < 2; run++) {
      cleanup()
      h.fail = false
      await seedConfiguredFlow()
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

describe('Intake recovery', () => {
  const brief = 'A calm portfolio for clients. Contact me. Pages: "Home" "Work".'
  const submit = () => {
    const input = screen.getByTestId('intake-start-input')
    fireEvent.change(input, { target: { value: brief } })
    fireEvent.submit(input.closest('form')!)
  }
  afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers() })
  it('opens the saved project without repeating approval when draft cleanup fails', async () => {
    await seedConfiguredFlow()
    submit()
    await screen.findByTestId('intake-stack')
    const write = vi.spyOn(projectRepository, 'writeSnapshot')
    const remove = Storage.prototype.removeItem
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (this: Storage, key) {
      if (key.startsWith('quil.intake.1/')) throw new Error('blocked')
      remove.call(this, key)
    })
    fireEvent.click(screen.getByTestId('intake-approve'))
    expect(await screen.findByText(/could not clear/i)).toBeTruthy()
    const id = write.mock.calls[0]![0]
    expect(screen.getByText('Open workspace').getAttribute('href')).toBe('/p/' + id)
    expect(screen.queryByTestId('intake-approve')).toBeNull()
    expect(write).toHaveBeenCalledTimes(1)
    expect((await projectRepository.load(id))?.pages.size).toBe(2)
  })


  it('retries the original first turn after timeout without inventing a second answer', async () => {
    const { resolveIntakeProvider } = await import('../../src/engine/ai/provider-config')
    const plan = vi.spyOn(resolveIntakeProvider()!, 'planIntakeTurn').mockImplementationOnce(() => new Promise(() => {}))
    await seedConfiguredFlow()
    vi.useFakeTimers()
    submit()
    await act(() => vi.advanceTimersByTimeAsync(45001))
    expect(screen.getByTestId('intake-provider-error').textContent).toMatch(/timed out/i)
    expect(screen.queryByTestId('intake-navigated')).toBeNull()
    vi.useRealTimers()
    fireEvent.click(screen.getByTestId('intake-retry'))
    await screen.findByTestId('intake-stack')
    expect(plan.mock.calls.map(([input]) => input.userTurn)).toEqual([brief, brief])
  })

  it('locks the approved stack during persistence and recovers the same id after a failed write', async () => {
    await seedConfiguredFlow()
    submit()
    await screen.findByTestId('intake-stack')
    const write = vi.spyOn(projectRepository, 'writeSnapshot')
    let fail!: () => void
    write.mockImplementationOnce(() => new Promise((_, reject) => {
      fail = () => reject(new Error('private storage details'))
    }))
    const approve = screen.getByTestId('intake-approve')
    fireEvent.click(approve)
    fireEvent.click(approve)
    await waitFor(() => expect(write).toHaveBeenCalledTimes(1))
    const id = write.mock.calls[0]![0]
    fireEvent.click(screen.getByRole('button', { name: 'Remove Work' }))
    expect(screen.queryByRole('button', { name: 'Edit Work' })).toBeTruthy()
    await act(async () => fail())
    expect(screen.getByTestId('stack-error').textContent).toMatch(/storage.*retry/i)
    expect(screen.getByTestId('stack-error').textContent).not.toContain('private')
    expect(screen.queryByTestId('intake-navigated')).toBeNull()
    expect(await projectRepository.load(id)).toBeNull()
    fireEvent.click(approve)
    const done = await screen.findByTestId('intake-navigated')
    expect(done.getAttribute('data-project-id')).toBe(id)
    expect(write.mock.calls.map(([key]) => key)).toEqual([id, id])
    expect((await projectRepository.load(id))?.pages.size).toBe(2)
  })
})

describe('SCR-003 encrypted intake drafts', () => {
  beforeEach(() => { vi.stubGlobal('crypto', webcrypto) })

  it('lets the user retry a blocked discard without losing the stored draft', async () => {
    setStoredProviderConfig(VALID_CONFIG)
    const key = 'quil.intake.1/' + draftOwner()
    sessionStorage.setItem(key, 'enc-v1:incomplete')
    renderAt(<IntakeFlow />, '/new')
    await screen.findByText(/Could not restore/)
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementationOnce(() => { throw new Error('blocked') })
    fireEvent.click(screen.getByText('Discard draft'))
    expect(await screen.findByText(/Could not discard/)).toBeTruthy()
    expect(sessionStorage.getItem(key)).toBe('enc-v1:incomplete')
    fireEvent.click(screen.getByText('Discard draft'))
    expect(await screen.findByText('Start designing')).toBeTruthy()
    expect(sessionStorage.getItem(key)).toBeNull()
  })
  afterEach(() => { vi.restoreAllMocks() })

  it('keeps edits visible on encryption failure and restores the recovered save', async () => {
    const encrypt = vi.spyOn(webcrypto.subtle, 'encrypt').mockRejectedValue(new Error('unavailable'))
    await seedConfiguredFlow()
    const input = screen.getByTestId('intake-start-input') as HTMLTextAreaElement
    fireEvent.change(input, { target: { value: 'Private idea' } })
    expect(await screen.findByText(/Draft unavailable/)).toBeTruthy()
    expect(input.value).toBe('Private idea')
    const key = 'quil.intake.1/' + draftOwner()
    expect(sessionStorage.getItem(key)).toBeNull()
    encrypt.mockRestore()
    fireEvent.change(input, { target: { value: 'Private idea revised' } })
    expect(await screen.findByText('Draft saved in this tab')).toBeTruthy()
    expect(screen.queryByText(/Draft unavailable/)).toBeNull()
    const saved = sessionStorage.getItem(key)
    expect(saved).toMatch(/^enc-v1:/)
    expect(saved).not.toContain('Private idea')
    cleanup()
    const decrypt = vi.spyOn(webcrypto.subtle, 'decrypt').mockRejectedValueOnce(new Error('busy'))
    renderAt(<IntakeFlow />, '/new')
    expect(await screen.findByText(/Could not restore/)).toBeTruthy()
    expect(sessionStorage.getItem(key)).toBe(saved)
    fireEvent.click(screen.getByText('Retry'))
    expect(await screen.findByDisplayValue('Private idea revised')).toBeTruthy()
    expect(decrypt).toHaveBeenCalledTimes(2)
  })

  it('does not let a late write overwrite a newer edit or resurrect a cleared draft', async () => {
    const owner = draftOwner()
    const key = 'quil.intake.1/' + owner
    const draft: Draft = { owner, version: 1, at: Date.now(), stage: 'start', commands: [], skipped: [],
      pages: [], question: null, editId: null, start: 'first', answer: '', name: '', purpose: '' }
    for (const next of [{ ...draft, start: 'second' }, null]) {
      let release!: (value: ArrayBuffer) => void
      const delayed = new Promise<ArrayBuffer>(resolve => { release = resolve })
      const encrypt = vi.spyOn(webcrypto.subtle, 'encrypt').mockReturnValueOnce(delayed)
      const first = saveDraft(owner, draft)
      await vi.waitFor(() => expect(encrypt).toHaveBeenCalled())
      expect(await saveDraft(owner, next)).toBe(true)
      const latest = sessionStorage.getItem(key)
      release(new ArrayBuffer(16))
      await first
      expect(sessionStorage.getItem(key)).toBe(latest)
      encrypt.mockRestore()
    }
  })
})
