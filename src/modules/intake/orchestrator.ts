import type { PageId } from '../../core/ids'
// Intake turn-loop orchestrator (Part 3.3). Pure application logic — no React,
// DOM, network, or AI-provider imports beyond the provider interface. Runs in
// Node tests.
//
// The orchestrator owns the schema, validation, and stopping rule. The model
// owns only the wording and order. Each turn: extract facts into slots, pick
// the single most valuable gap, commit one apply_intake_update command through
// the command bus.

import type { AIProvider, PlanIntakeTurnInput } from './provider'
import type { IntakeTurnOutput } from './schemas'
import { intakeTurnOutputSchema } from './schemas'
import {
  coverage,
  discoveryDefs,
  pageSlotDefs,
  type SlotDef,
  emptySlotValue,
  type SlotValue,
  type TurnRecord,
  validateSlotValue,
} from '../../core/intake-schema'
import {
  applyIntakeUpdateCommandSchema,
  type ApplyIntakeUpdateCommand,
} from '../../core/commands'
import { buildContext, capForContext } from './context'
import { buildSystemPrompt, buildSchemaBlock } from './prompts'

// ── Hard bounds (Part 3.5) ──────────────────────────────────────────────────

export const MAX_TURNS = 12
export const MAX_ASKS_PER_SLOT = 2
export const MAX_OPTIONS_PER_QUESTION = 5
export const MAX_UPDATES_PER_TURN = 8

// ── Session state ───────────────────────────────────────────────────────────

export interface IntakeSession {
  turnIdCounter: number
  slots: Map<string, SlotValue>
  summary: string
  lastQuestion: string
  turnRecords: TurnRecord[]
  complete: boolean
}

export function createIntakeSession(): IntakeSession {
  return {
    turnIdCounter: 0,
    slots: new Map(),
    summary: '',
    lastQuestion: '',
    turnRecords: [],
    complete: false,
  }
}

// ── Turn result ─────────────────────────────────────────────────────────────

export type TurnQuestion = {
  kind: 'ask' | 'confirm'
  slots: string[]
  question: string
  options: string[]
  why: string
}

export interface IntakeTurnResult {
  session: IntakeSession
  command?: ApplyIntakeUpdateCommand
  question?: TurnQuestion
  done: boolean
  failureCode?:string
  error?: string
}

// ── Normalization helpers ───────────────────────────────────────────────────

function normalize(s: string): string {
  return s.toLowerCase().replace(/\s+/g, ' ').trim()
}

function isSubstring(haystack: string, needle: string): boolean {
  return normalize(haystack).includes(normalize(needle))
}

// ── Model input builder (Part 4 context) ────────────────────────────────────

function buildModelInput(session: IntakeSession, userTurn: string, defs: Record<string, SlotDef>): PlanIntakeTurnInput {
  const schemaBlock = buildSchemaBlock(defs)
  const systemPrompt = buildSystemPrompt(schemaBlock)

  const _context = buildContext({
    systemPrompt,
    schemaBlock,
    slots: session.slots,
    summary: session.summary,
    window: session.turnRecords,
    lastQuestion: session.lastQuestion,
    userTurn,
  })

  return {
    schema: schemaBlock,
    state: Object.fromEntries(
      [...session.slots.entries()].map(([k, v]) => [k, { ...v }])
    ),
    summary: session.summary,
    lastQuestion: session.lastQuestion,
    userTurn: capForContext(userTurn),
  }
}

// ── Application-side validation (Part 3.5) ──────────────────────────────────

function questionDef(defs: Record<string, SlotDef>, key: string): SlotDef | undefined {
  return Object.prototype.hasOwnProperty.call(defs, key) ? defs[key] : undefined
}

function fallbackQuestion(
  slots: Map<string, SlotValue>,
  defs: Record<string, SlotDef>,
  gaps = coverage(slots, defs)
): (TurnQuestion & { kind: 'ask' }) | undefined {
  for (const key of [...gaps.missing, ...gaps.inferred]) {
    const def = questionDef(defs, key)
    if (!def || (slots.get(key)?.asked ?? 0) >= MAX_ASKS_PER_SLOT) continue
    return {
      kind: 'ask',
      slots: [key],
      question: def.fallbackQuestion,
      options: (def.options ?? []).slice(0, MAX_OPTIONS_PER_QUESTION).map(option => option.label),
      why: `This helps shape the ${def.label.toLowerCase()} of your site.`,
    }
  }
  return undefined
}

