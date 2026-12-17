// src/app/intake-flow/SpecFlow.tsx
// Page picker → round-2 dynamic questions → editable page spec → approve →
// generation dock (max 3 variants). Lives in the AI rail (Panel B).
//
// Round-2 questions are per-page (purpose, visitorIntent, primaryAction + more),
// never repeated once stated. Approved specs are stored via the command bus
// (set_page_spec / approve_page_spec / instantiate_spec_skeleton), and variants
// are proposed by the variant module, validated against ComponentDefs, and
// resolved as scoped decisions — never patching base props directly.
//
// SCR-003 revised: the component renders at all only when both BYOK resolvers
// return a real provider; a provider failure mid-flow surfaces with Retry —
// nothing continues on a fallback question and nothing runs without a model.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import type { PageId, ProjectState } from '../../core'
import { type PageSpec } from '../../core/specs'
import { type SlotValue } from '../../core/intake-schema'
import {
  approveCandidate, proposeCandidates, type VariantCandidate,
  buildPageSpecFromSuggestion,
  createIntakeSession,
  newCommandId,
  QuilStore,
  resolveIntakeProvider,
  resolveVariantProvider,
  runIntakeTurn,
  type VariantProvider,
} from '../../engine'
import { providerMessage } from '../workspace/provider-message'
import { describeApplyError } from '../workspace/apply-messages'
import { generationTarget } from '../../core/generation'
import { BlueprintEditor } from '../workspace/BlueprintEditor'
import { DecisionDock } from '../workspace/DecisionDock'
import { Button } from '../../ui/primitives/Button'
import { Card } from '../../ui/primitives/Card'

type SpecStage = 'pick-page' | 'questions' | 'spec' | 'variants' | 'done'

interface BlueprintEl {
  id: string
  kind: string
  label: string
  sectionKey: string
  sectionPurpose: string
  required: boolean
}

interface SpecFlowProps {
  store: QuilStore
}

