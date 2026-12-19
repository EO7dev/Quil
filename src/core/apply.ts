import {applyCopyDesignIn, applySetTypographyIn, applyRegisterImageIn} from './apply-design'
import {
  applyPatches,
  enableMapSet,
  enablePatches,
  produce,
  produceWithPatches,
  type Draft,
  type Patch
} from 'immer'
import type {
  ApplyCandidateCommand,
  BatchCommand,
  CommandError,
  LeafCommand,
  RecordCandidateCommand,
  SupersedeDecisionCommand,
  UndoCommand
} from './commands'
import { designCommandSchema } from './commands'
import { propsSchemas } from './elements'
import type { CommandId, ElementId } from './ids'
import { bounds, type DecisionScope, type ProjectState } from './state'
import { deepEqual } from './decisions'
import { buildGenerationContext, generationTarget, getTargetDef, validateCandidate, type TargetType } from './generation'
import { validateProject } from './validate'
import { DomainError, fail, pushBounded } from './apply-helpers'
import {
  applySetPropertyIn,
  applyAddElementIn,
  applyAddSectionIn,
  applyRemoveElementIn,
  applyMoveElementIn,
  applyAddPageIn,
  applyRemovePageIn,
  applyRenamePageIn,
  applySetStartingPageIn
} from './apply-document'
import {
  applySetBriefIn,
  applySetIntakeAnswerIn,
  applyApplyIntakeUpdateIn,
  applySetIntakeSlotIn,
  applyEditIntakeFactIn,
  applyConfirmIntakeIn
} from './apply-intake'
import {
  applyEditPageSpecIn,
  applyApprovePageSpecIn,
  applyInstantiateSpecSkeletonIn,
  applySetPageSpecIn
} from './apply-spec'

enableMapSet()
enablePatches()

let invariantCheckingEnabled = true
export function setInvariantChecking(enabled: boolean): void {
  invariantCheckingEnabled = enabled
}
export function isInvariantCheckingEnabled(): boolean {
  return invariantCheckingEnabled
}

export type ApplyResult =
  | {
      ok: true
      state: ProjectState
      patches: Patch[]
      inversePatches: Patch[]
      changedIds: ElementId[]
    }
  | {
      ok: false
      error: CommandError
    }

function idsFromPatches(patches: Patch[]): ElementId[] {
  const ids = new Set<ElementId>()
  for (const p of patches) {
    if (p.path[0] === 'nodes' && typeof p.path[1] === 'string') {
      ids.add(p.path[1] as ElementId)
    }
  }
  return [...ids]
}

/**
 * Record a variant proposal in the candidate trail.
 *
 * The trail is what makes "what did the model propose, and what did the user do
 * with it" durable across reloads. It never touches base props and never
 * creates a decision: `apply_candidate` remains the only approval path.
 *
 * Idempotent by CandidateId: replaying the same record updates its outcome
 * (proposed → approved/rejected/stale) instead of appending a duplicate, so a
 * retried or replayed record command is a no-op on the document.
 */
function applyRecordCandidateIn(draft: Draft<ProjectState>, cmd: RecordCandidateCommand): ElementId[] {
  const existing = draft.candidateTrail.find((r) => r.id === cmd.candidateId)
  if (existing) {
    if (existing.targetId !== cmd.targetId || existing.componentDefId !== cmd.componentDefId ||
        !deepEqual(existing.props, cmd.props) ||
        (existing.outcome !== 'proposed' && existing.outcome !== cmd.outcome)) {
      fail('CANDIDATE_INVALID', 'candidate-outcome', cmd.candidateId, 'This proposal changed or was already decided.')
    }
    existing.outcome = cmd.outcome
    if (cmd.outcome === 'rejected' || cmd.outcome === 'stale') {
      const pageId = draft.nodes.get(cmd.targetId)?.pageId
      const spec = pageId && draft.pageSpecs.get(pageId)
      const frame = spec?.sections.find(s => 'sec-' + pageId + '-' + s.key === cmd.targetId ||
        s.elements.some(el => el.elementId === cmd.targetId))
      if (spec && frame?.status === 'needs-approval') {
        const ids = new Set<string | undefined>(frame.elements.map(el => el.elementId))
        ids.add('sec-' + pageId + '-' + frame.key)
        const related = draft.candidateTrail.filter(c => ids.has(c.targetId))
        if (!related.some(c => c.outcome === 'proposed')) {
          frame.status = related.some(c => c.outcome === 'approved') ? 'approved' : 'pending'
          spec.version++
        }
      }
    }
    if (cmd.outcome === 'approved') existing.deviatesFrom = cmd.deviatesFrom
    return []
  }

  draft.candidateTrail.push({
    id: cmd.candidateId,
    targetId: cmd.targetId,
    componentDefId: cmd.componentDefId,
    props: cmd.props,
    explanation: cmd.explanation,
    uses: cmd.uses,
    deviatesFrom: cmd.deviatesFrom,
    targetRev: cmd.targetRev,
    baseRev: cmd.baseRev,
    outcome: cmd.outcome,
    createdAt: Date.now(),
  })
  if (draft.candidateTrail.length > bounds.maxCandidateTrail) {
    draft.candidateTrail.splice(0, draft.candidateTrail.length - bounds.maxCandidateTrail)
  }
  return []
}

