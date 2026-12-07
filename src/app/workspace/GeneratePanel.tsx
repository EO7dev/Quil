// src/app/workspace/GeneratePanel.tsx
// Generate tab (Region B) — target chip, prompt box, variant tray.
//
// The user picks a target element (the frame or button the blueprint names),
// optionally types an instruction, and generates. Candidates come from the
// variant module through src/app/provider-config.ts — mock offline, the real
// LLM adapter when a key + endpoint are configured — and are capped at three
// by the response schema itself.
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
import { buildVariantContext, affectedCount, formatValue } from '../../core'
import { applicableDecisions } from '../../core/decisions/resolver'
import { X } from 'lucide-react'
import type { CandidateId, CandidateOutcome, ElementId, NodeKind, PageId, ProjectState } from '../../core'
import type { QuilStore } from '../../engine/store'
import { newCommandId } from '../../engine/command-id'
import { resolveVariantProvider } from '../../engine/ai/provider-config'
import { Button } from '../../ui/primitives/Button'
import { DecisionDock } from './DecisionDock'
import { useWorkspace, useControllerInstance, type ControllerCandidate } from './controller'
import { describeApplyError } from './apply-messages'

// Candidate shape moved to the controller (ControllerCandidate) in Phase 4 —
// one owner for the candidate preview (contract §1.1).
type ScopeChoice = 'instance' | 'screen' | 'global'

const MAX_INSTRUCTION_CHARS = 280

/** Max time a variant generation request may block before the tab gives up. */
const GENERATION_TIMEOUT_MS = 30000

/** The spec section that owns a target element, if any. */
function sectionKeyForTarget(state: ProjectState, targetId: ElementId): string | null {
  for (const spec of state.pageSpecs.values()) {
    for (const section of spec.sections) {
      const sectionElementId = `sec-${spec.pageId}-${section.key}`
      if (sectionElementId === targetId) return section.key
      if (section.elements.some((element) => element.elementId === targetId)) return section.key
    }
  }
  return null
}

/** Breadcrumb middle segment: the owning section's id (document structure). */
function breadcrumbMiddle(state: ProjectState, target: { id: ElementId; parentId: ElementId | null }): string {
  if (target.parentId) {
    const parent = state.nodes.get(target.parentId)
    if (parent) return parent.id
  }
  const self = state.nodes.get(target.id)
  return self && self.kind === 'section' ? self.id : 'page'
}

