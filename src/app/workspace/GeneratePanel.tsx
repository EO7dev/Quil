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
import { buildVariantContext } from '../../core'
import type { CandidateId, CandidateOutcome, ElementId, NodeKind, PageId, ProjectState } from '../../core'
import type { QuilStore } from '../store'
import { newCommandId } from '../command-id'
import { resolveVariantProvider } from '../provider-config'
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
  const [instruction, setInstruction] = React.useState('')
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
      const abortTimer = setTimeout(() => abortController.abort(), GENERATION_TIMEOUT_MS)

      try {
        const output = await resolveVariantProvider().proposeVariants({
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
        setError(
          err instanceof Error
            ? `${err.message} — check the provider key in Settings and retry.`
            : 'Generation failed — check the provider key in Settings and retry.'
        )
      } finally {
        clearTimeout(abortTimer)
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
        <span style={{ fontSize: 'var(--type-label)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
          Generate
        </span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
          {candidates.length}/3
        </span>
      </header>

      {/* Target chip */}
      <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
        {targets.length === 0 && (
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>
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
        <label htmlFor="generate-instruction" style={{ fontSize: 'var(--type-label)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)' }}>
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
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Apply as</span>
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
        disabled={busy || !target || !targetDef}
      >
        {busy ? 'Generating…' : candidates.length > 0 ? 'Regenerate' : 'Generate'}
      </Button>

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
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
            Trail · {store.getState().candidateTrail.length}
          </span>
          {[...store.getState().candidateTrail].reverse().slice(0, 8).map((entry) => (
            <div key={entry.id} style={{ display: 'flex', gap: 'var(--space-2)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: entry.outcome === 'approved' ? 'var(--success)' : 'var(--text-muted)' }}>
              <span>{entry.outcome}</span>
              <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{entry.componentDefId}</span>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}