export function SpecFlow({ store }: SpecFlowProps): React.ReactElement {
  // Narrow slice (TST-028): revision-triggered re-render, primitive compare.
  const rev = useSyncExternalStore<number>(
    (cb) => store.subscribeSlice((s) => s.rev, cb),
    () => store.getState().rev
  )
  const state = useSyncExternalStore<ProjectState>(
    (cb) => store.subscribeSlice((s) => (s.rev === rev ? s : s), cb),
    () => store.getSnapshot()
  )

  const [stage, setStage] = React.useState<SpecStage>('pick-page')
  const [selectedPageId, setSelectedPageId] = React.useState<PageId | null>(null)
  const [pageAnswers, setPageAnswers] = React.useState<Map<string, SlotValue>>(new Map())
  const [pageComplete, setPageComplete] = React.useState(false)
  const [providerError, setProviderError] = React.useState<string | null>(null)
  const draftRevision = React.useRef<number | null>(null)
  const [suggestedSpec, setSuggestedSpec] = React.useState<PageSpec | null>(null)
  const [specDraft, setSpecDraft] = React.useState<BlueprintEl[]>([])
  const [variants, setVariants] = React.useState<Array<VariantCandidate & { name: string }>>([])
  const [activeVariant, setActiveVariant] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [pageIntakeSession, setPageIntakeSession] = React.useState<ReturnType<typeof createIntakeSession> | null>(null)
  // Answer input lives at the top level: use inside a conditional render
  // branch would break hook order and unmount the whole app.
  const [pageAnswerInput, setPageAnswerInput] = React.useState('')
  // Honest provider failure (SCR-003): keep the turn text so Retry re-sends it.
  const lastPageTurn = React.useRef<string>('')
  const request = React.useRef<AbortController | null>(null)
  React.useEffect(() => () => { request.current?.abort() }, [selectedPageId, store])

  const intakeProvider = React.useMemo(resolveIntakeProvider, [])

  const variantProvider = React.useMemo<VariantProvider | null>(resolveVariantProvider, [])

  const pages = React.useMemo(() => [...state.pages.values()], [state])

  // ── Pick a page ─────────────────────────────────────────────────────────

  const handlePickPage = (pageId: PageId): void => {
    setProviderError(null)
    setVariants([])
    setActiveVariant(null)
    setSuggestedSpec(null)
    setSpecDraft([])
    setSelectedPageId(pageId)
    setPageAnswers(new Map())
    setPageComplete(false)

    // Inheritance rule: a page whose spec is already approved inherits the
    // established structure — never re-ask what we already know. Go straight
    // to the generation dock; only un-designed pages get questions.
    const existingSpec = state.pageSpecs.get(pageId)
    const page = state.pages.get(pageId)
    const hasSkeleton = page ? page.sectionIds.some((sid) => state.nodes.has(sid)) : false
    if (existingSpec && existingSpec.status === 'approved' && hasSkeleton) {
      setSuggestedSpec(existingSpec)
      setStage('variants')
      return
    }

    setStage('questions')
    setPageIntakeSession(createIntakeSession())
  }

  // ── Round-2 questions (page scope) ────────────────────────────────────

  const handlePageTurn = async (userTurn: string): Promise<void> => {
    const pageId = selectedPageId
    // Defensive: the render guard shows Connect-a-model when unconfigured, but
    // a late turn must never dereference a null provider.
    if (!pageId || !pageIntakeSession || !intakeProvider) return
    setProviderError(null)
    // Keep the turn text so Retry re-sends the exact message that failed.
    lastPageTurn.current = userTurn

    if (saving) return
    setSaving(true)
    const outcome = await runIntakeTurn({
      session: pageIntakeSession,
      userTurn,
      provider: intakeProvider,
      store,
      scope: { kind: 'page', pageId },
    }).catch(() => null).finally(() => { setSaving(false) })
    if (!outcome) {
      setProviderError('Could not process the answer. Check your connection and retry.')
      return
    }
    if (outcome.kind === 'provider-throw') {
      setProviderError(providerMessage(outcome.error))
      return
    }
    if (outcome.kind === 'provider-failure') {
      // A real provider failed mid-question: surface it, change nothing, let
      // the user Retry — never continue on the fallback question (SCR-003
      // revised).
      setProviderError('The provider could not complete this question. Check your answers and retry.')
      return
    }
    if (outcome.kind !== 'advanced') return

    if (outcome.commandError) {
      setProviderError('Could not save this answer. Check editing access and retry.')
      return
    }
    setPageIntakeSession(outcome.session)
    setPageAnswers(outcome.session.slots)
    setPageComplete(outcome.session.complete)

    if (outcome.done) {
      setStage('spec')
      await suggestSpec(outcome.session.slots)
    }
  }

  const suggestSpec = async (slots = pageAnswers): Promise<void> => {
    const pageId = selectedPageId
    const snapshot = store.getState()
    const page = pageId && snapshot.pages.get(pageId)
    if (!pageId || !page || !intakeProvider) {
      setProviderError('Select an existing page and connect a model before retrying.')
      return
    }
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setSaving(true)
    setProviderError(null)
    const timer = setTimeout(() => {
      if (request.current !== controller) return
      controller.abort()
      request.current = null
      setSaving(false)
      setProviderError('Blueprint generation timed out. Retry the request.')
    }, 45000)
    try {
      const answers: Record<string, string> = {}
      for (const [k, v] of slots) {
        if (v.value !== undefined) answers[k] = typeof v.value === 'string' ? v.value : JSON.stringify(v.value)
      }
      const suggested = await intakeProvider.generatePageSpec(
        { brief: snapshot.brief, answers, pageName: page.name }, controller.signal)
      if (controller.signal.aborted) return
      if (store.getState().rev !== snapshot.rev) {
        setProviderError('Project changed during generation. Retry to use the latest version.')
        return
      }
      const built = buildPageSpecFromSuggestion({
        suggested,
        pageId,
        pageName: page.name,
        intakeRev: snapshot.intakeRev,
      })
      if (!built.ok) {
        setProviderError('The proposed blueprint is invalid. Retry to generate a new one.')
        return
      }
      draftRevision.current = snapshot.rev
      setSuggestedSpec(built.spec)
      setSpecDraft(
        built.spec.sections.flatMap((section) =>
          section.elements.map((el) => ({
            id: el.key,
            kind: el.kind,
            label: el.purpose || el.kind,
            sectionKey: section.key,
            sectionPurpose: section.purpose,
            required: el.required,
          }))
        )
      )
    } catch (error) {
      if (!controller.signal.aborted) setProviderError(providerMessage(error))
    } finally {
      clearTimeout(timer)
      if (request.current === controller) {
        request.current = null
        setSaving(false)
      }
    }
  }

  // ── Edit page spec ────────────────────────────────────────────────────

  const handleApproveSpec = (): void => {
    if (!selectedPageId || !suggestedSpec || saving) {
      setProviderError('Wait for a valid blueprint before approving.')
      return
    }
    const snapshot = store.getState()
    if (snapshot.rev !== draftRevision.current) {
      setProviderError('Project changed since this draft was generated. Retry to refresh the blueprint.')
      setSuggestedSpec(null)
      return
    }
    const pageId = selectedPageId
    const sections = suggestedSpec.sections.map(section => ({
      ...section,
      elements: specDraft.filter(el => el.sectionKey === section.key).map(el => ({
        key: el.id, kind: el.kind, purpose: el.label, required: el.required,
      })),
    }))
    // Approval reconciles the skeleton itself. One failed subcommand must roll
    // back the draft as well as the approval.
    const applied = store.dispatch({
      type: 'batch', commandId: newCommandId('blueprint'),
      commands: [
        { type: 'set_page_spec', commandId: newCommandId('set-spec'), baseRev: snapshot.rev,
          pageId, spec: { ...suggestedSpec, sections } },
        { type: 'approve_page_spec', commandId: newCommandId('approve-spec'), baseRev: snapshot.rev,
          pageId, baseSpecVersion: (snapshot.pageSpecs.get(pageId)?.version ?? 0) + 1 },
      ],
    })
    if (!applied.ok) {
      setProviderError(describeApplyError(applied.error))
      return
    }
    setProviderError(null)
    setStage('variants')
  }

  // ── Generation dock (max 3 variants) ──────────────────────────────────

  const handleGenerate = async (): Promise<void> => {
    const pageId = selectedPageId
    if (!pageId) {
      setProviderError('Select a page before generating alternatives.')
      return
    }

    const snapshot = store.getState()
    const frames = snapshot.pages.get(pageId)?.sectionIds ?? []
    const id = frames.find(frame => generationTarget(snapshot, frame) === 'hero') ?? frames[0]
    const node = id && snapshot.nodes.get(id)
    const targetType = id && generationTarget(snapshot, id)
    if (!node || !targetType || !variantProvider) {
      setProviderError('Approve a blueprint and connect a model before generating.')
      return
    }
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setSaving(true)
    setProviderError(null)
    try {
      const result = await proposeCandidates({ store, provider: variantProvider, instruction: '',
        target: { id: node.id, targetType, rev: node.rev }, signal: controller.signal })
      if (controller.signal.aborted) return
      if (!result.ok) {
        setProviderError(result.error.code === 'CONTEXT_INVALID' ? result.error.message
          : result.error.code === 'PROVIDER_ERROR' ? providerMessage(result.error.cause) : 'Generation timed out. Retry.')
        return
      }
      if (!result.candidates.length) setProviderError('No alternatives returned. Retry generation.')
      setVariants(result.candidates.map((candidate, i) => ({ ...candidate, name: 'Variant ' + (i + 1) })))
      setActiveVariant(result.candidates[0]?.id ?? null)
    } catch {
      if (!controller.signal.aborted) setProviderError('Could not finish generation. Check the target and retry.')
    } finally {
      if (request.current === controller) {
        request.current = null
        setSaving(false)
      }
    }
  }

  const handleRejectVariant = (id: string): void => {
    const entry = variants.find(v => v.id === id)
    if (!entry) {
      setProviderError('Alternative unavailable. Generate again.')
      return
    }
    const outcome = store.dispatch({
      type: 'record_candidate', commandId: newCommandId('reject'), baseRev: store.getState().rev,
      candidateId: entry.id, targetId: entry.targetId, targetRev: entry.baseRev, componentDefId: entry.componentDefId,
      props: entry.props, explanation: entry.explanation, uses: entry.uses, deviatesFrom: entry.deviatesFrom, outcome: 'rejected',
    })
    if (!outcome.ok) {
      setProviderError(describeApplyError(outcome.error))
      return
    }
    setProviderError(null)
    const remaining = variants.filter(v => v.id !== id)
    setVariants(remaining)
    if (id === activeVariant) setActiveVariant(remaining[0]?.id ?? null)
  }

  const handleApproveVariant = (variantId: string): void => {
    const candidate = variants.find(v => v.id === variantId)
    if (!candidate || saving) {
      setProviderError('Select a current alternative after generation finishes.')
      return
    }
    const result = approveCandidate({ store, candidate, scope: 'instance' })
    if (!result.ok) {
      setProviderError(describeApplyError(result.error))
      return
    }
    setVariants([])
    setActiveVariant(null)
    setStage('done')
  }

  // ── Render ────────────────────────────────────────────────────────────

  // No model connected: show the Connect-a-model state instead of the flow —
  // never a silent mock fallback (SCR-003). The intakeProvider/variantProvider
  // memos are null when no full BYOK config is stored for this session.
  if (!intakeProvider || !variantProvider) {
    return (
      <Card padded style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%' }}>
        <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>AI rail · Design</div>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }} data-testid="connect-model">
          Connect a model
        </h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: 0 }}>
          Page specs and variant generation need a real AI provider. Add your Anthropic or OpenAI-compatible key in Settings — nothing runs without one.
        </p>
        <Link to="/settings" state={{ from: '/p/' + store.getState().projectId }} style={{ alignSelf: 'flex-start', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
          <Button variant="accent">
            <span data-testid="connect-model-settings">Open Settings</span>
          </Button>
        </Link>
      </Card>
    )
  }

  if (stage === 'pick-page') {
    return (
      <Card padded style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%' }}>
        <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>AI rail · Design</div>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }}>{pages.length} page{pages.length !== 1 ? 's' : ''}</h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-4)' }}>
          Pick a page to design. Questions carry over — nothing is asked twice.
        </p>
        {pages.map((page) => (
          <button
            key={page.id}
            onClick={() => handlePickPage(page.id)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 'var(--space-2)',
              padding: 'var(--space-2) var(--space-3)',
              background: 'var(--panel)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text)',
              fontSize: 'var(--type-body)',
              fontFamily: 'var(--font-sans)',
              cursor: 'pointer',
              textAlign: 'left',
            }}
          >
            {page.name}
          </button>
        ))}
        {pages.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontSize: 'var(--type-data)', padding: 'var(--space-4)' }}>
            No pages yet — create some in intake first.
          </div>
        )}
      </Card>
    )
  }

  if (stage === 'questions') {
    const page = selectedPageId ? state.pages.get(selectedPageId) : null
    const question = pageIntakeSession?.lastQuestion || ''

    const handleSubmit = (e: React.FormEvent): void => {
      e.preventDefault()
      if (saving || !pageAnswerInput.trim()) return
      void handlePageTurn(pageAnswerInput)
      setPageAnswerInput('')
    }

    return (
      <Card padded style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%' }}>
        <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>
          AI rail · {page?.name ?? 'Page'}
        </div>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }}>{question || 'What is this page for?'}</h1>
        {providerError && (
          <div data-testid="spec-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)' }}>
            {providerError}
          </div>
        )}
        {providerError && (
          <Button
            variant="accent"
            data-testid="spec-retry"
            onClick={() => void handlePageTurn(lastPageTurn.current)}
            disabled={saving}
            style={{ alignSelf: 'flex-start' }}
          >
            Retry
          </Button>
        )}
        <div style={{ flex: 1, minHeight: 0 }}>
          {pageComplete ? (
            <div style={{ color: 'var(--success)', fontSize: 'var(--type-data)', marginBottom: 'var(--space-4)' }}>✓ Page answers confirmed</div>
          ) : null}
        </div>
        <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-4)' }}>
          <input
            value={pageAnswerInput}
            onChange={(e) => setPageAnswerInput(e.target.value)}
            placeholder="Type your answer…"
            style={{ flex: 1, minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-3)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
          />
          <Button variant="accent" type="submit" disabled={saving || !pageAnswerInput.trim() || pageComplete}>
            {saving ? 'Submitting…' : 'Submit'}
          </Button>
        </form>
        <div style={{ marginTop: 'auto', color: 'var(--text-muted)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)' }}>
          Answer to continue · nothing is asked twice
        </div>
      </Card>
    )
  }

  if (stage === 'spec') {
    return (
      <Card padded style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%', overflow: 'hidden' }}>
        <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>AI rail · Page spec</div>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }}>Blueprint</h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-4)' }}>
          Reorder, remove or change elements within each section, then approve.
        </p>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          {saving && <span role="status">Generating blueprint…</span>}
          {suggestedSpec?.sections.map(section => (
            <div key={section.key}>
              <strong>{section.purpose}</strong>
              <BlueprintEditor
                elements={specDraft.filter(el => el.sectionKey === section.key)}
                onChange={elements => {
                  const next = elements.map(el => ({ ...el, sectionKey: section.key, sectionPurpose: section.purpose,
                    required: specDraft.find(old => old.id === el.id)?.required ?? true }))
                  setSpecDraft([...specDraft.filter(el => el.sectionKey !== section.key), ...next])
                }}
              />
            </div>
          ))}
          {suggestedSpec && <Button variant="accent" onClick={handleApproveSpec}>Approve blueprint</Button>}
          {!suggestedSpec && !saving && <Button onClick={() => { void suggestSpec() }}>Retry blueprint</Button>}
        </div>
        {providerError && (
          <div data-testid="spec-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)' }}>
            {providerError}
          </div>
        )}
      </Card>
    )
  }

  if (stage === 'variants') {
    return (
      <Card padded style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%' }}>
        <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>AI rail · Generate</div>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }}>{variants.length} variant{variants.length !== 1 ? 's' : ''}</h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-4)' }}>
          Up to 3 alternatives. Approve one to apply it as a decision.
        </p>
        <Button
          variant="accent"
          data-testid="generate-variants"
          onClick={() => void handleGenerate()}
          disabled={saving}
          style={{ alignSelf: 'flex-start' }}
        >
          {saving ? 'Generating…' : variants.length > 0 ? 'Regenerate' : 'Generate variants'}
        </Button>
        {variants.filter(v => v.id === activeVariant).map(v => (
          <div key={v.id} aria-live="polite">{Object.entries(v.props).map(([key, value]) =>
            <div key={key}>{key} · {JSON.stringify(value).slice(0, 280)}</div>)}</div>
        ))}
        <DecisionDock
          variants={variants.map((v) => ({ id: v.id, name: v.name, preview: v.explanation, active: activeVariant === v.id, stale: state.nodes.get(v.targetId)?.rev !== v.baseRev }))}
          activeVariantId={activeVariant}
          onPreview={setActiveVariant}
          onApprove={handleApproveVariant}
          onReject={handleRejectVariant}
          onRegenerate={handleGenerate}
          onRebase={handleGenerate}
        />
        {providerError && (
          <div data-testid="spec-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)' }}>
            {providerError}
          </div>
        )}
      </Card>
    )
  }

  return (
    <Card padded style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', height: '100%', alignItems: 'center', justifyContent: 'center' }}>
      <span style={{ color: 'var(--success)', fontSize: 'var(--type-data)', fontWeight: 'var(--weight-control)' }}>✓ Design complete</span>
      <Button variant="accent" onClick={() => setStage('pick-page')}>
        Design another page
      </Button>
    </Card>
  )
}