/**
 * Supersede a decision: the rule stops applying, and the elements it governed
 * fall back to the next scope down (the resolver decides, deterministically).
 *
 * This is the "remove this rule" action. It never deletes history — the record
 * stays with status 'superseded', so the ledger can still explain what happened.
 * Idempotent: superseding an already-superseded decision is a no-op.
 */
function applySupersedeDecisionIn(draft: Draft<ProjectState>, cmd: SupersedeDecisionCommand): ElementId[] {
  const decision = draft.decisions.get(cmd.decisionId)
  if (!decision) {
    fail('TARGET_MISSING', 'decision-exists', cmd.decisionId, `Decision ${cmd.decisionId} not found`)
  }
  if (decision.status === 'superseded') {
    return []
  }
  decision.status = 'superseded'
  return []
}

function applyApplyCandidateIn(draft: Draft<ProjectState>, cmd: ApplyCandidateCommand): ElementId[] {
  const node = draft.nodes.get(cmd.targetId)
  if (!node) {
    fail('TARGET_MISSING', 'element-exists', cmd.targetId, `Candidate target ${cmd.targetId} not found`)
  }

  // Re-validate against the ComponentDef at apply time: the command is untrusted.
  const def = getTargetDef(cmd.componentDefId)
  if (!def) {
    fail('CANDIDATE_INVALID', 'candidate-def', cmd.candidateId, `Unknown component definition '${cmd.componentDefId}'`)
  }
  if (generationTarget(draft as unknown as ProjectState, node.id) !== cmd.componentDefId ||
      new Set(cmd.patches.map(p => p.property)).size !== cmd.patches.length) {
    fail('CANDIDATE_INVALID', 'candidate-def', cmd.candidateId, 'Mismatched target or duplicate property')
  }
  if (def.kind !== node.kind) {
    fail(
      'CANDIDATE_INVALID',
      'candidate-def',
      cmd.candidateId,
      `Definition '${def.id}' targets ${def.kind}, but ${cmd.targetId} is ${node.kind}`
    )
  }

  const contextResult = buildGenerationContext(draft as unknown as ProjectState, cmd.targetId, cmd.componentDefId as TargetType)
  if (!contextResult.ok) {
    fail('CANDIDATE_INVALID', 'candidate-context', cmd.candidateId, contextResult.error.message)
  }

  const proposal = draft.candidateTrail.find(entry => entry.id === cmd.candidateId)
  // A standalone color command lacks a recorded preview. Require its full
  // contrast pair. Reviewed partial patches are checked against resolved colors.
  if (!proposal && def.kind === 'button' &&
      cmd.patches.some(p => p.property === 'bgColor') !== cmd.patches.some(p => p.property === 'textColor')) {
    fail('CANDIDATE_INVALID', 'candidate-colors', cmd.targetId, 'Unrecorded color patches require both button colors.')
  }
  const validation = validateCandidate(contextResult.context, {
    candidateId: cmd.candidateId,
    componentDefId: cmd.componentDefId,
    targetId: cmd.targetId,
    props: Object.fromEntries(cmd.patches.map((p) => [p.property, p.value]))
  })
  if (!validation.ok) {
    fail('CANDIDATE_INVALID', 'candidate-validation', cmd.candidateId, validation.errors.join('; '))
  }

  // An approval is a decision: record it at the command's scope (default
  // instance). Section targets stay instance-only.
  const scope: DecisionScope = cmd.scope ?? { kind: 'instance', elementId: cmd.targetId }
  const target = node
  if (proposal && ((proposal.reviewRev ?? proposal.baseRev + 1) !== draft.rev || proposal.targetId !== target.id || proposal.componentDefId !== cmd.componentDefId ||
      !deepEqual(proposal.props, Object.fromEntries(cmd.patches.map(p => [p.property, p.value]))) ||
      proposal.outcome !== 'proposed' ||
      (proposal.targetRev !== undefined && proposal.targetRev !== target.rev))) {
    fail('CANDIDATE_INVALID', 'candidate-target', cmd.targetId, 'Proposal changed. Regenerate before approval.')
  }
  if (scope.kind === 'instance' ? scope.elementId !== target.id :
      target.kind === 'section' || scope.targetType !== target.kind || (scope.kind === 'page' && scope.pageId !== target.pageId)) {
    fail('CANDIDATE_INVALID', 'candidate-scope', cmd.targetId, 'Scope does not include the target.')
  }
  for (const patch of cmd.patches) {
    if (patch.property === 'items') {
      const items = propsSchemas.navigation.shape.items.safeParse(patch.value)
      if (!items.success || items.data.some(item => !draft.pages.has(item.pageId))) {
        fail('CANDIDATE_INVALID', 'candidate-link', cmd.targetId, 'Unknown navigation page')
      }
    }
    applySetPropertyIn(draft, {
      type: 'set_property',
      commandId: cmd.commandId,
      baseRev: cmd.baseRev,
      targetId: cmd.targetId,
      property: patch.property,
      value: patch.value,
      scope
    })
  }

  pushBounded(draft.seenCandidateIds, cmd.candidateId, bounds.maxSeenIds)
  return [cmd.targetId]
}

