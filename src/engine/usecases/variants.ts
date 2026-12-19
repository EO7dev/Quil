import { projectFont } from '../../core/project-font'
// src/engine/usecases/variants.ts (ENG-EXTRACT-001 Phase 4d)
//
// Extracted from GeneratePanel.generate and GeneratePanel.approve: propose
// variant candidates (history-aware context, timeout + abort wiring, candidate
// mapping with ids and baseRev, trail recording) and approve a candidate
// (scope mapping, apply_candidate, record_candidate 'approved').
//
// The provider is injected (DI): the component keeps calling
// resolveVariantProvider() at its call site, including the null guard and its
// user-facing copy. All user-facing strings stay in the component — provider
// failures are returned raw ({ code: 'PROVIDER_ERROR', cause }) so the UI
// formats them exactly as before.

import { deepEqual, resolveElement, type ProjectState } from '../../core'
import { propsSchemas } from '../../core/elements'
import { buildGenerationContext, buildVariantContext, generationTarget, getTargetDef, validateCandidate, type Candidate, type TargetType } from '../../core/generation'
import type { CandidateId, ElementId, PageId } from '../../core/ids'
import type { CommandError } from '../../core/commands'
import { variantOutputSchema } from '../../modules/variants/schemas'
import type { VariantProvider } from '../../modules/variants/provider'
import { newCommandId, newId } from '../command-id'
import type { QuilStore } from '../store'

/** Max time a variant generation request may block before the tab gives up. */
export const GENERATION_TIMEOUT_MS = 30000

export interface VariantCandidate {
  id: CandidateId
  componentDefId: string
  props: Record<string, unknown>
  explanation: string
  uses: string[]
  deviatesFrom: string[]
  baseRev: number
  targetId: ElementId
}

export type ProposeVariantsResult =
  | { ok: true; candidates: VariantCandidate[] }
  | {
      ok: false
      error:
        | { code: 'ABORTED' }
        | { code: 'PROVIDER_ERROR'; cause: unknown }
        | { code: 'CONTEXT_INVALID'; message: string }
    }

export interface ProposeCandidatesArgs {
  store: QuilStore
  /** The render-time target element snapshot (id, kind and element rev). */
  target: { id: ElementId; targetType: TargetType; rev: number }
  instruction: string
  layoutOnly?: boolean
  provider: VariantProvider
  /** Caller-owned cancel signal; the timeout AbortController is engine-owned. */
  signal?: AbortSignal
}

// Frame status is part of the same document change as the proposal or
// approval. The selected page may have changed since generation began.
function frameChange(state: ProjectState, id: ElementId, status: 'needs-approval' | 'approved') {
  const pageId = state.nodes.get(id)?.pageId
  if (!pageId) return []
  const spec = state.pageSpecs.get(pageId)
  if (!spec) return []
  const section = spec.sections.find(s =>
    'sec-' + pageId + '-' + s.key === id || s.elements.some(e => e.elementId === id))
  if (!section || section.status === status) return []
  return [{
    type: 'edit_page_spec', commandId: newCommandId('frame-status'), baseRev: state.rev,
    pageId, baseSpecVersion: spec.version,
    ops: [{ op: 'update_section', key: section.key, patch: { status } }],
  }]
}

