// Generate tab (Region B) — target chip, prompt box, variant tray.
//
// The user picks a target element (a section or any blueprint element),
// optionally types an instruction, and generates. Candidates come from
// resolveVariantProvider (src/engine/ai/provider-config.ts) — the real BYOK
// adapter when a key + endpoint are stored, null when not — and are capped at
// three by the response schema itself. When the resolver returns null the
// panel shows the Connect-a-model state; there is no mock and no offline
// fallback (SCR-003 revised).
//
// Every proposal is recorded in the candidate trail via `record_candidate`
// (what was proposed, for which target, the revision it was computed from, and
// what the user did with it), so the trail survives reloads. Approval is a
// separate `apply_candidate` command at the chosen scope — recording never
// approves, and approving never fabricates a proposal.
//
// Stale is computed, not decorative: a candidate whose baseRev is behind the
// document cannot be approved (the bus rejects it), so the tray offers
// Rebase-or-Regenerate instead.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import { affectedCount, formatValue, generationTarget } from '../../core'
import { applicableDecisions } from '../../core/decisions/resolver'
import type { CandidateId, CandidateOutcome, ElementId, PageId, ProjectState } from '../../core'
import {
  approveCandidate,
  newCommandId,
  proposeCandidates,
  resolveVariantProvider,
  type QuilStore,
} from '../../engine'
import { Button } from '../../ui/primitives/Button'
import { DecisionDock } from './DecisionDock'
import { useWorkspace, useControllerInstance, type ControllerCandidate } from './controller'
import { providerMessage } from './provider-message'
import { describeApplyError } from './apply-messages'

// Candidate shape moved to the controller (ControllerCandidate) in Phase 4 —
// one owner for the candidate preview (contract §1.1).
type ScopeChoice = 'instance' | 'screen' | 'global'

const MAX_INSTRUCTION_CHARS = 280

/** Breadcrumb middle segment: the owning section's id (document structure). */
function breadcrumbMiddle(state: ProjectState, target: { id: ElementId; parentId: ElementId | null }): string {
  if (target.parentId) {
    const parent = state.nodes.get(target.parentId)
    if (parent) return parent.id
  }
  const self = state.nodes.get(target.id)
  return self && self.kind === 'section' ? self.id : 'page'
}