function applyLeaf(draft: Draft<ProjectState>, cmd: LeafCommand): ElementId[] {
  switch (cmd.type) {
    case 'copy_design': return applyCopyDesignIn(draft,cmd)
    case 'set_typography': return applySetTypographyIn(draft,cmd)
    case 'register_image': return applyRegisterImageIn(draft,cmd)
    case 'set_property':
      return applySetPropertyIn(draft, cmd)
    case 'add_element':
      return applyAddElementIn(draft, cmd)
    case 'add_section':
      return applyAddSectionIn(draft, cmd)
    case 'remove_element':
      return applyRemoveElementIn(draft, cmd)
    case 'move_element':
      return applyMoveElementIn(draft, cmd)
    case 'apply_candidate':
      return applyApplyCandidateIn(draft, cmd)
    case 'set_brief':
      return applySetBriefIn(draft, cmd)
    case 'set_intake_answer':
      return applySetIntakeAnswerIn(draft, cmd)
    case 'apply_intake_update':
      return applyApplyIntakeUpdateIn(draft, cmd)
    case 'set_intake_slot':
      return applySetIntakeSlotIn(draft, cmd)
    case 'edit_intake_fact':
      return applyEditIntakeFactIn(draft, cmd)
    case 'confirm_intake':
      return applyConfirmIntakeIn(draft, cmd)
    case 'add_page':
      return applyAddPageIn(draft, cmd)
    case 'remove_page':
      return applyRemovePageIn(draft, cmd)
    case 'rename_page':
      return applyRenamePageIn(draft, cmd)
    case 'set_starting_page':
      return applySetStartingPageIn(draft, cmd)
    case 'set_page_spec':
      return applySetPageSpecIn(draft, cmd)
    case 'edit_page_spec':
      return applyEditPageSpecIn(draft, cmd)
    case 'approve_page_spec':
      return applyApprovePageSpecIn(draft, cmd)
    case 'instantiate_spec_skeleton':
      return applyInstantiateSpecSkeletonIn(draft, cmd)
    case 'record_candidate':
      return applyRecordCandidateIn(draft, cmd)
    case 'supersede_decision':
      return applySupersedeDecisionIn(draft, cmd)
    case 'undo':
    case 'redo':
      return []
    default:
      return fail(
        'INVALID_COMMAND',
        'unhandled-command',
        (cmd as { type: string }).type,
        `No reducer registered for command type '${(cmd as { type: string }).type}'`
      )
  }
}

