// ENG-EXTRACT-001 Phase 4b — tests for runIntakeTurn (SCR-003 revised).
//
// step() itself never throws (it converts provider failures into result.error),
// so the module is mocked here — in the test file only — to control every
// outcome branch deterministically. There is no mock provider anywhere in
// src/: provider throws map to provider-throw, result.error maps to
// provider-failure (never silently swallowed, even when a fallback question
// exists), and a non-null provider IS the BYOK configuration — there is no
// byokConfigured flag anymore.
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { createProjectState } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { runIntakeTurn } from '../../src/engine/usecases/intake-turn'
import type { IntakeSession, IntakeTurnResult } from '../../src/modules/intake'
import type { AIProvider } from '../../src/modules/intake/provider'

vi.mock('../../src/modules/intake', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/modules/intake')>()),
  step: vi.fn(),
}))

import { step } from '../../src/modules/intake'

const stepMock = vi.mocked(step)

function fakeProvider(): AIProvider {
  return {
    generateFollowUpQuestions: vi.fn(async () => []),
    suggestPages: vi.fn(async () => []),
    generatePageSpec: vi.fn(async () => ({}) as never),
    planIntakeTurn: vi.fn(async () => ({}) as never),
  }
}

function fakeStore(): QuilStore {
  return new QuilStore(createProjectState('proj-turn-fixture' as never, 'X'))
}

function session(): IntakeSession {
  return { turnIdCounter: 0, slots: new Map(), summary: '', lastQuestion: '', turnRecords: [], complete: false }
}

// SCR-003 revised: no byokConfigured flag. A non-null provider IS the
// configuration; callers gate on the resolver before invoking a turn.
const BASE_ARGS = () => ({
  session: session(),
  userTurn: 'sell widgets online',
  provider: fakeProvider(),
})

describe('runIntakeTurn — failure paths first', () => {
  beforeEach(() => {
    stepMock.mockReset()
  })

  it('maps a thrown provider error to provider-throw, raw', async () => {
    stepMock.mockRejectedValue(new TypeError('network down'))
    const store = fakeStore()
    const outcome = await runIntakeTurn({ ...BASE_ARGS(), store })
    expect(outcome).toEqual({ kind: 'provider-throw', error: expect.any(TypeError) })
    // Nothing was dispatched.
    expect(store.getState().rev).toBe(0)
  })

  it('surfaces result.error as provider-failure, even when a fallback question exists (SCR-003: never silent)', async () => {
    stepMock.mockResolvedValue({
      session: session(),
      done: false,
      error: 'boom',
      question: { kind: 'ask', slots: ['siteType'], question: 'q', options: ['a'], why: 'w' },
    } as unknown as IntakeTurnResult)
    const outcome = await runIntakeTurn({ ...BASE_ARGS(), store: fakeStore() })
    // Continuing on the fallback question would fake the turn — the error is
    // returned to the UI, which shows it with Retry.
    expect(outcome).toEqual({ kind: 'provider-failure', message: 'boom' })
  })
})

describe('runIntakeTurn — dispatch', () => {
  beforeEach(() => {
    stepMock.mockReset()
  })

  it('dispatches the produced command and reports done', async () => {
    const next = session()
    stepMock.mockResolvedValue({
      session: next,
      done: true,
      command: {
        type: 'set_intake_slot',
        commandId: 'cmd-turn-1',
        baseRev: 0,
        scope: { kind: 'project' },
        slot: 'purpose',
        value: 'Sell widgets',
      },
    } as unknown as IntakeTurnResult)
    const store = fakeStore()
    const outcome = await runIntakeTurn({ ...BASE_ARGS(), store })
    expect(outcome.kind).toBe('advanced')
    if (outcome.kind !== 'advanced') return
    expect(outcome.done).toBe(true)
    expect(outcome.commandError).toBeNull()
    expect(store.getState().intake.get('purpose')?.value).toBe('Sell widgets')
  })

  it('reports a stale base rev as commandError without throwing', async () => {
    stepMock.mockResolvedValue({
      session: session(),
      done: false,
      command: {
        type: 'set_intake_slot',
        commandId: 'cmd-stale-1',
        baseRev: 999,
        scope: { kind: 'project' },
        slot: 'purpose',
        value: 'Sell widgets',
      },
    } as unknown as IntakeTurnResult)
    const store = fakeStore()
    const outcome = await runIntakeTurn({ ...BASE_ARGS(), store })
    expect(outcome.kind).toBe('advanced')
    if (outcome.kind !== 'advanced') return
    expect(outcome.commandError).toBeTruthy()
    expect(store.getState().intake.get('purpose')).toBeUndefined()
  })

  it('re-scopes page-scope turns so answers land in pageIntake, and does not swallow done', async () => {
    const pageId = 'page-home-1' as never
    stepMock.mockResolvedValue({
      session: session(),
      done: true,
      command: {
        type: 'set_intake_slot',
        commandId: 'cmd-page-1',
        baseRev: 1,
        scope: { kind: 'project' },
        slot: 'purpose',
        value: 'Per-page purpose',
      },
    } as unknown as IntakeTurnResult)
    const store = fakeStore()
    // Page-scoped intake requires the page to exist in the project.
    const added = store.dispatch({
      type: 'add_page',
      commandId: 'cmd-add-home',
      baseRev: store.getState().rev,
      pageId: 'page-home-1' as never,
      name: 'Home',
    })
    if (!added.ok) throw new Error(added.error.message)
    const outcome = await runIntakeTurn({ ...BASE_ARGS(), store, scope: { kind: 'page', pageId } })
    expect(outcome.kind).toBe('advanced')
    if (outcome.kind !== 'advanced') return
    expect(outcome.done).toBe(true)
    const pageIntake = store.getState().pageIntake.get(pageId as never)
    expect(pageIntake?.slots.get('purpose')?.value).toBe('Per-page purpose')
    // The project-level slot was NOT set.
    expect(store.getState().intake.get('purpose')).toBeUndefined()
  })

  it('still reports done when the command is rejected (SpecFlow contract)', async () => {
    stepMock.mockResolvedValue({
      session: session(),
      done: true,
      command: {
        type: 'set_intake_slot',
        commandId: 'cmd-rejected-1',
        baseRev: 999,
        scope: { kind: 'project' },
        slot: 'purpose',
        value: 'x',
      },
    } as unknown as IntakeTurnResult)
    const outcome = await runIntakeTurn({ ...BASE_ARGS(), store: fakeStore() })
    if (outcome.kind !== 'advanced') throw new Error('expected advanced')
    expect(outcome.done).toBe(true)
    expect(outcome.commandError).toBeTruthy()
  })
})
