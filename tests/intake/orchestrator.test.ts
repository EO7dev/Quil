// Orchestrator tests — SCR-003 revised.
//
// The mock provider is erased from src/. These tests drive the real step()
// turn loop with a SCRIPTED fixture provider defined here in the test file
// only: deterministic outputs, no keyword extraction, no fallback semantics.
// The orchestrator's honest-failure contract (result.error + fallback question,
// which the engine usecase surfaces instead of faking the turn) is exercised
// through thrown provider errors.

import { describe, expect, it } from 'vitest'
import {
  createIntakeSession,
  MAX_ASKS_PER_SLOT,
  MAX_TURNS,
  step,
  type IntakeSession,
} from '../../src/modules/intake/orchestrator'
import { validateSlotValue, getSlotDef } from '../../src/core/intake-schema'
import type { AIProvider, PlanIntakeTurnInput } from '../../src/modules/intake/provider'
import type { IntakeTurnOutput } from '../../src/modules/intake/schemas'

// ── Scripted fixture providers (test-only; nothing in src/ imports these) ───

const noopMethods = {
  async generateFollowUpQuestions() {
    return []
  },
  async suggestPages() {
    return []
  },
  async generatePageSpec() {
    return { name: 'Fixture page', purpose: 'Fixture purpose', sections: [] }
  },
}

/** Plays a fixed script of provider outputs; an entry with `throws` makes the
 *  provider call fail (a real transport error), anything else is returned as
 *  the planIntakeTurn output verbatim. The script's last entry repeats. */
function scriptedProvider(script: Array<IntakeTurnOutput | { throws: string }>): AIProvider {
  let index = 0
  return {
    ...noopMethods,
    async planIntakeTurn(_input: PlanIntakeTurnInput): Promise<IntakeTurnOutput> {
      const entry = script[Math.min(index, script.length - 1)]!
      index++
      if ('throws' in entry) throw new Error(entry.throws)
      return entry
    },
  }
}

/** Always asks the first optional slot that has not hit the ask cap — drives
 *  MAX_TURNS successful (command-producing) turns without ever stating a
 *  required slot, so the hard turn bound is what stops the loop. */
function gapAskingProvider(): AIProvider {
  const OPTIONAL = [
    'businessName',
    'visualStyle',
    'brandAssets',
    'features',
    'contentReadiness',
    'constraints',
    'avoid',
    'startingPage',
  ]
  return {
    ...noopMethods,
    async planIntakeTurn(input: PlanIntakeTurnInput): Promise<IntakeTurnOutput> {
      const state = input.state as Record<string, { asked?: number } | undefined>
      const slot =
        OPTIONAL.find((key) => (state[key]?.asked ?? 0) < MAX_ASKS_PER_SLOT) ?? 'tone'
      return {
        updates: [],
        next: { kind: 'ask', slots: [slot], question: `Tell me about the ${slot}.`, why: 'to tailor the site' },
      }
    },
  }
}

// ── Turn loop ────────────────────────────────────────────────────────────────