export function applyCommand(state: ProjectState, command: unknown): ApplyResult {
  const parsed = designCommandSchema.safeParse(command)
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message ?? 'Invalid command schema'
    return {
      ok: false,
      error: { code: 'INVALID_COMMAND', rule: 'schema', target: 'command', message: firstIssue }
    }
  }

  const cmd = parsed.data

  // Idempotency: replaying a seen commandId returns state unchanged with empty patches
  if (state.seenCommandIds.includes(cmd.commandId)) {
    return { ok: true, state, patches: [], inversePatches: [], changedIds: [] }
  }

  if (cmd.type === 'undo') {
    return applyUndo(state, cmd)
  }

  if (cmd.type === 'redo') {
    return applyRedo(state, cmd)
  }

  if (cmd.type === 'batch') {
    return applyBatch(state, cmd)
  }

  // Apply candidate idempotency by candidateId (checked before baseRev so replays are idempotent)
  if (cmd.type === 'apply_candidate' && state.seenCandidateIds.includes(cmd.candidateId)) {
    return { ok: true, state, patches: [], inversePatches: [], changedIds: [] }
  }

  // Base rev check
  if ('baseRev' in cmd && cmd.baseRev !== state.rev) {
    return {
      ok: false,
      error: {
        code: 'STALE_BASE',
        rule: 'concurrency',
        target: 'state.rev',
        message: `Command baseRev ${cmd.baseRev} does not match current state rev ${state.rev}`
      }
    }
  }

  try {
    const [nextDoc, patches, inversePatches] = produceWithPatches(state, (draft) => {
      applyLeaf(draft, cmd)
      // A standalone rejection changes the review trail only. Never extend
      // proposal validity across a batch that could also edit the design.
      if (cmd.type === 'record_candidate' && cmd.outcome === 'rejected') {
        const before = state.candidateTrail.find(item => item.id === cmd.candidateId)
        if (before?.outcome === 'proposed') {
          for (const peer of draft.candidateTrail) {
            if (peer.outcome === 'proposed' && peer.targetId === before.targetId &&
                peer.baseRev === before.baseRev && (peer.reviewRev ?? peer.baseRev + 1) === state.rev) {
              peer.reviewRev = state.rev + 1
            }
          }
        }
      }
    })

    if (invariantCheckingEnabled) {
      const violations = validateProject(nextDoc)
      if (violations.length > 0) {
        const v = violations[0]!
        return {
          ok: false,
          error: {
            code: 'INVARIANT_VIOLATION',
            rule: v.rule,
            target: v.target,
            message: v.message
          }
        }
      }
    }

    const changedIds = idsFromPatches(patches)

    // Bookkeeping pass
    const finalState = produce(nextDoc, (d) => {
      d.rev = state.rev + 1
      pushBounded(d.seenCommandIds, cmd.commandId, bounds.maxSeenIds)
      d.redoStack.length = 0 // new normal command clears redo

      // No-op commands (empty patches) don't create history entries
      if (patches.length === 0) {
        for (const id of changedIds) {
          const n = d.nodes.get(id)
          if (n) n.rev++
        }
        return
      }

      // Coalescing: consecutive set_property on same element & property in one gesture merge
      const gestureKey =
        cmd.type === 'set_property' && cmd.gestureId
          ? `${cmd.targetId}:${cmd.property}:${cmd.gestureId}`
          : undefined

      const lastUndo = d.undoStack[d.undoStack.length - 1]
      if (gestureKey && lastUndo?.gestureKey === gestureKey) {
        lastUndo.forwardPatches.push(...patches)
      } else {
        d.undoStack.push({
          commandId: cmd.commandId,
          inversePatches,
          forwardPatches: patches,
          gestureKey
        })
        if (d.undoStack.length > bounds.maxHistory) {
          d.undoStack.shift()
        }
      }

      for (const id of changedIds) {
        const n = d.nodes.get(id)
        if (n) n.rev++
      }
    })

    return { ok: true, state: finalState, patches, inversePatches, changedIds }
  } catch (err) {
    if (err instanceof DomainError) {
      return { ok: false, error: err.error }
    }
    throw err
  }
}