function failedTurn(session: IntakeSession, defs: Record<string, SlotDef>, error: string): IntakeTurnResult {
  const question = fallbackQuestion(session.slots, defs)
  if (!question) return { session, done: false, error }
  return {
    session: { ...session, summary: buildSummary(session), lastQuestion: question.question },
    question,
    done: false,
    error,
  }
}

function validateTurn(
  output: unknown,
  userTurn: string,
  session: IntakeSession,
  defs: Record<string, SlotDef>
): { ok: true; data: { updates: IntakeTurnOutput['updates']; next: IntakeTurnOutput['next']; labels: string[] } } | { ok: false; error: string } {
  // 1. Strict envelope parse.
  const envelope = intakeTurnOutputSchema.safeParse(output)
  if (!envelope.success) {
    return {
      ok: false,
      error: `Invalid envelope: ${envelope.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`,
    }
  }
  const data = envelope.data

  // 2. Every slot in allowlist, value parses against SlotDef.
  const updates: IntakeTurnOutput['updates'] = []
  const seenSlots = new Set<string>()
  for (const u of data.updates) {
    const def = questionDef(defs, u.slot)
    if (!def) {
      return { ok: false, error: `Unknown intake slot '${u.slot}'` }
    }
    if (seenSlots.has(u.slot)) {
      return { ok: false, error: `Duplicate slot '${u.slot}' in updates` }
    }
    seenSlots.add(u.slot)

    const checked = validateSlotValue(def, u.value)
    if (!checked.ok) {
      return { ok: false, error: `Invalid value for '${u.slot}': ${checked.message}` }
    }

    // 3. Evidence must be a substring of the user's message (normalized).
    if (!u.evidence || !isSubstring(userTurn, u.evidence)) {
      return { ok: false, error: `Evidence for '${u.slot}' is not a substring of the user's message` }
    }

    updates.push(u)
  }

  // 4. Validate each topic against the active scope before using its label.
  const labels: string[] = []
  const topics = data.next.kind === 'done' ? [] : data.next.slots
  const seenTopics = new Set<string>()
  for (const s of topics) {
    const def = questionDef(defs, s)
    if (!def) return { ok: false, error: 'Unknown question topic' }
    if (seenTopics.has(s)) return { ok: false, error: 'Duplicate question topic' }
    seenTopics.add(s)
    labels.push(def.label)
    if (data.next.kind !== 'ask') continue
    const slot = session.slots.get(s)
    if (slot && slot.basis === 'stated') {
      return { ok: false, error: `Cannot ask about already-stated slot '${s}'` }
    }
    if (slot && slot.asked >= MAX_ASKS_PER_SLOT) {
      return { ok: false, error: `Slot '${s}' already asked ${MAX_ASKS_PER_SLOT} times` }
    }
  }

  // 5. done accepted only if coverage says every required slot is stated.
  if (data.next.kind === 'done') {
    const proposed = new Map(session.slots)
    for (const update of updates) {
      proposed.set(update.slot, { ...(proposed.get(update.slot) ?? emptySlotValue()), ...update })
    }
    const cov = coverage(proposed, defs)
    if (!cov.complete) {
      const next = fallbackQuestion(proposed, defs, cov)
      if (!next) return { ok: false, error: 'Required answers are still missing. Review your answers to continue.' }
      return { ok: true, data: { updates, next, labels } }
    }
  }

  return { ok: true, data: { updates, next: data.next, labels } }
}

// ── Command building ────────────────────────────────────────────────────────

function buildCommand(
  session: IntakeSession,
  updates: IntakeTurnOutput['updates'],
  askedSlots: string[],
  userText: string
): ApplyIntakeUpdateCommand {
  const turnId = `turn-${++session.turnIdCounter}`
  return applyIntakeUpdateCommandSchema.parse({
    type: 'apply_intake_update',
    commandId: `cmd-intake-${turnId}` as never,
    baseRev: 0, // filled in by caller against store.getState().rev
    turnId,
    updates,
    askedSlots,
    userText: capForContext(userText),
  })
}

// ── Summary builder ─────────────────────────────────────────────────────────

function buildSummary(session: IntakeSession): string {
  const parts: string[] = []
  for (const [key, slot] of session.slots) {
    if (slot.value !== undefined) {
      parts.push(`${key}=${JSON.stringify(slot.value)} (${slot.basis})`)
    }
  }
  return parts.join('; ')
}

// ── Main step ───────────────────────────────────────────────────────────────

