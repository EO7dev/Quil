import {current} from 'immer'
import {typography} from './typography'
import {resolveElement} from './decisions'
import { catalogue, fontFact } from './project-font'
import type { Draft } from 'immer'
import type {
  ApplyIntakeUpdateCommand,
  ConfirmIntakeCommand,
  EditIntakeFactCommand,
  SetBriefCommand,
  SetIntakeAnswerCommand,
  SetIntakeSlotCommand
} from './commands'
import type { ElementId, FactId, PageId } from './ids'
import { bounds, type FactTopic, type IntakeFact, type IntakeScope, type ProjectState, factTopics } from './state'
import {
  canContinue,
  emptySlotValue,
  slotDefsFor,
  type AskedQuestion,
  validateSlotValue,
  type SlotValue
} from './intake-schema'
import { fail, pushBounded } from './apply-helpers'

export function applySetBriefIn(draft: Draft<ProjectState>, cmd: SetBriefCommand): ElementId[] {
  if (cmd.brief.length > bounds.maxBriefLength) {
    fail('BOUNDS_EXCEEDED', 'brief-length', 'brief', `Brief exceeds ${bounds.maxBriefLength} characters`)
  }
  if(draft.brief!==cmd.brief && draft.pageIntake.size){
    for(const [id,page] of draft.pageIntake){
      for(const slot of page.slots.values())slot.stale=true
      draft.intakeStatus.pages.set(id,'open')
    }
    draft.intakeRev++
  }
  draft.brief = cmd.brief
  return []
}

export function applySetIntakeAnswerIn(draft: Draft<ProjectState>, cmd: SetIntakeAnswerCommand): ElementId[] {
  if (draft.intakeAnswers.size >= bounds.maxIntakeAnswers && !draft.intakeAnswers.has(cmd.questionId)) {
    fail('BOUNDS_EXCEEDED', 'intake-answers', 'intakeAnswers', `Too many intake answers (max ${bounds.maxIntakeAnswers})`)
  }
  draft.intakeAnswers.set(cmd.questionId, cmd.answer)
  return []
}

function requireSlot(scope: IntakeScope, key: string) {
  const defs = slotDefsFor(scope)
  const def = Object.prototype.hasOwnProperty.call(defs, key) ? defs[key] : undefined
  if (!def) {
    fail('PROPERTY_UNKNOWN', 'slot-allowlist', key, `Unknown intake slot '${key}' for scope ${scope.kind}`)
  }
  return def
}

