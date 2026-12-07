// src/app/workspace/DecisionList.tsx
// Decisions tab (Region B) — the browsable decision registry.
//
// Every approved rule as a row: property, value + provenance, scope chip
// (Instance / Screen / Global) with a live affected-element count, superseded
// rows dimmed below the live one, orphaned rules marked. Contradictions from
// src/core/contradictions.ts surface above the list — advisory, never
// blocking, each with the concrete next step it offers.
//
// Rows dispatch nothing: clicking highlights the affected element on the
// canvas through the parent's onSelectElement. No component writes state
// directly.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { affectedCount, detectContradictions, formatValue, scopeLabel, scopeTarget } from '../../core'
import type { Contradiction, DecisionScope, ElementId } from '../../core'
import type { QuilStore } from '../../engine/store'
import { newCommandId } from '../../engine/command-id'

export function DecisionList({
  store,
  onSelectElement,
  onReviewSpec,
}: {
  store: QuilStore
  onSelectElement: (id: ElementId) => void
  /** Send the user to the blueprint (the 'review' fix). */
  onReviewSpec?: () => void
}): React.ReactElement {
  const decisionKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => {
      let maxSeq = 0
      for (const d of s.decisions.values()) if (d.seq > maxSeq) maxSeq = d.seq
      return `${s.decisions.size}:${maxSeq}:${s.nodes.size}`
    }, cb),
    () => {
      let maxSeq = 0
      for (const d of store.getState().decisions.values()) if (d.seq > maxSeq) maxSeq = d.seq
      return `${store.getState().decisions.size}:${maxSeq}:${store.getState().nodes.size}`
    }
  )
  void decisionKey // forces re-render when the decisions/nodes slice changes

  const state = store.getState()
  const contradictions = React.useMemo(() => detectContradictions(state), [decisionKey])

  /**
   * Apply a contradiction's fix. Each fix is an ordinary command:
   * - remove-rule     → supersede the rule (it stops applying; history stays)
   * - make-exception  → pin the losing rule's value onto this element
   * - adopt-rule      → make the element's own value match the governing rule
   * - review          → send the user to the blueprint
   */
  const applyFix = (contradiction: Contradiction): void => {
    const decision = contradiction.decisionId ? state.decisions.get(contradiction.decisionId) : undefined
    const elementId = contradiction.elementId
    const property = contradiction.property

    if (contradiction.fix.kind === 'remove-rule' && contradiction.decisionId) {
      store.dispatch({
        type: 'supersede_decision',
        commandId: newCommandId('supersede') as never,
        baseRev: store.getState().rev,
        decisionId: contradiction.decisionId,
      })
      return
    }

    if (contradiction.fix.kind === 'make-exception' && decision && elementId && property) {
      store.dispatch({
        type: 'set_property',
        commandId: newCommandId('exception') as never,
        baseRev: store.getState().rev,
        targetId: elementId,
        property,
        value: decision.value,
        scope: { kind: 'instance', elementId },
      })
      return
    }

    if (contradiction.fix.kind === 'adopt-rule' && decision && elementId && property) {
      store.dispatch({
        type: 'set_property',
        commandId: newCommandId('adopt') as never,
        baseRev: store.getState().rev,
        targetId: elementId,
        property,
        value: decision.value,
      })
      return
    }

    onReviewSpec?.()
  }

  // Live rules first, then the history they superseded. seq descending keeps
  // the documented total order (newest first), never insertion order.
  const rows = [...state.decisions.values()].sort((a, b) => b.seq - a.seq)
  const approvedCount = rows.filter((d) => d.status === 'approved').length

  const scopeChip = (scope: DecisionScope): string => `${scopeLabel(scope)} · ${scopeTarget(scope)}`

  return (
    <div data-testid="decision-list" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-3)', overflowY: 'auto', minHeight: 0 }}>
      <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-label)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
          Decisions
        </span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
          {approvedCount} active
        </span>
      </header>

      {/* Contradictions: advisory, each with its next step. */}
      {contradictions.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--warning)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
            Needs attention · {contradictions.length}
          </span>
          {contradictions.map((c, i) => (
            <div
              key={`${c.code}-${i}`}
              data-testid={`contradiction-${c.code}`}
              style={{
                padding: 'var(--space-2) var(--space-3)',
                background: c.severity === 'warning' ? 'var(--elevated)' : 'var(--panel)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-1)',
              }}
            >
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)' }}>
                <span aria-hidden="true" style={{ color: c.severity === 'warning' ? 'var(--warning)' : 'var(--text-secondary)', marginRight: 'var(--space-1)' }}>
                  {c.severity === 'warning' ? '⚠' : '⌕'}
                </span>
                {c.message}
              </span>
              <button
                data-testid={`contradiction-fix-${c.code}`}
                onClick={() => applyFix(c)}
                style={{
                  alignSelf: 'flex-start',
                  minHeight: 'var(--hit-area-standard)',
                  padding: '0 var(--space-3)',
                  background: 'var(--elevated)',
                  color: 'var(--text)',
                  border: 'var(--border-width) solid var(--border)',
                  borderRadius: 'var(--radius-control)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'var(--type-data)',
                  fontWeight: 'var(--weight-control)',
                  cursor: 'pointer',
                }}
              >
                {c.fix.label}
              </button>
            </div>
          ))}
        </section>
      )}

      {rows.length === 0 && (
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)' }}>
          No rules yet. Approve a variant and it becomes a rule here.
        </p>
      )}

      {rows.map((decision) => {
        const historical = decision.status !== 'approved'
        const affected = historical ? 0 : affectedCount(state, decision.scope)
        return (
          <button
            key={decision.id}
            data-testid={`decision-row-${decision.id}`}
            onClick={() => {
              if (decision.scope.kind === 'instance') onSelectElement(decision.scope.elementId)
            }}
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-1)',
              padding: 'var(--space-2) var(--space-3)',
              background: 'var(--panel)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-control)',
              textAlign: 'left',
              cursor: decision.scope.kind === 'instance' ? 'pointer' : 'default',
              // Historical rows rank by text colour and the status chip (S7),
              // never by dimming.
              borderStyle: historical ? 'dashed' : 'solid',
              minHeight: 'var(--hit-area-standard)',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <span style={{ fontSize: 'var(--type-data)', color: historical ? 'var(--text-secondary)' : 'var(--text)', fontFamily: 'var(--font-mono)' }}>
                {decision.property}
              </span>
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {formatValue(decision.value)}
              </span>
              {decision.status === 'orphaned' && (
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--warning)', fontFamily: 'var(--font-mono)' }}>orphaned</span>
              )}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              <span>{scopeChip(decision.scope)}</span>
              {!historical && <span aria-live="polite">affects {affected}</span>}
              {historical && <span>{decision.status}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}