/** Element kind → the component definition that can be generated for it. */
function targetDefFor(kind: NodeKind): 'hero' | 'button' | null {
  if (kind === 'section') return 'hero'
  if (kind === 'button') return 'button'
  return null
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
  const [scope, setScope] = React.useState<ScopeChoice>('instance')
  const ws = useWorkspace()
  const controller = useControllerInstance()
  const { candidates, activeId } = ws.candidatePreview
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
  // stays disabled. Never falls back to the mock (SCR-003).
  const providerConfigured = React.useMemo(() => resolveVariantProvider() !== null, [revKey])

  // Generation targets on this screen: sections and buttons (the two component
  // definitions that exist), newest first.
  const targets = React.useMemo(() => {
    if (!page) return []
    const ids: ElementId[] = []
    for (const sectionId of page.sectionIds) {
      ids.push(sectionId)
      const section = store.getState().nodes.get(sectionId)
      if (section) ids.push(...section.childIds)
    }
    return ids.filter((id) => {
      const node = store.getState().nodes.get(id)
      return node !== undefined && targetDefFor(node.kind) !== null
    })
  }, [page])

  const target = targetId ? store.getState().nodes.get(targetId) : undefined
  const targetDef = target ? targetDefFor(target.kind) : null
  const stale = candidates.filter((c) => {
    const node = store.getState().nodes.get(c.targetId)
    return node === undefined || c.baseRev !== node.rev
  }).length

  /** Persist a frame's generation status (pending → generating → needs-approval → approved). */
  const setFrameStatus = (sectionKey: string, status: 'generating' | 'needs-approval' | 'approved'): void => {
    if (!pageId) return
    const spec = store.getState().pageSpecs.get(pageId)
    if (!spec) return
    store.dispatch({
      type: 'edit_page_spec',
      commandId: newCommandId('frame-status') as never,
      baseRev: store.getState().rev,
      pageId,
      baseSpecVersion: spec.version,
      ops: [{ op: 'update_section', key: sectionKey, patch: { status } }],
    })
  }

  const recordOutcome = (candidate: ControllerCandidate, outcome: CandidateOutcome): void => {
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
      outcome,
    })
  }

  const generate = async (): Promise<void> => {
    if (!target || !targetDef) return
    setError(null)
    ws.setRequestState({ status: 'running', error: null })
    try {
      const sectionKey = sectionKeyForTarget(store.getState(), target.id)
      if (sectionKey) setFrameStatus(sectionKey, 'generating')

      // History: earlier proposals for this target, so a regenerate can avoid
      // repeating what was already rejected.
      const history = store.getState().candidateTrail
        .filter((entry) => entry.targetId === target.id && entry.outcome !== 'approved')
        .slice(-5)
        .map((entry) => ({ componentDefId: entry.componentDefId, props: entry.props }))

      const contextResult = buildVariantContext(store.getState(), target.id, targetDef, history)
      if (!contextResult.ok) {
        setError(contextResult.error.message)
        return
      }

      const abortController = new AbortController()
      abortRef.current = abortController
      const abortTimer = setTimeout(() => abortController.abort(), GENERATION_TIMEOUT_MS)

      // No model connected: surface the Connect-a-model state — never a
      // silent mock fallback (SCR-003).
      const provider = resolveVariantProvider()
      if (!provider) {
        clearTimeout(abortTimer)
        abortRef.current = null
        setError('Connect a model in Settings — generation needs a real provider. The offline mock never runs silently.')
        return
      }

      try {
        const output = await provider.proposeVariants({
          context: contextResult.context,
          instruction: instruction.trim() ? instruction.trim() : null,
          signal: abortController.signal,
        })

        const mapped: ControllerCandidate[] = output.candidates.map((candidate, index) => ({
          id: `cand-${target.id}-${store.getState().rev}-${index}` as CandidateId,
          componentDefId: candidate.componentDefId,
          props: candidate.props,
          explanation: candidate.explanation,
          uses: candidate.uses,
          deviatesFrom: candidate.deviatesFrom,
          // The element's rev, not the document's: record_candidate bumps the
          // document rev itself, which would make every fresh candidate stale.
          baseRev: target.rev,
          targetId: target.id,
        }))

        // Fail closed: zero candidates is a legitimate "no valid proposal", not
        // an error the user must act on.
        for (const candidate of mapped) recordOutcome(candidate, 'proposed')
        setCandidates(() => mapped)
        setActiveId(mapped[0]?.id ?? null)
        if (sectionKey && mapped.length > 0) setFrameStatus(sectionKey, 'needs-approval')
        // Terminal success state: honest empty when the provider returned no
        // valid proposal (not an error the user must act on).
        ws.setRequestState({ status: mapped.length > 0 ? 'idle' : 'empty', error: null })
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          setError('Cancelled — the request was stopped. Generate alternatives to retry.')
        } else {
          setError(
            err instanceof Error
              ? `${err.message} — check the provider key in Settings and retry.`
              : 'Generation failed — check the provider key in Settings and retry.'
          )
        }
      } finally {
        clearTimeout(abortTimer)
        abortRef.current = null
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} — check the provider key in Settings and retry.`
          : 'Generation failed — check the provider key in Settings and retry.'
      )
    }
  }

  const approve = async (candidateId: string): Promise<void> => {
    const candidate = candidates.find((c) => c.id === candidateId)
    if (!candidate || !target) return
    setError(null)
    ws.setRequestState({ status: 'running', error: null })
    {
      const scopeFor = (): Record<string, unknown> => {
        if (scope === 'global') return { kind: 'global', targetType: target.kind }
        if (scope === 'screen') return { kind: 'page', pageId: target.pageId, targetType: target.kind }
        return { kind: 'instance', elementId: target.id }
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
        setError(describeApplyError(applied.error))
        return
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
        deviatesFrom: candidate.deviatesFrom,
        outcome: 'approved',
      })

      setCandidates((current) => current.filter((c) => c.id !== candidateId))
      setActiveId(null)
      const sectionKey = sectionKeyForTarget(store.getState(), candidate.targetId)
      if (sectionKey) setFrameStatus(sectionKey, 'approved')
      ws.setRequestState({ status: 'idle', error: null })
    }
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
            Variant generation needs a real AI provider. Add your Anthropic or OpenAI-compatible key in Settings — the offline mock never runs silently.
          </span>
          <Link to="/settings" style={{ alignSelf: 'flex-start', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)', cursor: 'pointer' }}>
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

      {/* Scope row — the approval scope, defaulting to this element. */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'center' }}>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>Apply as</span>
        {(['instance', 'screen', 'global'] as ScopeChoice[]).map((choice) => (
          <button
            key={choice}
            data-testid={`generate-scope-${choice}`}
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
          name: `${candidate.componentDefId} variant`,
          preview: candidate.explanation,
          active: activeId === candidate.id,
          stale: (() => { const node = store.getState().nodes.get(candidate.targetId); return node === undefined || candidate.baseRev !== node.rev })(),
        }))}
        activeVariantId={activeId}
        onPreview={(id) => setActiveId(id as CandidateId)}
        onApprove={(id) => void approve(id)}
        onReject={(id) => {
          const candidate = candidates.find((c) => c.id === id)
          if (candidate) recordOutcome(candidate, 'rejected')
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