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
import { buildVariantContext, type TargetType } from '../../core/generation'
import type { CandidateId, ElementId, PageId } from '../../core/ids'
import type { CommandError } from '../../core/commands'
import type { VariantProvider } from '../../modules/variants/provider'
import { newCommandId } from '../command-id'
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
  provider: VariantProvider
  /** Caller-owned cancel signal; the timeout AbortController is engine-owned. */
  signal?: AbortSignal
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

  const abortController = new AbortController()
  const abortTimer = setTimeout(() => abortController.abort(), GENERATION_TIMEOUT_MS)
  const onCallerAbort = (): void => abortController.abort()
  signal?.addEventListener('abort', onCallerAbort)

  let output: Awaited<ReturnType<VariantProvider['proposeVariants']>>
  try {
    output = await provider.proposeVariants({
      context: contextResult.context,
      instruction: instruction.trim() ? instruction.trim() : null,
      signal: abortController.signal,
    })
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { ok: false, error: { code: 'ABORTED' } }
    }
    return { ok: false, error: { code: 'PROVIDER_ERROR', cause: err } }
  } finally {
    clearTimeout(abortTimer)
    signal?.removeEventListener('abort', onCallerAbort)
  }

  const mapped: VariantCandidate[] = output.candidates.map((candidate, index) => ({
    id: `cand-${targetId}-${store.getState().rev}-${index}` as CandidateId,
    componentDefId: candidate.componentDefId,
    props: candidate.props,
    explanation: candidate.explanation,
    uses: candidate.uses,
    deviatesFrom: deviations(store.getState(), targetId, candidate.props),
    // The element's rev, not the document's: record_candidate bumps the
    // document rev itself, which would make every fresh candidate stale.
    baseRev: target.rev,
    targetId,
  }))

  // Fail closed: zero candidates is a legitimate "no valid proposal", not
  // an error the user must act on.
  for (const candidate of mapped) {
    store.dispatch({
      type: 'record_candidate',
      commandId: newCommandId('record') as never,
      baseRev: store.getState().rev,
      candidateId: candidate.id,
      targetId: candidate.targetId,
      componentDefId: candidate.componentDefId,
      props: candidate.props,
      explanation: candidate.explanation,
      uses: candidate.uses,
      deviatesFrom: candidate.deviatesFrom as never,
      targetRev: candidate.baseRev,
      outcome: 'proposed',
    })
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
  const applied = store.dispatch({
    type: 'apply_candidate',
    commandId: newCommandId('approve') as never,
    candidateId: candidate.id,
    componentDefId: candidate.componentDefId,
    baseRev: store.getState().rev,
    targetId: candidate.targetId,
    patches: Object.entries(candidate.props).map(([property, value]) => ({ property, value })),
    scope: scopeFor() as never,
  })
  if (!applied.ok) {
    return { ok: false, error: applied.error }
  }

  // The trail records the outcome; approval itself already applied.
  store.dispatch({
    type: 'record_candidate',
    commandId: newCommandId('record-approved') as never,
    baseRev: store.getState().rev,
    candidateId: candidate.id,
    targetId: candidate.targetId,
    componentDefId: candidate.componentDefId,
    props: candidate.props,
    explanation: candidate.explanation,
    uses: candidate.uses,
    targetRev: candidate.baseRev,
    deviatesFrom: rules,
    outcome: 'approved',
  })

  return { ok: true }
}
