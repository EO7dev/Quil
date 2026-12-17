// src/app/workspace/ScopeSheet.tsx
// CMP-040 — the approval scope sheet (SCR-006).
// Approving a candidate is a scoped act: the sheet shows the scope choices the
// schema actually supports (element / page / project), the affected-node count
// computed by the deterministic resolver (affectedCount — never AI text), the
// existing overrides already on the target, what future elements inherit, and
// the deterministic diff between the candidate and the current resolved
// values. Confirm dispatches apply_candidate; every ApplyResult code is
// surfaced with its remedy. Nothing here previews or mutates until Confirm.

import * as React from 'react'
import { affectedCount, formatValue, resolveElement } from '../../core'
import type { CandidateId, DecisionScope, ElementId, NodeKind, PageId } from '../../core'
import {
  approveCandidate,
  type QuilStore,
} from '../../engine'
import { describeApplyError } from './apply-messages'
import { Button } from '../../ui/primitives/Button'

export type ScopeChoice = 'instance' | 'page' | 'global'

const SCOPE_ROWS: Array<{ value: ScopeChoice; label: string }> = [
  { value: 'instance', label: 'Element' },
  { value: 'page', label: 'Page' },
  { value: 'global', label: 'Project' },
]

export interface ScopeSheetCandidate {
  baseRev: number
  id: CandidateId
  targetId: ElementId
  targetKind: NodeKind
  componentDefId: string
  props: Record<string, unknown>
  explanation: string
  uses: string[]
  deviatesFrom: string[]
}

function scopeFor(choice: ScopeChoice, candidate: ScopeSheetCandidate, pageId: PageId | null): DecisionScope {
  if (choice === 'global') return { kind: 'global', targetType: candidate.targetKind }
  if (choice === 'page') return { kind: 'page', pageId: pageId ?? (candidate.targetId as never), targetType: candidate.targetKind }
  return { kind: 'instance', elementId: candidate.targetId }
}

export function ScopeSheet({
  store,
  candidate,
  pageId,
  onClose,
}: {
  store: QuilStore
  candidate: ScopeSheetCandidate
  pageId: PageId | null
  onClose: () => void
}): React.ReactElement {
  const [choice, setChoice] = React.useState<ScopeChoice>('instance')
  const [error, setError] = React.useState<string | null>(null)
  const state = store.getState()

  const scope = scopeFor(choice, candidate, pageId)
  const affected = affectedCount(state, scope)
  const overrides = [...state.decisions.values()].filter(
    (d) => d.status === 'approved' && d.scope.kind === 'instance' && d.scope.elementId === candidate.targetId
  )

  const resolved = resolveElement(state, candidate.targetId)
  const resolvedProps = resolved.ok ? resolved.result.props : {}
  const rules = resolved.ok ? [...resolved.result.provenance].filter(([key]) =>
    Object.keys(candidate.props).includes(key) &&
    JSON.stringify(candidate.props[key]) !== JSON.stringify(resolvedProps[key])).map(([, id]) => id).sort() : []
  const [consent, setConsent] = React.useState('')
  const signature = JSON.stringify([choice, rules])
  const confirm = (): void => {
    const applied = approveCandidate({ store, candidate, scope: choice === 'page' ? 'screen' : choice,
      confirmedRules: consent === signature ? rules : [] })
    if (!applied.ok) {
      setError(applied.error.code === 'CANDIDATE_INVALID' ? applied.error.message : describeApplyError(applied.error))
      return
    }
    onClose()
  }

  return (
    <div
      data-testid="scope-sheet"
      role="dialog"
      aria-label="Approval scope"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        background: 'var(--backdrop)',
        zIndex: 'var(--z-modal)',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 'min(560px, 100%)',
          maxHeight: '80%',
          overflowY: 'auto',
          background: 'var(--panel)',
          border: 'var(--border-width) solid var(--border)',
          borderRadius: 'var(--radius-dialog)',
          padding: 'var(--space-4)',
          display: 'flex',
          flexDirection: 'column',
          gap: 'var(--space-3)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Approve {candidate.targetKind} · {candidate.targetId} — choose scope
          </span>
          <Button variant="solid" onClick={onClose} title="Close the scope sheet" data-testid="scope-close">
            Close
          </Button>
        </header>

        {/* Scope choices — the kinds the decision schema supports. */}
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          {SCOPE_ROWS.filter(row => candidate.targetKind !== "section" || row.value === "instance").map((row) => (
            <button
              key={row.value}
              data-testid={`scope-choice-${row.value}`}
              aria-pressed={choice === row.value}
              className={choice === row.value ? 'quil-accent-text' : undefined}
              onClick={() => setChoice(row.value)}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-3)',
                background: choice === row.value ? 'var(--accent)' : 'var(--elevated)',
                color: choice === row.value ? 'var(--accent-on-accent)' : 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--type-data)',
                cursor: 'pointer',
              }}
            >
              {row.label}
            </button>
          ))}
        </div>

        {/* Affected-node count — from the resolver, equals apply_candidate's reach. */}
        <span data-testid="scope-affected-count" style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }} aria-live="polite">
          Affects {affected} element{affected !== 1 ? 's' : ''}
        </span>

        {/* Future inheritance — factual from scope semantics. */}
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          {choice === 'instance'
            ? 'Applies to this element only; new elements do not inherit it.'
            : choice === 'page'
              ? `Every ${candidate.targetKind} on this page takes this value unless an element overrides it.`
              : `Every ${candidate.targetKind} in the project takes this value unless a page or element overrides it.`}
        </span>

        {/* Existing overrides on this target — from the decision registry. */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Existing element overrides: {overrides.length}
          </span>
          {overrides.slice(0, 5).map((d) => (
            <span key={d.id} style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
              {d.property} = {formatValue(d.value)}
            </span>
          ))}
        </section>

        {/* Deterministic diff: candidate value vs current resolved value. */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>Change set</span>
          {Object.entries(candidate.props).map(([property, value]) => (
            <span key={property} data-testid={`scope-diff-${property}`} style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text)' }}>
              {property}: {formatValue(resolvedProps[property])} → {formatValue(value)}
            </span>
          ))}
        </section>

        {error && (
          <div data-testid="scope-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', fontSize: 'var(--type-data)', borderRadius: 'var(--radius-control)' }}>
            {error}
          </div>
        )}

        {rules.length > 0 && <label>
          <input type="checkbox" checked={consent === signature} onChange={e => setConsent(e.target.checked ? signature : '')} />
          Confirm changes to {rules.join(', ')}
        </label>}
        <Button variant="accent" disabled={rules.length > 0 && consent !== signature} data-testid="scope-confirm" onClick={confirm}>
          Approve at this scope
        </Button>
      </div>
    </div>
  )
}