export function GeneratePanel({
  store,
  pageId,
  targetId,
  onTargetChange,
}: {
  store: QuilStore
  pageId: PageId | null
  targetId: ElementId | null
  onTargetChange: (id: ElementId | null) => void
}): React.ReactElement {
  const revKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => s.rev, cb),
    () => store.getState().rev
  )
  void revKey // forces re-render when the document rev changes

  // Composer draft stays local (contract §1.1: per-composer, survives tab
  // switches); candidate preview + request state live in the controller.
  // Per-target draft: each target keeps its own instruction while switching.
  const [drafts, setDrafts] = React.useState<Record<string, string>>({})
  const instruction = targetId ? drafts[targetId] ?? '' : ''
  const setInstruction = (value: string): void => {
    if (!targetId) return
    setDrafts((current) => ({ ...current, [targetId]: value }))
  }
  // Real cancel: the in-flight provider request is aborted through this ref.
  const abortRef = React.useRef<AbortController | null>(null)
  const [layoutOnly, setLayoutOnly] = React.useState(false)
  const [selectedScope, setScope] = React.useState<ScopeChoice>('instance')
  const ws = useWorkspace()
  const controller = useControllerInstance()
  const { activeId } = ws.candidatePreview
  const candidates = ws.candidatePreview.candidates.filter(c => c.targetId === targetId)
  const busy = ws.requestState.status === 'running'
  const error = ws.requestState.error
  // Preview writes read the LATEST controller state (not the render closure —
  // the async generate flow outlives the render that started it).
  const setCandidates = (update: (current: ControllerCandidate[]) => ControllerCandidate[]): void => {
    const current = controller.getState().candidatePreview
    controller.setCandidatePreview({ candidates: update(current.candidates), activeId: current.activeId })
  }
  const setActiveId = (id: CandidateId | null): void => {
    const current = controller.getState().candidatePreview
    controller.setCandidatePreview({ candidates: current.candidates, activeId: id })
  }
  const setError = (message: string | null): void => {
    // Terminal error state — never overwritten by a cleanup path.
    ws.setRequestState({ status: message ? 'error' : 'idle', error: message })
  }

  const page = pageId ? store.getState().pages.get(pageId) : undefined

  // Model connection state for this session. Null when no full BYOK config is
  // stored — the panel then shows the Connect-a-model state and the run button
  // stays disabled. Never falls back to anything else (SCR-003 revised).
  const providerConfigured = React.useMemo(() => resolveVariantProvider() !== null, [revKey])

  // Include nested children inside cards, in document order.
  const targets = React.useMemo(() => {
    const ids = new Set<ElementId>()
    const visit = (id: ElementId) => {
      const node = store.getState().nodes.get(id)
      if (!node || ids.has(id)) return
      ids.add(id)
      node.childIds.forEach(visit)
    }
    page?.sectionIds.forEach(visit)
    return [...ids]
  }, [page, store, revKey])

  const target = targetId && targets.includes(targetId) ? store.getState().nodes.get(targetId) : undefined
  const targetDef = target ? generationTarget(store.getState(), target.id) : null
  const section = target?.kind === 'section'
  const scope = section ? 'instance' : selectedScope
  const stale = candidates.filter((c) => {
    const node = store.getState().nodes.get(c.targetId)
    return node === undefined || c.baseRev !== node.rev
  }).length

  React.useLayoutEffect(() => () => {
    const pending = abortRef.current
    if (!pending) return
    abortRef.current = null
    pending.abort()
    controller.getState().setRequestState({ status: 'idle', error: null })
  }, [controller, store, pageId, targetId])

  const recordOutcome = (candidate: ControllerCandidate, outcome: CandidateOutcome): boolean => {
    const result = store.dispatch({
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
      outcome,
    })
    setError(result.ok ? null : describeApplyError(result.error))
    return result.ok
  }

  const generate = async (): Promise<void> => {
    if (!target || !targetDef || abortRef.current) return
    const provider = resolveVariantProvider()
    if (!provider) {
      setError('Connect a model in Settings to generate alternatives.')
      return
    }
    const request = new AbortController()
    abortRef.current = request
    ws.setRequestState({ status: 'running', error: null })
    try {
      const result = await proposeCandidates({
        store, target: { id: target.id, targetType: targetDef, rev: target.rev },
        instruction, layoutOnly: section && layoutOnly, provider, signal: request.signal,
      })
      if (abortRef.current !== request) return
      if (!result.ok) {
        switch (result.error.code) {
          case 'ABORTED':
            setError(request.signal.aborted ? 'Cancelled. Generate alternatives to retry.' : 'Generation timed out. Generate again to retry.')
            return
          case 'PROVIDER_ERROR':
            setError(providerMessage(result.error.cause))
            return
          case 'CONTEXT_INVALID':
            setError(result.error.message)
            return
          default: {
            const never: never = result.error
            return never
          }
        }
      }
      const mapped = result.candidates
      controller.setCandidatePreview({ candidates: mapped, activeId: mapped[0]?.id ?? null })
      ws.setRequestState({ status: mapped.length > 0 ? 'idle' : 'empty', error: null })
    } catch {
      if (abortRef.current === request) setError('Could not finish generation. Check the current target and retry.')
    } finally {
      if (abortRef.current === request) abortRef.current = null
    }
  }

  const approve = (candidateId: string): void => {
    const candidate = candidates.find((c) => c.id === candidateId)
    if (!candidate) {
      setError('This alternative is no longer available. Generate again.')
      return
    }
    const result = approveCandidate({ store, candidate, scope })
    if (!result.ok) {
      if (result.error.code === 'CONFLICT_NEEDS_CONFIRMATION') {
        ws.setMode('review')
        return
      }
      setError(describeApplyError(result.error))
      return
    }
    if (!abortRef.current) setError(null)
    setCandidates(current => current.filter(c => c.id !== candidateId))
    setActiveId(null)
  }

  return (
    <div data-testid="generate-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-3)', overflowY: 'auto', minHeight: 0 }}>
      <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-label)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
          Build
        </span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
          {candidates.length}/3
        </span>
      </header>

      {/* Target breadcrumb: page › section › element, from document structure. */}
      {target && page && (
        <span data-testid="build-breadcrumb" style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text)' }}>
          {page.name} › {breadcrumbMiddle(store.getState(), target)} › {target.kind}
        </span>
      )}

      {/* Constraints in force — approved decisions that apply to this target,
          straight from the resolver. Deterministic, never AI text. */}
      {target && (
        <div data-testid="build-constraints" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>Constraints in force</span>
          {(() => {
            const applicable = applicableDecisions(store.getState(), target)
            if (applicable.length === 0) {
              return <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>No approved rules apply to this target.</span>
            }
            return applicable.slice(0, 5).map((d) => (
              <span key={d.id} style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text)' }}>
                {d.property} = {formatValue(d.value)} · {d.scope.kind} · affects {affectedCount(store.getState(), d.scope)}
              </span>
            ))
          })()}
        </div>
      )}

      {/* DEC-012: page generation does not exist — say so where it would be expected. */}
      <span data-testid="build-page-generation-note" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
        Page generation is unavailable — alternatives target elements and sections only.
      </span>

      {/* No model connected: honest Connect-a-model state, run button disabled. */}
      {!providerConfigured && (
        <div data-testid="connect-model" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-3)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)' }}>
          <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>Connect a model</span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Variant generation needs a real AI provider. Add your Anthropic or OpenAI-compatible key in Settings — nothing runs without one.
          </span>
          <Link to="/settings" state={{ from: '/p/' + store.getState().projectId }} style={{ alignSelf: 'flex-start', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)', cursor: 'pointer' }}>
            <span data-testid="connect-model-settings">Open Settings</span>
          </Link>
        </div>
      )}

      {/* Target chip */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
        {targets.length === 0 && (
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            No frames or buttons on this screen yet. Approve a blueprint first.
          </span>
        )}
        {targets.map((id) => {
          const node = store.getState().nodes.get(id)
          if (!node) return null
          const selected = id === targetId
          return (
            <button
              key={id}
              data-testid={`generate-target-${id}`}
              className={selected ? 'quil-accent-text' : undefined}
              onClick={() => onTargetChange(id)}
              aria-pressed={selected}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-2)',
                background: selected ? 'var(--accent)' : 'var(--elevated)',
                color: selected ? 'var(--accent-on-accent)' : 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--type-data)',
                cursor: 'pointer',
              }}
            >
              {node.kind} · {id.slice(-6)}
            </button>
          )
        })}
      </div>

      {/* Prompt box */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
        <label htmlFor="generate-instruction" style={{ fontSize: 'var(--type-label)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)' }}>
          Instruction (optional)
        </label>
        <input
          id="generate-instruction"
          data-testid="generate-instruction"
          value={instruction}
          onChange={(e) => setInstruction(e.target.value.slice(0, MAX_INSTRUCTION_CHARS))}
          placeholder="e.g. quieter hero, shorter heading"
          style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
        />
      </div>

      {section && <label style={{ fontSize: 'var(--type-body)' }}>
        <input type="checkbox" checked={layoutOnly} disabled={busy}
          onChange={event => { setLayoutOnly(event.target.checked) }} /> Vary layout only
      </label>}
      <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>Approved properties stay locked during generation.</span>
      {/* Scope row — the approval scope, defaulting to this element. */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'center' }}>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>Apply as</span>
        {(['instance', 'screen', 'global'] as ScopeChoice[]).filter(choice => !section || choice === 'instance').map((choice) => (
          <button
            key={choice}
            data-testid={`generate-scope-${choice}`}
            className={scope === choice ? 'quil-accent-text' : undefined}
            onClick={() => setScope(choice)}
            aria-pressed={scope === choice}
            style={{
              minHeight: 'var(--hit-area-standard)',
              padding: '0 var(--space-2)',
              background: scope === choice ? 'var(--accent)' : 'var(--elevated)',
              color: scope === choice ? 'var(--accent-on-accent)' : 'var(--text)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-control)',
              fontFamily: 'var(--font-mono)',
              fontSize: 'var(--type-data)',
              cursor: 'pointer',
            }}
          >
            {choice}
          </button>
        ))}
      </div>

      <Button
        variant="accent"
        data-testid="generate-run"
        onClick={() => void generate()}
        disabled={busy || !target || !targetDef || !providerConfigured}
      >
        {busy ? 'Generating…' : 'Generate alternatives'}
      </Button>
      {busy && (
        <Button variant="solid" data-testid="generate-cancel" onClick={() => abortRef.current?.abort()} title="Stop the in-flight request">
          Cancel
        </Button>
      )}
      <span data-testid="generate-request-state" aria-live="polite" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
        {busy
          ? 'Generating alternatives…'
          : ws.requestState.status === 'empty'
            ? 'No valid proposals — adjust the instruction and generate again.'
            : error
              ? error
              : 'Idle — select a target and generate alternatives.'}
      </span>

      {error && (
        <div data-testid="generate-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', fontSize: 'var(--type-data)', borderRadius: 'var(--radius-control)' }}>
          {error}
        </div>
      )}

      {stale > 0 && (
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--warning)' }}>
          {stale} candidate{stale !== 1 ? 's' : ''} predate the current document — regenerate to rebase.
        </span>
      )}

      <DecisionDock
        variants={candidates.map((candidate) => ({
          id: candidate.id,
          name: `${candidate.componentDefId} variant · ${candidate.targetId}`,
          preview: candidate.explanation,
          active: activeId === candidate.id,
          stale: (() => { const node = store.getState().nodes.get(candidate.targetId); return node === undefined || candidate.baseRev !== node.rev })(),
        }))}
        activeVariantId={activeId}
        onPreview={(id) => setActiveId(id as CandidateId)}
        onApprove={approve}
        onReject={(id) => {
          const candidate = candidates.find((c) => c.id === id)
          if (!candidate) {
            setError('This alternative is no longer available. Generate again.')
            return
          }
          if (!recordOutcome(candidate, 'rejected')) return
          setCandidates((current) => current.filter((c) => c.id !== id))
        }}
        onRegenerate={() => void generate()}
        onRebase={() => void generate()}
      />

      {/* The trail, read straight from state — what was proposed and what became of it. */}
      {store.getState().candidateTrail.length > 0 && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
            Trail · {store.getState().candidateTrail.length}
          </span>
          {[...store.getState().candidateTrail].reverse().slice(0, 8).map((entry) => (
            <div key={entry.id} style={{ display: 'flex', gap: 'var(--space-2)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: entry.outcome === 'approved' ? 'var(--success)' : 'var(--text-secondary)' }}>
              <span>{entry.outcome}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.componentDefId}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
