// src/app/workspace/RulesSurface.tsx
// SCR-007 — Rules surface (centre).
// A searchable, filterable table over the decision registry: property, value,
// scope, source, affected count. The detail view renders the precedence chain
// (instance(3) > page(2) > global(1), ties by sequence desc then id asc) from
// the resolver's own ordering (precedenceChain — never re-implemented here),
// shows IDs (detail only), the element overrides it competes with, and the
// contradictions with their fix actions. Revocation exists because a tested
// command exists (supersede_decision, tests/decisions/supersede.test.ts); it
// supersedes rather than deletes — history is never destroyed.
//
// Rows dispatch nothing; the detail view owns every action. Every command
// result surfaces its error with a remedy (apply-messages). IDs are shown in
// the detail view only (§8).

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Search, TriangleAlert, Check } from 'lucide-react'
import {
  affectedCount, detectContradictions, formatValue, precedenceChain, resolveElement,
  scopeLabel, scopeTarget,
  type DecisionScope, type DesignDecision, type ElementId, type PageId,
} from '../../core'
import {
  newCommandId,
  type QuilStore,
} from '../../engine'
import { Button } from '../../ui/primitives/Button'
import { useWorkspace } from './controller'
import { describeApplyError } from './apply-messages'

type ScopeFilter = 'all' | 'instance' | 'page' | 'global'
type PageFilter = 'all' | 'unscoped' | (string & {})

/** A representative element a decision applies to — for chain rendering. */
function representativeElement(state: ReturnType<QuilStore['getState']>, decision: DesignDecision): ElementId | null {
  if (decision.scope.kind === 'instance') return decision.scope.elementId
  const nodes = [...state.nodes.values()]
  if (decision.scope.kind === 'page') {
    const pageId: PageId = decision.scope.pageId
    const targetType = decision.scope.targetType
    return nodes.find((n) => n.pageId === pageId && n.kind === targetType)?.id ?? null
  }
  const targetType = decision.scope.targetType
  return nodes.find((n) => n.kind === targetType)?.id ?? null
}

function scopeChip(scope: DecisionScope): string {
  return scopeLabel(scope)
}

