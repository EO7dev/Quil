import type { Draft } from 'immer'
import type { RecordCandidateCommand } from './commands'
import type { ElementId } from './ids'
import { bounds, type ProjectState } from './state'
import { deepEqual } from './decisions'
import { fail } from './apply-helpers'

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
export function applyRecordCandidateIn(draft: Draft<ProjectState>, cmd: RecordCandidateCommand): ElementId[] {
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