export function applyApplyIntakeUpdateIn(draft: Draft<ProjectState>, cmd: ApplyIntakeUpdateCommand): ElementId[] {
  // Idempotent on turnId: replaying the same turn leaves state unchanged.
  if (draft.seenTurnIds.includes(cmd.turnId)) {
    return []
  }

  const scope: IntakeScope = cmd.scope ?? { kind: 'project' }
  if (scope.kind === 'page' && !draft.pages.has(scope.pageId)) {
    fail('TARGET_MISSING', 'page-exists', scope.pageId, 'This page is no longer available.')
  }

  // Helper: resolve the slot store for the given scope, creating a page
  // intake entry lazily when needed.
  const slotStore = (): Map<string, SlotValue> => {
    if (scope.kind === 'page') {
      let pi = draft.pageIntake.get(scope.pageId)
      if (!pi) {
        pi = { slots: new Map(), facts: new Map() }
        draft.pageIntake.set(scope.pageId, pi)
      }
      return pi.slots
    }
    return draft.intake
  }

  // Helper: resolve the fact store for the given scope.
  const factStore = (): Map<FactId, IntakeFact> => {
    if (scope.kind === 'page') {
      let pi = draft.pageIntake.get(scope.pageId)
      if (!pi) {
        pi = { slots: new Map(), facts: new Map() }
        draft.pageIntake.set(scope.pageId, pi)
      }
      return pi.facts
    }
    return draft.facts
  }

  // Validate and apply slot updates.
  for (const update of cmd.updates) {
    const def = requireSlot(scope, update.slot)
    const parsed = validateSlotValue(def, update.value)
    if (!parsed.ok) {
      fail('PROPERTY_INVALID', 'slot-value', update.slot, parsed.message)
    }

    const slots = slotStore()
    const existing = slots.get(update.slot) ?? emptySlotValue()
    const next: SlotValue = {
      value: parsed.data,
      basis: update.basis,
      confidence: update.confidence,
      evidence: update.evidence,
      turnId: cmd.turnId,
      asked: existing.asked,
      superseded: [...existing.superseded]
    }

    // Never silently overwrite a stated value: keep up to three superseded.
    if (existing.basis === 'stated' && update.basis === 'stated' && existing.value !== undefined) {
      pushBounded(next.superseded, existing, 3)
    }

    slots.set(update.slot, next)
  }

  // Validate and apply facts (max 6 per turn, already bounded by schema).
  const factsToApply = cmd.facts ?? []
  for (const fact of factsToApply) {
    if (fact.id === fontFact) fail('PROPERTY_INVALID', 'manual-font', fact.id, 'Choose your project font in the blueprint.')
    if (!factTopics.includes(fact.topic as FactTopic)) {
      fail('PROPERTY_INVALID', 'fact-topic', fact.id, `Unknown fact topic '${fact.topic}'`)
    }
    if (fact.question.length < 1 || fact.question.length > 280) {
      fail('PROPERTY_INVALID', 'fact-question', fact.id, 'Fact question must be 1..280 chars')
    }
    if (fact.answer.length < 1 || fact.answer.length > bounds.maxFactAnswer) {
      fail('PROPERTY_INVALID', 'fact-answer', fact.id, `Fact answer must be 1..${bounds.maxFactAnswer} chars`)
    }
    if (fact.confidence < 0 || fact.confidence > 1 || !Number.isFinite(fact.confidence)) {
      fail('PROPERTY_INVALID', 'fact-confidence', fact.id, 'Fact confidence must be 0..1')
    }
    if (fact.evidence !== 'user' && cmd.userText && !cmd.userText.includes(fact.evidence)) {
      fail('PROPERTY_INVALID', 'fact-evidence', fact.id, 'Fact evidence must be an exact substring of the user turn')
    }
    if (fact.superseded.length > 3) {
      fail('BOUNDS_EXCEEDED', 'fact-superseded', fact.id, 'Fact superseded history exceeds 3')
    }

    const facts = factStore()
    const existing = facts.get(fact.id)
    const next: IntakeFact = {
      id: fact.id,
      topic: fact.topic as FactTopic,
      question: fact.question,
      answer: fact.answer,
      basis: fact.basis,
      confidence: fact.confidence,
      evidence: fact.evidence,
      turnId: fact.turnId,
      superseded: [...(existing?.superseded ?? [])]
    }

    // Never silently overwrite a stated value: keep up to three superseded.
    if (existing && existing.basis === 'stated' && fact.basis === 'stated') {
      pushBounded(next.superseded, { answer: existing.answer, basis: existing.basis, turnId: existing.turnId }, 3)
    }

    facts.set(fact.id, next)
  }

  // Reject if total facts would exceed maxFacts.
  if (factStore().size > bounds.maxFacts) {
    fail('BOUNDS_EXCEEDED', 'fact-count', 'facts', `Too many facts (max ${bounds.maxFacts})`)
  }

  // Increment asked counts for slots the orchestrator just asked about.
  const slots = slotStore()
  for (const slotKey of cmd.askedSlots) {
    requireSlot(scope, slotKey)
    const slot = slots.get(slotKey)
    if (slot) {
      slot.asked = Math.min(slot.asked + 1, 2)
    } else {
      slots.set(slotKey, { ...emptySlotValue(), asked: 1 })
    }
  }

  pushBounded(draft.seenTurnIds, cmd.turnId, bounds.maxSeenTurnIds)

  draft.intakeRev = draft.intakeRev + 1

  // Record the turn for memory/history (Part 4.4). Keep at most 50.
  // A turn is recorded even when updates and facts are empty, so user text
  // is never lost.
  const turnScope: 'project' | PageId = scope.kind === 'project' ? 'project' : scope.pageId
  draft.turnRecords = pushBoundedArray(draft.turnRecords, {
    turnId: cmd.turnId,
    askedSlots: [...cmd.askedSlots],
    userText: cmd.userText,
    scope: turnScope,
    asked: cmd.asked as AskedQuestion | undefined,
    acceptedUpdates: cmd.updates.map((u) => ({
      slot: u.slot,
      value: u.value,
      basis: u.basis,
      confidence: u.confidence,
      evidence: u.evidence
    }))
  }, bounds.maxTurnRecords)

  return []
}

export function applySetIntakeSlotIn(draft: Draft<ProjectState>, cmd: SetIntakeSlotCommand): ElementId[] {
  const scope: IntakeScope = cmd.scope
  if (scope.kind === 'page' && !draft.pages.has(scope.pageId)) {
    fail('TARGET_MISSING', 'page-exists', scope.pageId, 'This page is no longer available.')
  }
  const def = requireSlot(scope, cmd.slot)
  const parsed = validateSlotValue(def, cmd.value)
  if (!parsed.ok) {
    fail('PROPERTY_INVALID', 'slot-value', cmd.slot, parsed.message)
  }

  const slots = ((): Map<string, SlotValue> => {
    if (scope.kind === 'page') {
      let pi = draft.pageIntake.get(scope.pageId)
      if (!pi) {
        pi = { slots: new Map(), facts: new Map() }
        draft.pageIntake.set(scope.pageId, pi)
      }
      return pi.slots
    }
    return draft.intake
  })()

  const existing = slots.get(cmd.slot) ?? emptySlotValue()
  const next: SlotValue = {
    value: parsed.data,
    basis: 'stated',
    confidence: 1,
    evidence: 'user',
    turnId: null,
    asked: existing.asked,
    superseded: [...existing.superseded]
  }

  // Never silently overwrite a stated value: keep up to three superseded.
  if (existing.basis === 'stated' && existing.value !== undefined) {
    pushBounded(next.superseded, existing, 3)
  }

  slots.set(cmd.slot, next)
  draft.intakeRev = draft.intakeRev + 1
  return []
}