describe('orchestrator: turn loop', () => {
  it('commits the scripted extraction into a command and asks the next gap', async () => {
    const session = createIntakeSession()
    const result = await step(
      session,
      'I want an ecommerce store for handmade ceramics. It sells pottery.',
      scriptedProvider([
        {
          updates: [
            { slot: 'siteType', value: 'ecommerce', basis: 'stated', confidence: 1, evidence: 'ecommerce' },
            { slot: 'purpose', value: 'Handmade ceramics store', basis: 'stated', confidence: 1, evidence: 'handmade ceramics' },
          ],
          next: { kind: 'ask', slots: ['audience'], question: 'Who is the shop for?', why: 'to shape the copy' },
        },
      ]),
      0
    )
    expect(result.error).toBeUndefined()
    expect(result.command).toBeDefined()
    const siteUpdate = result.command?.updates.find((u) => u.slot === 'siteType')
    expect(siteUpdate?.value).toBe('ecommerce')
    expect(siteUpdate?.basis).toBe('stated')
    const purposeUpdate = result.command?.updates.find((u) => u.slot === 'purpose')
    expect(purposeUpdate?.value).toBe('Handmade ceramics store')
    expect(result.done).toBe(false)
    expect(result.question?.kind).toBe('ask')
    expect(result.question?.slots).toEqual(['audience'])
    // The returned session carries the extraction forward.
    expect(result.session.slots.get('siteType')?.value).toBe('ecommerce')
  })

  it('reports provider failure honestly instead of faking a turn (SCR-003)', async () => {
    const session = createIntakeSession()
    const result = await step(
      session,
      'a barber booking site',
      scriptedProvider([{ throws: 'network down' }]),
      0
    )
    // The orchestrator retries once, then returns the fallback question WITH
    // the error attached — the engine usecase surfaces it with Retry instead
    // of silently continuing.
    expect(result.error).toContain('network down')
    expect(result.done).toBe(false)
    expect(result.question?.kind).toBe('ask')
    // The fallback targets the best remaining required gap, not a fake answer.
    expect(result.question?.slots).toEqual(['siteType'])
  })

  it('reaches completion when all required slots are stated', async () => {
    const session = createIntakeSession()
    for (const key of ['siteType', 'purpose', 'audience', 'primaryAction', 'pages', 'tone']) {
      session.slots.set(key, {
        value: 'x',
        basis: 'stated',
        confidence: 1,
        evidence: 'x',
        turnId: null,
        asked: 0,
        superseded: [],
      })
    }
    const result = await step(
      session,
      'that covers everything',
      scriptedProvider([{ updates: [], next: { kind: 'done' } }]),
      session.slots.size
    )
    expect(result.error).toBeUndefined()
    expect(result.done).toBe(true)
    expect(result.session.complete).toBe(true)
  })

  it('rejects a premature done: coverage, not the model, decides completion', async () => {
    const session = createIntakeSession()
    const result = await step(
      session,
      'just start',
      scriptedProvider([{ updates: [], next: { kind: 'done' } }]),
      0
    )
    // The stopping rule is the app's (3.5): a done without full coverage is
    // rewritten into a fallback ask for the best gap — no error, no fake done.
    expect(result.done).toBe(false)
    expect(result.error).toBeUndefined()
    expect(result.question?.kind).toBe('ask')
    expect(result.question?.slots).toEqual(['siteType'])
  })

  it('does not exceed max turns', async () => {
    const session = createIntakeSession()
    let current = session
    for (let i = 0; i < MAX_TURNS; i++) {
      const r = await step(current, 'turn ' + i, gapAskingProvider(), i)
      current = r.session
      expect(r.done).toBe(false)
    }
    const r = await step(current, 'one more turn', gapAskingProvider(), MAX_TURNS)
    expect(r.done).toBe(true)
    expect(r.error).toContain('Maximum turns')
  })

  it('caps asks per slot at MAX_ASKS_PER_SLOT', async () => {
    const session = createIntakeSession()
    session.slots.set('tone', {
      value: 'calm',
      basis: 'inferred',
      confidence: 0.5,
      evidence: 'calm',
      turnId: null,
      asked: MAX_ASKS_PER_SLOT,
      superseded: [],
    })
    const result = await step(
      session,
      'whatever',
      scriptedProvider([
        { updates: [], next: { kind: 'ask', slots: ['tone'], question: 'How should it feel?', why: 'tone' } },
      ]),
      0
    )
    // Asking about a slot past its cap fails validation: the orchestrator
    // falls back to the best remaining gap and attaches the validation error.
    if (result.question?.kind === 'ask') {
      expect(result.question.slots).not.toContain('tone')
    }
    expect(result.error).toBeTruthy()
  })
})

describe('orchestrator: slot validation', () => {
  it('rejects enum value outside list', () => {
    const def = getSlotDef('siteType')!
    expect(validateSlotValue(def, 'not-a-real-type').ok).toBe(false)
    expect(validateSlotValue(def, 'ecommerce').ok).toBe(true)
  })

  it('rejects oversize lists', () => {
    const def = getSlotDef('audience')!
    const tooMany = Array.from({ length: 6 }, (_, i) => `person${i}`)
    expect(validateSlotValue(def, tooMany).ok).toBe(false)
  })
})