export async function proposeCandidates(args: ProposeCandidatesArgs): Promise<ProposeVariantsResult> {
  const { store, target, instruction, provider, signal } = args
  const targetId = target.id

  // History: earlier proposals for this target, so a regenerate can avoid
  // repeating what was already rejected.
  const history = store
    .getState()
    .candidateTrail.filter((entry) => entry.targetId === targetId && entry.outcome !== 'approved')
    .slice(-5)
    .map((entry) => ({ componentDefId: entry.componentDefId, props: entry.props }))

  const contextResult = buildVariantContext(store.getState(), targetId, target.targetType, history)
  if (!contextResult.ok) {
    return { ok: false, error: { code: 'CONTEXT_INVALID', message: contextResult.error.message } }
  }

  const context = contextResult.context
  const definition = context.target.componentDefId
  const def = definition && getTargetDef(definition)
  const intakeRev = store.getState().intakeRev
  const specVersion = context.revisions.specVersion
  if (!definition || !def || target.rev !== context.revisions.targetRev || (args.layoutOnly && context.target.kind !== 'section')) {
    return { ok: false, error: { code: 'CONTEXT_INVALID', message: 'Select a matching target and retry.' } }
  }
  const locked = new Set(context.houseRules.map(rule => rule.property))
  const known = def.props.map(p => p.property)
  const allowed = known.filter(key => !locked.has(key) && (!args.layoutOnly || key === 'layout'))
  const noChanges = { ok: false, error: { code: 'CONTEXT_INVALID',
    message: 'No unlocked changes. Review approved rules or change the instruction and retry.' } } as const
  if (!allowed.length) return noChanges
  context.allowedProperties = [...allowed]

  if (signal?.aborted) return { ok: false, error: { code: 'ABORTED' } }
  const controller = new AbortController()
  const cancel = () => { controller.abort() }
  signal?.addEventListener('abort', cancel)
  const timer = setTimeout(cancel, GENERATION_TIMEOUT_MS)
  let output: Awaited<ReturnType<VariantProvider['proposeVariants']>>
  try {
    // A provider can ignore cancellation. Settle the caller independently.
    const aborted = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => { reject(new Error('Generation aborted')) }, { once: true })
    })
    output = await Promise.race([provider.proposeVariants({
      context: contextResult.context, instruction: instruction.trim() || null, signal: controller.signal,
    }), aborted])
    controller.signal.throwIfAborted()
    // Only the explicit empty result is valid without a candidate.
    if (!(Array.isArray(output.candidates) && output.candidates.length === 0 && Object.keys(output).length === 1)) {
      output = variantOutputSchema.parse(output)
    }
  } catch (err) {
    if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      return { ok: false, error: { code: 'ABORTED' } }
    }
    return { ok: false, error: { code: 'PROVIDER_ERROR', cause: err } }
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }

  const state = store.getState()
  const current = buildGenerationContext(state, targetId, definition)
  if (!current.ok || state.intakeRev !== intakeRev || (current.context.pageSpec?.version ?? 0) !== specVersion || state.nodes.get(targetId)?.rev !== target.rev ||
      generationTarget(state, targetId) !== definition ||
      !deepEqual(current.context.applicableDecisions, context.houseRules)) {
    return { ok: false, error: { code: 'CONTEXT_INVALID', message: 'Target changed. Generate again.' } }
  }
  if (!output.candidates.length) return { ok: true, candidates: [] }
  // A valid element ID alone can consume the entire 64-character budget.
  const prefix = 'cand-' + targetId + '-' + state.rev + '-'
  const checked: Candidate[] = []
  const mapped: VariantCandidate[] = []
  const invalid = { ok: false, error: { code: 'CONTEXT_INVALID',
    message: 'Invalid or duplicate alternatives. Generate again.' } } as const
  for (const [index, candidate] of output.candidates.entries()) {
    if (candidate.componentDefId !== definition ||
        Object.keys(candidate.props).some(key => !known.includes(key))) return invalid
    const props = Object.fromEntries(Object.entries(candidate.props).filter(([key]) => allowed.includes(key)))
    if (!Object.keys(props).length) return noChanges
    const family = projectFont(state)
    if (family && typeof props.fontWeight === 'number' && !family.weights.includes(props.fontWeight)) {
      return { ok:false, error:{ code:'CONTEXT_INVALID', message:'This weight is unavailable for ' + family.name + '. Try another variation.' } }
    }
    const id = (prefix.length < 64 ? prefix + index : newId('cand')) as CandidateId
    const patch = { candidateId: id, componentDefId: definition, targetId, props }
    if (!validateCandidate(current.context, patch, checked).ok) return invalid
    if (props.items !== undefined) {
      const items = propsSchemas.navigation.shape.items.safeParse(props.items)
      if (!items.success || items.data.some(item => !state.pages.has(item.pageId))) {
        return { ok: false, error: { code: 'CONTEXT_INVALID', message: 'A navigation destination is unavailable. Check the pages and retry.' } }
      }
    }
    checked.push(patch)
    mapped.push({ id, componentDefId: definition, props, explanation: candidate.explanation,
      uses: candidate.uses, deviatesFrom: [], baseRev: target.rev, targetId })
  }
  const records = mapped.map(candidate => ({
    type: 'record_candidate',
    commandId: newCommandId('record'),
    baseRev: state.rev,
    candidateId: candidate.id,
    targetId: candidate.targetId,
    componentDefId: candidate.componentDefId,
    props: candidate.props,
    explanation: candidate.explanation,
    uses: candidate.uses,
    deviatesFrom: candidate.deviatesFrom,
    targetRev: candidate.baseRev,
    outcome: 'proposed',
  }))
  const recorded = store.dispatch({
    type: 'batch', commandId: newCommandId('propose'),
    commands: [...records, ...frameChange(state, targetId, 'needs-approval')],
  })
  if (!recorded.ok) {
    const message = recorded.error.code === 'READ_ONLY' ? 'Open the editable tab to retry.'
      : 'Could not record the proposals. Check the target and generate again.'
    return { ok: false, error: { code: 'CONTEXT_INVALID', message } }
  }
  return { ok: true, candidates: mapped }
}