export function applyEditIntakeFactIn(draft: Draft<ProjectState>, cmd: EditIntakeFactCommand): ElementId[] {
  const scope: IntakeScope = cmd.scope

  if (scope.kind === 'page' && !draft.pages.has(scope.pageId)) {
    fail('TARGET_MISSING', 'page-exists', scope.pageId, 'This page is no longer available.')
  }
  if (cmd.factId === fontFact && (scope.kind !== 'project' ||
      (cmd.answer !== null && !catalogue.some(font => font.name === cmd.answer)))) {
    fail('PROPERTY_INVALID', 'manual-font', cmd.factId, 'Choose a font from the project catalogue.')
  }
  // null answer deletes the fact.
  if (cmd.answer === null) {
    const facts = ((): Map<FactId, IntakeFact> => {
      if (scope.kind === 'page') {
        const pi = draft.pageIntake.get(scope.pageId)
        return pi ? pi.facts : new Map()
      }
      return draft.facts
    })()
    if (!facts.has(cmd.factId)) {
      fail('TARGET_MISSING', 'fact-exists', cmd.factId, `Fact ${cmd.factId} not found`)
    }
    facts.delete(cmd.factId)
    draft.intakeRev = draft.intakeRev + 1
    return []
  }

  // Validate the new answer.
  if (cmd.answer.length < 1 || cmd.answer.length > bounds.maxFactAnswer) {
    fail('PROPERTY_INVALID', 'fact-answer', cmd.factId, `Fact answer must be 1..${bounds.maxFactAnswer} chars`)
  }

  const facts = ((): Map<FactId, IntakeFact> => {
    if (scope.kind === 'page') {
      let pi = draft.pageIntake.get(scope.pageId)
      if (!pi) {
        pi = { slots: new Map(), facts: new Map() }
        draft.pageIntake.set(scope.pageId, pi)
      }
      return pi.facts
    }
    return draft.facts
  })()

  const existing = facts.get(cmd.factId)
  const next: IntakeFact = {
    id: cmd.factId,
    topic: existing?.topic ?? (cmd.factId === fontFact ? 'brand' : 'product'),
    question: existing?.question ?? (cmd.factId === fontFact ? 'Project typeface' : 'Edited fact'),
    answer: cmd.answer,
    basis: 'stated',
    confidence: existing?.confidence ?? 1,
    evidence: 'user',
    turnId: null,
    superseded: [...(existing?.superseded ?? [])]
  }

  // Edited facts become stated; keep prior stated value as superseded.
  if (existing && existing.basis === 'stated') {
    pushBounded(next.superseded, { answer: existing.answer, basis: existing.basis, turnId: existing.turnId }, 3)
  }

  facts.set(cmd.factId, next)
  if (cmd.factId === fontFact) {
    const state=current(draft)
    const selected=catalogue.find(font=>font.name===cmd.answer)
    for(const node of state.nodes.values()){
      if(node.kind==='text'||node.kind==='heading') typography(state,node.id)
      if(node.kind==='button' && selected){
        const resolved=resolveElement(state,node.id)
        const weight=resolved.ok?resolved.result.props.fontWeight:undefined
        if(typeof weight==='number'&&!selected.weights.includes(weight))
          fail('PROPERTY_INVALID','font-weight',node.id,'Choose a family that supports existing button weights.')
      }
    }
  }
  draft.intakeRev = draft.intakeRev + 1
  return []
}

export function applyConfirmIntakeIn(draft: Draft<ProjectState>, cmd: ConfirmIntakeCommand): ElementId[] {
  const scope: IntakeScope = cmd.scope

  if (scope.kind === 'project') {
    // Idempotent: already confirmed.
    if (draft.intakeStatus.project === 'confirmed') {
      return []
    }
    if (!canContinue(draft, scope)) {
      fail(
        'INVALID_COMMAND',
        'precondition',
        'intake',
        'Cannot confirm project intake: purpose must be stated and pages must have at least one entry'
      )
    }
    draft.intakeStatus.project = 'confirmed'
  } else {
    const pageStatus = draft.intakeStatus.pages.get(scope.pageId)
    if (pageStatus === 'confirmed') {
      return []
    }
    if (!canContinue(draft, scope)) {
      fail(
        'INVALID_COMMAND',
        'precondition',
        'intake',
        'Cannot confirm page intake: purpose must be stated'
      )
    }
    draft.intakeStatus.pages.set(scope.pageId, 'confirmed')
  }

  draft.intakeRev = draft.intakeRev + 1
  return []
}

function pushBoundedArray<T>(arr: T[], item: T, max: number): T[] {
  const next = [...arr]
  next.push(item)
  if (next.length > max) {
    next.shift()
  }
  return next
}