function applyBatch(state: ProjectState, cmd: BatchCommand): ApplyResult {
  try {
    const [nextDoc, patches, inversePatches] = produceWithPatches(state, (draft) => {
      for (const sub of cmd.commands) {
        if ('baseRev' in sub && sub.baseRev !== state.rev) {
          fail('STALE_BASE', 'concurrency', 'state.rev', `Batch subcommand baseRev ${sub.baseRev} != ${state.rev}`)
        }
        applyLeaf(draft, sub)
      }
    })

    if (invariantCheckingEnabled) {
      const violations = validateProject(nextDoc)
      if (violations.length > 0) {
        const v = violations[0]!
        return {
          ok: false,
          error: { code: 'INVARIANT_VIOLATION', rule: v.rule, target: v.target, message: v.message }
        }
      }
    }

    const changedIds = idsFromPatches(patches)

    const finalState = produce(nextDoc, (d) => {
      d.rev = state.rev + 1
      pushBounded(d.seenCommandIds, cmd.commandId, bounds.maxSeenIds)
      d.redoStack.length = 0

      d.undoStack.push({
        commandId: cmd.commandId,
        inversePatches,
        forwardPatches: patches
      })
      if (d.undoStack.length > bounds.maxHistory) {
        d.undoStack.shift()
      }

      for (const id of changedIds) {
        const n = d.nodes.get(id)
        if (n) n.rev++
      }
    })

    return { ok: true, state: finalState, patches, inversePatches, changedIds }
  } catch (err) {
    if (err instanceof DomainError) {
      return {
        ok: false,
        error: {
          code: 'BATCH_FAILED',
          rule: 'atomic-batch',
          target: 'batch',
          message: `Batch failed: ${err.error.message}`
        }
      }
    }
    throw err
  }
}

function applyUndo(state: ProjectState, cmd: UndoCommand): ApplyResult {
  const entry = state.undoStack[state.undoStack.length - 1]
  if (!entry) {
    return {
      ok: false,
      error: { code: 'EMPTY_HISTORY', rule: 'history', target: 'undoStack', message: 'No commands to undo' }
    }
  }

  // Apply inverse patches to document directly (applyPatches works on plain state)
  const nextDoc = applyPatches(state, entry.inversePatches)

  if (invariantCheckingEnabled) {
    const violations = validateProject(nextDoc)
    if (violations.length > 0) {
      const v = violations[0]!
      return {
        ok: false,
        error: { code: 'INVARIANT_VIOLATION', rule: v.rule, target: v.target, message: v.message }
      }
    }
  }

  const changedIds = idsFromPatches(entry.inversePatches)

  const finalState = produce(nextDoc, (d) => {
    d.rev = state.rev + 1
    pushBounded(d.seenCommandIds, cmd.commandId, bounds.maxSeenIds)
    const popped = d.undoStack.pop()!
    d.redoStack.push(popped)
    for (const id of changedIds) {
      const n = d.nodes.get(id)
      if (n) n.rev++
    }
  })

  return {
    ok: true,
    state: finalState,
    patches: entry.inversePatches,
    inversePatches: entry.forwardPatches,
    changedIds
  }
}

function applyRedo(state: ProjectState, cmd: { commandId: CommandId }): ApplyResult {
  const entry = state.redoStack[state.redoStack.length - 1]
  if (!entry) {
    return {
      ok: false,
      error: { code: 'EMPTY_REDO', rule: 'history', target: 'redoStack', message: 'No commands to redo' }
    }
  }

  // Apply forward patches to document directly
  const nextDoc = applyPatches(state, entry.forwardPatches)

  if (invariantCheckingEnabled) {
    const violations = validateProject(nextDoc)
    if (violations.length > 0) {
      const v = violations[0]!
      return {
        ok: false,
        error: { code: 'INVARIANT_VIOLATION', rule: v.rule, target: v.target, message: v.message }
      }
    }
  }

  const changedIds = idsFromPatches(entry.forwardPatches)

  const finalState = produce(nextDoc, (d) => {
    d.rev = state.rev + 1
    pushBounded(d.seenCommandIds, cmd.commandId, bounds.maxSeenIds)
    const popped = d.redoStack.pop()!
    d.undoStack.push(popped)
    for (const id of changedIds) {
      const n = d.nodes.get(id)
      if (n) n.rev++
    }
  })

  return {
    ok: true,
    state: finalState,
    patches: entry.forwardPatches,
    inversePatches: entry.inversePatches,
    changedIds
  }
}