export async function step(
  session: IntakeSession,
  userTurn: string,
  provider: AIProvider,
  baseRev: number,
  signal?: AbortSignal,
  pageId?: PageId
): Promise<IntakeTurnResult> {
  const defs = pageId ? pageSlotDefs : discoveryDefs
  // Bound: max turns.
  if (session.turnIdCounter >= MAX_TURNS) {
    return { session, done: true, error: 'Maximum turns reached' }
  }

  const input = buildModelInput(session, userTurn, defs)

  // One provider call with deadline + AbortController (Part 3.3).
  let output: IntakeTurnOutput | undefined = undefined
  try {
    signal?.throwIfAborted()
    output = await provider.planIntakeTurn(input, signal)
    signal?.throwIfAborted()
  } catch (err) {
    const code=typeof err==='object' && err!==null && 'code' in err ? err.code : undefined
    const safe=typeof code==='string' && ['TIMEOUT','AUTH','CONFIG','CANCELLED','NETWORK','INVALID_RESPONSE','RATE_LIMITED','CONTEXT_LIMIT'].includes(code)?code:'NETWORK'
    return {...failedTurn(session,defs,'Provider unavailable. Check the connection and retry.'),failureCode:safe}
  }
  if (!output) return failedTurn(session,defs,'Invalid model response.')

  // Validate (3.5).
  const validation = validateTurn(output, userTurn, session, defs)
  if (validation.ok) {
    const { updates, next, labels } = validation.data

    // Determine askedSlots: slots the model asked about (from next.slots if ask).
    const askedSlots: string[] = next.kind === 'ask' ? [...next.slots] : []

    // Build command with baseRev filled in by caller.
    const command = buildCommand(session, updates, askedSlots, userTurn)
    command.baseRev = baseRev
    if (pageId) {
      command.turnId = 'page-turn-' + baseRev + '-' + command.turnId
      command.commandId = ('cmd-' + command.turnId) as typeof command.commandId
    }

    // Apply updates to session slots (optimistic; command re-validates on bus).
    const nextSlotsMap = new Map(session.slots)
    for (const u of updates) {
      const existing = nextSlotsMap.get(u.slot) ?? emptySlotValue()
      const nextSlot: SlotValue = {
        value: u.value,
        basis: u.basis,
        confidence: u.confidence,
        evidence: u.evidence,
        turnId: command.turnId,
        asked: existing.asked,
        superseded: [...existing.superseded],
      }
      // Never silently overwrite a stated value: keep up to three superseded.
      if (existing.basis === 'stated' && u.basis === 'stated' && existing.value !== undefined) {
        const sup = [...existing.superseded, existing]
        nextSlot.superseded = sup.slice(-3)
      }
      nextSlotsMap.set(u.slot, nextSlot)
    }
    // Increment asked counts for slots just asked.
    for (const s of askedSlots) {
      const slot = nextSlotsMap.get(s)
      if (slot) {
        nextSlotsMap.set(s, { ...slot, asked: Math.min(slot.asked + 1, MAX_ASKS_PER_SLOT) })
      } else {
        nextSlotsMap.set(s, { ...emptySlotValue(), asked: 1 })
      }
    }

    const turnRecord: TurnRecord = {
      turnId: command.turnId,
      askedSlots: [...askedSlots],
      userText: capForContext(userTurn),
      acceptedUpdates: updates.map((u) => ({
        slot: u.slot,
        value: u.value,
        basis: u.basis,
        confidence: u.confidence,
        evidence: u.evidence,
      })),
      scope: pageId ?? 'project'
    }
    const nextTurnRecords = [...session.turnRecords, turnRecord].slice(-50)

    const cov = coverage(nextSlotsMap, defs)
    const nextSession: IntakeSession = {
      turnIdCounter: session.turnIdCounter,
      slots: nextSlotsMap,
      summary: buildSummary({ ...session, slots: nextSlotsMap }),
      lastQuestion:
        next.kind === 'done'
          ? ''
          : next.kind === 'confirm'
            ? `Confirm: ${labels.join(', ')}`
            : next.question,
      turnRecords: nextTurnRecords,
      complete: cov.complete,
    }

    const result: IntakeTurnResult = { session: nextSession, command, done: false }
    if (next.kind === 'done') {
      result.done = true
    } else if (next.kind === 'confirm') {
      result.question = {
        kind: 'confirm',
        slots: next.slots,
        question: `Please confirm: ${labels.join(', ')}`,
        options: [],
        why: 'These values were inferred — check them before we finish.',
      }
    } else {
      result.question = {
        kind: 'ask',
        slots: next.slots,
        question: next.question,
        options: next.options ?? [],
        why: next.why,
      }
    }

    return result
  }

  return {...failedTurn(session, defs, 'Invalid model response. Review the answer and retry.'),failureCode:'INVALID_RESPONSE'}
}
