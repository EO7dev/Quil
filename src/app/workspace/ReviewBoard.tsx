// src/app/workspace/ReviewBoard.tsx
// SCR-006 — Review mode (centre).
// Candidate comparison: one card per proposed candidate with its name,
// concise rationale (the provider's explanation, presented as the proposal it
// is — never as a fact), and the deterministic constraint-validation result
// from validateCandidate. Side-by-side when each card is readable (≥2 fit),
// otherwise a vertical strip. Selecting a candidate PREVIEWS it — controller
// state only, zero dispatches, revision unchanged (F-13). Approve opens the
// scope sheet (CMP-040); reject records the outcome and removes the card
// without any canonical document mutation; stale candidates cannot be
// approved — the reason is shown and Rebase/Regenerate route to Build.
// Contradictions surface above the list with all four fix actions, and the
// decision registry (DecisionList) stays as the evidence block below.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { TriangleAlert, GitCompare, Check } from 'lucide-react'
import { buildGenerationContext, formatValue, validateCandidate, detectContradictions } from '../../core'
import type { CandidateId, ElementId, ProjectState } from '../../core'
import type { QuilStore } from '../../engine/store'
import { newCommandId } from '../../engine/command-id'
import { Button } from '../../ui/primitives/Button'
import { useWorkspace, useControllerInstance, type ControllerCandidate } from './controller'
import { ScopeSheet, type ScopeSheetCandidate } from './ScopeSheet'
import { DecisionList } from './DecisionList'

/** Constraint-validation result for one candidate, from core — never AI text. */
function validationLabel(state: ProjectState, candidate: ControllerCandidate): { ok: boolean; text: string } {
  const targetType = candidate.componentDefId === 'button' ? 'button' : 'hero'
  const context = buildGenerationContext(state, candidate.targetId, targetType)
  if (!context.ok) return { ok: false, text: 'Validation unavailable — target missing from the document' }
  const result = validateCandidate(context.context, {
    candidateId: candidate.id,
    componentDefId: candidate.componentDefId,
    targetId: candidate.targetId,
    props: candidate.props,
  })
  if (result.ok) return { ok: true, text: `Valid — ${result.constraints.length} constraint${result.constraints.length !== 1 ? 's' : ''} checked` }
  return { ok: false, text: `Invalid — ${result.errors.join('; ')}` }
}