// ── Candidate approval ──────────────────────────────────────────────────────

export type ApproveScope = 'global' | 'screen' | 'instance'

export type ApproveCandidateResult =
  | { ok: true }
  | { ok: false; error: CommandError }

export interface ApproveCandidateArgs {
  store: QuilStore
  candidate: VariantCandidate
  scope: ApproveScope
  confirmedRules?: string[]
  target?: { id: ElementId; kind: string; pageId: PageId | null }
}

function deviations(state: ProjectState, id: ElementId, props: Record<string, unknown>): string[] {
  const baseline = resolveElement(state, id)
  if (!baseline.ok) return []
  return [...baseline.result.provenance].filter(([key]) => Object.prototype.hasOwnProperty.call(props, key) &&
    !deepEqual(props[key], baseline.result.props[key])).map(([, rule]) => rule).sort()
}

export function approveCandidate(args: ApproveCandidateArgs): ApproveCandidateResult {
  const { store, candidate, scope } = args
  const state = store.getState()
  const target = state.nodes.get(candidate.targetId)
  const record = state.candidateTrail.find((item) => item.id === candidate.id)
  if (!target || candidate.baseRev !== target.rev || (record && (record.targetRev !== target.rev ||
    record.targetId !== target.id || record.outcome !== 'proposed' || record.componentDefId !== candidate.componentDefId ||
    !deepEqual(record.props, candidate.props)))) {
    return { ok: false, error: { code: 'CANDIDATE_INVALID', rule: 'candidate-target', target: candidate.targetId,
      message: 'Target missing or changed. Regenerate the proposal.' } }
  }
  const rules = deviations(state, target.id, candidate.props)
  if (rules.length && JSON.stringify(args.confirmedRules) !== JSON.stringify(rules)) {
    return { ok: false, error: { code: 'CONFLICT_NEEDS_CONFIRMATION', rule: 'effective-rules', target: target.id,
      message: 'Review and confirm changed rules.' } }
  }

  const scopeFor = (): Record<string, unknown> => {
    if (scope === 'global') return { kind: 'global', targetType: target.kind }
    if (scope === 'screen') return { kind: 'page', pageId: target.pageId, targetType: target.kind }
    return { kind: 'instance', elementId: target.id }
  }

  if (state.seenCandidateIds.includes(candidate.id)) {
    return { ok: false, error: { code: 'CANDIDATE_INVALID', rule: 'already-approved', target: candidate.targetId,
      message: 'Already approved. Regenerate to make another change.' } }
  }
  const apply = {
    type: 'apply_candidate',
    commandId: newCommandId('approve'),
    candidateId: candidate.id,
    componentDefId: candidate.componentDefId,
    baseRev: state.rev,
    targetId: candidate.targetId,
    patches: Object.entries(candidate.props).map(([property, value]) => ({ property, value })),
    scope: scopeFor(),
  }
  const approval = {
    type: 'record_candidate',
    commandId: newCommandId('record-approved'),
    baseRev: state.rev,
    candidateId: candidate.id,
    targetId: candidate.targetId,
    componentDefId: candidate.componentDefId,
    props: candidate.props,
    explanation: candidate.explanation,
    uses: candidate.uses,
    targetRev: candidate.baseRev,
    deviatesFrom: rules,
    outcome: 'approved',
  }
  const applied = store.dispatch({
    type: 'batch', commandId: newCommandId('approval'),
    commands: [apply, approval, ...frameChange(state, target.id, 'approved')],
  })
  return applied.ok ? { ok: true } : { ok: false, error: applied.error }
}