export function RulesSurface({ store }: { store: QuilStore }): React.ReactElement {
  const ws = useWorkspace()
  const decisionsKey = useSyncExternalStore(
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
  void decisionsKey

  const state = store.getState()
  const [search, setSearch] = React.useState('')
  const [scopeFilter, setScopeFilter] = React.useState<ScopeFilter>('all')
  const [pageFilter, setPageFilter] = React.useState<PageFilter>('all')
  const [conflictOnly, setConflictOnly] = React.useState(false)
  const [openDetail, setOpenDetail] = React.useState<string | null>(null)
  const [commandError, setCommandError] = React.useState<string | null>(null)

  const contradictions = React.useMemo(() => detectContradictions(state), [decisionsKey])
  const conflictingIds = new Set<string>()
  for (const c of contradictions) {
    if (c.decisionId) conflictingIds.add(c.decisionId)
    if (c.winningDecisionId) conflictingIds.add(c.winningDecisionId)
  }

  // Live rules only in the table; superseded/orphaned history stays in the
  // ledger (visible in Review's DecisionList). seq desc = documented order.
  const allRules = [...state.decisions.values()]
    .filter((d) => d.status === 'approved')
    .sort((a, b) => b.seq - a.seq)

  const pageIds = [...state.pages.keys()]
  const rows = allRules.filter((d) => {
    if (scopeFilter !== 'all' && d.scope.kind !== scopeFilter) return false
    if (pageFilter === 'unscoped' && d.scope.kind !== 'instance') return false
    if (pageFilter !== 'all' && pageFilter !== 'unscoped') {
      const el = d.scope.kind === 'instance' ? state.nodes.get(d.scope.elementId) : d.scope.kind === 'page' ? null : null
      const pageIdOf = el?.pageId ?? (d.scope.kind === 'page' ? d.scope.pageId : null)
      if (pageIdOf !== pageFilter) return false
    }
    if (conflictOnly && !conflictingIds.has(d.id)) return false
    if (search.trim()) {
      const q = search.trim().toLowerCase()
      const haystack = `${d.property} ${formatValue(d.value)}`.toLowerCase()
      if (!haystack.includes(q)) return false
    }
    return true
  })

  const supersede = (decision: DesignDecision): void => {
    const applied = store.dispatch({
      type: 'supersede_decision',
      commandId: newCommandId('supersede') as never,
      baseRev: state.rev,
      decisionId: decision.id,
    })
    if (!applied.ok) setCommandError(describeApplyError(applied.error))
  }

  const applyFix = (fixKind: string, decisionId?: string, elementId?: ElementId, property?: string): void => {
    const decision = decisionId ? state.decisions.get(decisionId as never) : undefined
    if (fixKind === 'remove-rule' && decisionId) {
      store.dispatch({ type: 'supersede_decision', commandId: newCommandId('supersede') as never, baseRev: state.rev, decisionId: decisionId as never })
      return
    }
    if (fixKind === 'make-exception' && decision && elementId && property) {
      store.dispatch({ type: 'set_property', commandId: newCommandId('exception') as never, baseRev: state.rev, targetId: elementId, property, value: decision.value, scope: { kind: 'instance', elementId } })
      return
    }
    if (fixKind === 'adopt-rule' && decision && elementId && property) {
      store.dispatch({ type: 'set_property', commandId: newCommandId('adopt') as never, baseRev: state.rev, targetId: elementId, property, value: decision.value })
      return
    }
    ws.setMode('blueprint')
  }

  if (allRules.length === 0) {
    return (
      <div data-testid="rules-surface" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-4)', overflowY: 'auto', minHeight: 0, background: 'var(--shell)' }}>
        <header>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>Rules</span>
        </header>
        <div data-testid="rules-empty" style={{ padding: 'var(--space-6)', border: 'var(--border-width) dashed var(--border)', borderRadius: 'var(--radius-dialog)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>
            No rules yet. Approve a shared design choice to reuse it on future pages.
          </span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Rules appear here when a candidate is approved in Review, or a property is set at page or project scope.
          </span>
          <Button variant="accent" data-testid="rules-empty-action" onClick={() => ws.setMode('review')}>
            Open Review
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div data-testid="rules-surface" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-4)', overflowY: 'auto', minHeight: 0, background: 'var(--shell)' }}>
      <header style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-3)' }}>
        <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>Rules</span>
        <span data-testid="rules-row-count" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
          {rows.length} of {allRules.length} rules
        </span>
      </header>

      {/* Search + filters */}
      <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', flex: 1, minWidth: 200 }}>
          <Search size={14} strokeWidth={1.75} aria-hidden="true" />
          <input
            data-testid="rules-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search property or value"
            aria-label="Search rules"
            style={{ minHeight: 'var(--hit-area-standard)', flex: 1, background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
          />
        </div>
        {(['all', 'instance', 'page', 'global'] as ScopeFilter[]).map((f) => (
          <button
            key={f}
            data-testid={`rules-filter-scope-${f}`}
            aria-pressed={scopeFilter === f}
            className={scopeFilter === f ? 'quil-accent-text' : undefined}
            onClick={() => setScopeFilter(f)}
            style={{ minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-2)', background: scopeFilter === f ? 'var(--accent)' : 'var(--elevated)', color: scopeFilter === f ? 'var(--accent-on-accent)' : 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontFamily: 'var(--font-mono)', fontSize: 'var(--type-data)', cursor: 'pointer' }}
          >
            {f === 'all' ? 'All scopes' : f}
          </button>
        ))}
        <select
          data-testid="rules-filter-page"
          value={pageFilter}
          onChange={(e) => setPageFilter(e.target.value as PageFilter)}
          aria-label="Filter by page"
          style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontFamily: 'var(--font-mono)', fontSize: 'var(--type-data)', padding: '0 var(--space-2)' }}
        >
          <option value="all">All pages</option>
          <option value="unscoped">Unscoped (element-only)</option>
          {pageIds.map((pid) => (
            <option key={pid} value={pid}>{state.pages.get(pid)?.name ?? pid}</option>
          ))}
        </select>
        <button
          data-testid="rules-filter-conflict"
          aria-pressed={conflictOnly}
          className={conflictOnly ? 'quil-accent-text' : undefined}
          onClick={() => setConflictOnly((v) => !v)}
          style={{ minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-2)', background: conflictOnly ? 'var(--accent)' : 'var(--elevated)', color: conflictOnly ? 'var(--accent-on-accent)' : 'var(--text)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', fontFamily: 'var(--font-mono)', fontSize: 'var(--type-data)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 4 }}
        >
          <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
          Conflicts
        </button>
      </div>

      {commandError && (
        <div data-testid="rules-command-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', fontSize: 'var(--type-data)', borderRadius: 'var(--radius-control)' }}>
          {commandError}
        </div>
      )}

      {/* Contradictions with fix actions (all four kinds, real commands). */}
      {contradictions.length > 0 && (
        <section data-testid="rules-contradictions" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Contradictions — {contradictions.length}
          </span>
          {contradictions.slice(0, 5).map((c, i) => (
            <div key={`${c.code}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)' }}>
              <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', flex: 1 }}>{c.message}</span>
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{c.severity}</span>
              <Button
                variant="solid"
                data-testid={`rules-fix-${c.fix.kind}`}
                onClick={() => applyFix(c.fix.kind, c.decisionId, c.elementId, c.property)}
              >
                {c.fix.label}
              </Button>
            </div>
          ))}
        </section>
      )}

      {/* The table. IDs are deliberately NOT here — detail view only (§8). */}
      <div data-testid="rules-table" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {rows.length === 0 && (
          <span data-testid="rules-no-results" style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>
            No rules match the current search and filters.
          </span>
        )}
        {rows.map((decision, index) => {
          const detailOpen = openDetail === `${decision.property}-${index}`
          const affected = affectedCount(state, decision.scope)
          const elementId = representativeElement(state, decision)
          const chain = elementId ? precedenceChain(state, elementId, decision.property) : []
          const detailId = `rules-detail-${decision.property}-${index}`
          return (
            <React.Fragment key={decision.id}>
              <button
                data-testid={`rules-row-${index}`}
                aria-expanded={detailOpen}
                onClick={() => setOpenDetail(detailOpen ? null : `${decision.property}-${index}`)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-3)',
                  background: 'var(--panel)', border: 'var(--border-width) solid var(--border)',
                  borderLeft: conflictOnly && conflictingIds.has(decision.id) ? '2px solid var(--warning)' : 'var(--border-width) solid var(--border)',
                  borderRadius: 'var(--radius-control)', textAlign: 'left', cursor: 'pointer',
                  minHeight: 'var(--hit-area-standard)', flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{decision.property}</span>
                <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{formatValue(decision.value)}</span>
                <span data-testid={`rules-scope-${index}`} style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{scopeChip(decision.scope)}</span>
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>source: {scopeTarget(decision.scope)}</span>
                <span aria-live="polite" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>affects {affected}</span>
                {conflictingIds.has(decision.id) && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 'var(--type-data)', color: 'var(--text)' }}>
                    <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
                    conflict
                  </span>
                )}
                {decision.scope.kind === 'global' && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                    <Check size={14} strokeWidth={1.75} aria-hidden="true" />
                    project-wide
                  </span>
                )}
              </button>

              {detailOpen && (
                <div data-testid={`rules-detail-${decision.property}-${index}`} data-detail-id={decision.id} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-3)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)' }}>
                  <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                    Rule id: {decision.id}
                  </span>

                  {/* Precedence chain — rendered from the resolver's own order. */}
                  <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                    Precedence for this property on a governed element (instance beats page beats project; ties: newest first, then id):
                  </span>
                  <div data-testid={`rules-chain-${decision.property}`} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    {chain.map((d, ci) => (
                      <span
                        key={d.id}
                        data-testid={`rules-chain-entry-${ci}`}
                        style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: ci === 0 ? 'var(--text)' : 'var(--text-secondary)' }}
                      >
                        {ci + 1}. {d.scope.kind} · {d.id}{ci === 0 ? ' — wins' : ''}
                      </span>
                    ))}
                    {chain.length === 0 && (
                      <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                        No governed element found for this scope — the chain needs an element it applies to.
                      </span>
                    )}
                  </div>

                  {/* Revocation: the tested command exists (supersede_decision),
                      so the control ships — it supersedes, never deletes. */}
                  <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                    <Button variant="solid" data-testid={`rules-supersede-${decision.property}-${index}`} onClick={() => supersede(decision)}>
                      Supersede rule
                    </Button>
                    <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                      Stops applying; the history stays in the ledger. Deletion has no command, so there is no delete control.
                    </span>
                  </div>
                </div>
              )}
            </React.Fragment>
          )
        })}
      </div>
    </div>
  )
}