export function ReviewBoard({ store }: { store: QuilStore }): React.ReactElement {
  const ws = useWorkspace()
  const controller = useControllerInstance()
  const revKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => s.rev, cb),
    () => store.getState().rev
  )
  void revKey

  const state = store.getState()
  const { candidates, activeId } = ws.candidatePreview

  const select = (id: CandidateId | null): void => {
    // Preview only: controller state, never a dispatch (F-13).
    const current = controller.getState().candidatePreview
    controller.setCandidatePreview({ candidates: current.candidates, activeId: current.activeId === id ? null : id })
  }

  const reject = (candidate: ControllerCandidate): void => {
    store.dispatch({
      type: 'record_candidate',
      commandId: newCommandId('reject') as never,
      baseRev: store.getState().rev,
      candidateId: candidate.id,
      targetId: candidate.targetId,
      componentDefId: candidate.componentDefId,
      props: candidate.props,
      explanation: candidate.explanation,
      uses: candidate.uses,
      deviatesFrom: candidate.deviatesFrom,
      outcome: 'rejected',
    })
    const current = controller.getState().candidatePreview
    controller.setCandidatePreview({
      candidates: current.candidates.filter((c) => c.id !== candidate.id),
      activeId: current.activeId === candidate.id ? null : current.activeId,
    })
  }

  // Proposed candidates from earlier sessions persist in the trail; surface
  // them alongside the live tray (labelled by their recorded state).
  const trailProposed = state.candidateTrail.filter(
    (entry) => entry.outcome === 'proposed' && !candidates.some((c) => c.id === entry.id)
  )

  // Staleness has two honest scales (contract §2.3 — candidates carry the rev
  // they were built on):
  // - Tray candidates carry the TARGET element's rev (record_candidate itself
  //   bumps the document rev, so the element rev is the only stable baseline).
  // - Trail entries carry the DOCUMENT rev at record time; the record command
  //   itself accounts for +1, so any further document growth means the
  //   element may have moved and the proposal cannot be approved silently.
  const isStale = (candidate: { targetId: ElementId; baseRev: number; source: 'tray' | 'trail' }): boolean => {
    const node = state.nodes.get(candidate.targetId)
    if (node === undefined) return true
    if (candidate.source === 'tray') return candidate.baseRev !== node.rev
    return state.rev > candidate.baseRev + 1
  }

  const [sheetFor, setSheetFor] = React.useState<ControllerCandidate | null>(null)
  const sheetTarget = sheetFor ? state.nodes.get(sheetFor.targetId) : undefined

  const cardStyle: React.CSSProperties = {
    minWidth: 300,
    flex: '1 1 300px',
    maxWidth: 480,
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-2)',
    padding: 'var(--space-3)',
    background: 'var(--panel)',
    border: 'var(--border-width) solid var(--border)',
    borderRadius: 'var(--radius-control)',
  }

  const renderCard = (candidate: {
    id: CandidateId
    targetId: ElementId
    componentDefId: string
    props: Record<string, unknown>
    explanation: string
    uses: string[]
    deviatesFrom: CandidateId[]
    baseRev: number
    source: 'tray' | 'trail'
  }): React.ReactNode => {
    const stale = isStale(candidate)
    const active = activeId === candidate.id
    const validation = validationLabel(state, candidate as ControllerCandidate)
    const label = typeof candidate.props.label === 'string' ? candidate.props.label : typeof candidate.props.text === 'string' ? candidate.props.text : null
    return (
      <div
        key={candidate.id}
        data-testid={`review-candidate-${candidate.id}`}
        onClick={() => select(candidate.id)}
        style={{
          ...cardStyle,
          borderColor: active ? 'var(--accent)' : 'var(--border)',
          cursor: 'pointer',
        }}
      >
        <header style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)' }}>
          <GitCompare size={14} strokeWidth={1.75} aria-hidden="true" />
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>
            {candidate.componentDefId}{label ? ` · ${label}` : ''}
          </span>
          {candidate.source === 'trail' && (
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              earlier proposal
            </span>
          )}
        </header>

        {/* Concise rationale — the provider's explanation, as a proposal. */}
        <span data-testid={`review-rationale-${candidate.id}`} style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          {candidate.explanation}
        </span>

        {/* Deterministic constraint-validation result. */}
        <span
          data-testid={`review-validation-${candidate.id}`}
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--type-data)', color: validation.ok ? 'var(--text)' : 'var(--text)' }}
        >
          {validation.ok ? <Check size={14} strokeWidth={1.75} aria-hidden="true" /> : <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />}
          {validation.text}
        </span>

        {/* Proposed values — the preview. Values only, no dispatch. */}
        <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {Object.entries(candidate.props).map(([property, value]) => (
            <span key={property} style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
              {property}: {formatValue(value)}
            </span>
          ))}
        </span>

        {stale && (
          <span data-testid={`review-stale-reason-${candidate.id}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--type-data)', color: 'var(--text)' }}>
            <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
            Stale — this candidate predates the current document and cannot be approved.
          </span>
        )}

        <div style={{ display: 'flex', gap: 'var(--space-2)', marginTop: 'auto' }}>
          <Button
            variant="accent"
            data-testid={`review-approve-${candidate.id}`}
            disabled={stale}
            title={stale ? 'Stale candidates cannot be approved — rebase or regenerate first' : 'Choose the approval scope'}
            onClick={(e) => {
              e.stopPropagation()
              if (stale) return
              setSheetFor(candidate as unknown as ControllerCandidate)
            }}
          >
            Approve
          </Button>
          <Button variant="solid" data-testid={`review-reject-${candidate.id}`} onClick={(e) => { e.stopPropagation(); reject(candidate as unknown as ControllerCandidate) }}>
            Reject
          </Button>
          {stale && (
            <>
              <Button variant="solid" data-testid={`review-rebase-${candidate.id}`} onClick={(e) => { e.stopPropagation(); ws.setDockTab('build') }}>
                Rebase in Build
              </Button>
              <Button variant="solid" data-testid={`review-regenerate-${candidate.id}`} onClick={(e) => { e.stopPropagation(); ws.setDockTab('build') }}>
                Regenerate in Build
              </Button>
            </>
          )}
        </div>
      </div>
    )
  }

  const contradictions = React.useMemo(() => detectContradictions(state), [revKey])
  void contradictions

  return (
    <div data-testid="review-board" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)', padding: 'var(--space-4)', overflowY: 'auto', minHeight: 0, position: 'relative' }}>
      <header style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-3)' }}>
        <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
          Candidates
        </span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
          {candidates.length + trailProposed.length} proposed
        </span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          Selecting previews the proposal — the document only changes when you approve at a scope.
        </span>
      </header>

      {/* Contradiction fixes stay first-class in Review (all four actions). */}
      {contradictions.length > 0 && (
        <section data-testid="review-contradictions" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Contradictions — {contradictions.length}
          </span>
          {contradictions.slice(0, 5).map((c, i) => (
            <div key={`${c.code}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)' }}>
              <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', flex: 1 }}>{c.message}</span>
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{c.severity}</span>
              <button
                data-testid={`contradiction-fix-${c.fix.kind}`}
                onClick={() => {
                  const decision = c.decisionId ? state.decisions.get(c.decisionId) : undefined
                  if (c.fix.kind === 'remove-rule' && c.decisionId) {
                    store.dispatch({ type: 'supersede_decision', commandId: newCommandId('supersede') as never, baseRev: state.rev, decisionId: c.decisionId })
                  } else if (c.fix.kind === 'make-exception' && decision && c.elementId && c.property) {
                    store.dispatch({ type: 'set_property', commandId: newCommandId('exception') as never, baseRev: state.rev, targetId: c.elementId, property: c.property, value: decision.value, scope: { kind: 'instance', elementId: c.elementId } })
                  } else if (c.fix.kind === 'adopt-rule' && decision && c.elementId && c.property) {
                    store.dispatch({ type: 'set_property', commandId: newCommandId('adopt') as never, baseRev: state.rev, targetId: c.elementId, property: c.property, value: decision.value })
                  } else {
                    ws.setMode('blueprint')
                  }
                }}
                style={{
                  minHeight: 'var(--hit-area-standard)',
                  padding: '0 var(--space-2)',
                  background: 'var(--elevated)',
                  color: 'var(--text)',
                  border: 'var(--border-width) solid var(--border)',
                  borderRadius: 'var(--radius-control)',
                  fontSize: 'var(--type-data)',
                  cursor: 'pointer',
                }}
              >
                {c.fix.label}
              </button>
            </div>
          ))}
        </section>
      )}

      {candidates.length === 0 && trailProposed.length === 0 ? (
        <div data-testid="review-empty" style={{ padding: 'var(--space-6)', border: 'var(--border-width) dashed var(--border)', borderRadius: 'var(--radius-dialog)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>No candidates to review</span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Generate alternatives for an element or section, then compare them here.
          </span>
          <Button variant="accent" data-testid="review-open-build" onClick={() => ws.setDockTab('build')}>
            Open Build
          </Button>
        </div>
      ) : (
        // Side-by-side when each card is readable (two-column floor at 300px),
        // wrapping to a strip when the viewport narrows.
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-3)', alignItems: 'stretch' }}>
          {candidates.map((c) => renderCard({ ...c, source: 'tray' as const, deviatesFrom: c.deviatesFrom as unknown as CandidateId[] }))}
          {trailProposed.map((entry) =>
            renderCard({
              id: entry.id,
              targetId: entry.targetId,
              componentDefId: entry.componentDefId,
              props: entry.props,
              explanation: entry.explanation,
              uses: entry.uses,
              deviatesFrom: entry.deviatesFrom as unknown as CandidateId[],
              baseRev: entry.baseRev,
              source: 'trail',
            })
          )}
        </div>
      )}

      {/* Evidence: the decision registry with its own contradiction fixes. */}
      <DecisionList store={store} onSelectElement={(id) => ws.setSelectedId(id)} onReviewSpec={() => ws.setMode('blueprint')} />

      {sheetFor && sheetTarget && (
        <ScopeSheet
          store={store}
          pageId={sheetTarget.pageId}
          candidate={sheetFor as unknown as ScopeSheetCandidate}
          resolvedProps={sheetTarget.props}
          onClose={() => setSheetFor(null)}
        />
      )}
    </div>
  )
}
