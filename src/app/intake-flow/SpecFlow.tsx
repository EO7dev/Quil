// src/app/intake-flow/SpecFlow.tsx
// Page picker → round-2 dynamic questions → editable page spec → approve →
// generation dock (max 3 variants). Lives in the AI rail (Panel B).
//
// Round-2 questions are per-page (purpose, visitorIntent, primaryAction + more),
// never repeated once stated. Approved specs are stored via the command bus
// (set_page_spec / approve_page_spec / instantiate_spec_skeleton), and variants
// are proposed by the variant module, validated against ComponentDefs, and
// resolved as scoped decisions — never patching base props directly.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import type {
  ElementId,
  PageId,
  ProjectState,
  DesignDecision,
  DecisionScope,
  DesignElement,
} from '../../core'
import { applyCommand, createResolverMemo, resolveElement } from '../../core'
import { pageSpecSchema, sectionRoles, validatePageSpec, type PageSpec, type SpecSection, type SpecElement } from '../../core/specs'
import { slotDefsFor, type SlotValue } from '../../core/intake-schema'
import { newCommandId } from '../../engine/command-id'
import { resolveIntakeProvider, resolveVariantProvider } from '../../engine/ai/provider-config'
import { createIntakeSession, step, type IntakeTurnResult } from '../../modules/intake'
import { buildVariantContext } from '../../core/generation'
import type { VariantProvider } from '../../modules/variants/provider'
import { QuilStore } from '../../engine/store'
import { BlueprintEditor } from '../workspace/BlueprintEditor'
import { DecisionDock } from '../workspace/DecisionDock'
import { Button } from '../../ui/primitives/Button'
import { Card } from '../../ui/primitives/Card'
import { Chip } from '../../ui/primitives/Chip'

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
  const [pageQuestions, setPageQuestions] = React.useState<string>('')
  const [pageComplete, setPageComplete] = React.useState(false)
  const [providerError, setProviderError] = React.useState<string | null>(null)
  const [suggestedSpec, setSuggestedSpec] = React.useState<PageSpec | null>(null)
  const [specDraft, setSpecDraft] = React.useState<BlueprintEl[]>([])
  const [variants, setVariants] = React.useState<Array<{ id: string; name: string; props: Record<string, unknown>; explanation: string }>>([])
  const [activeVariant, setActiveVariant] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [pageIntakeSession, setPageIntakeSession] = React.useState<any>(null)
  // Answer input lives at the top level: use inside a conditional render
  // branch would break hook order and unmount the whole app.
  const [pageAnswerInput, setPageAnswerInput] = React.useState('')
  // The element + ComponentDef the current candidates were generated for, so
  // approval re-validates against the same definition that produced them.
  const [generationTarget, setGenerationTarget] = React.useState<{
    elementId: ElementId
    componentDefId: string
  } | null>(null)

  const intakeProvider = React.useMemo(resolveIntakeProvider, [])

  const variantProvider = React.useMemo<VariantProvider | null>(resolveVariantProvider, [])

  const pages = React.useMemo(() => [...state.pages.values()], [state])

  // ── Pick a page ─────────────────────────────────────────────────────────

  const handlePickPage = (pageId: PageId): void => {
    setSelectedPageId(pageId)
    setPageAnswers(new Map())
    setPageQuestions('')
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

    let result: IntakeTurnResult
    try {
      result = await step(pageIntakeSession, userTurn, intakeProvider, store.getState().rev)
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Page question failed')
      return
    }
    setPageIntakeSession(result.session)
    setPageAnswers(result.session.slots)
    setPageComplete(result.session.complete)

    if (result.command) {
      // The orchestrator builds project-scoped commands; per-page answers are
      // re-scoped so they land in pageIntake for this page. A rejected command
      // must surface, but must NOT swallow the done signal below.
      const scoped = { ...result.command, scope: { kind: 'page', pageId } as never }
      const applied = store.dispatch(scoped)
      if (!applied.ok) {
        setProviderError(applied.error.message)
      }
    }

    if (result.done) {
      setStage('spec')
      await suggestSpec()
    }
  }

  const suggestSpec = async (): Promise<void> => {
    const pageId = selectedPageId
    if (!pageId) return
    const page = state.pages.get(pageId)
    if (!page || !intakeProvider) return

    const answers: Record<string, string> = {}
    for (const [k, v] of pageAnswers) {
      if (v.value !== undefined) answers[k] = String(v.value)
    }

    try {
      const suggested = await intakeProvider.generatePageSpec(
        { brief: state.brief, answers, pageName: page.name },
        undefined
      )
      // Built as plain input, not a typed PageSpec: the set_page_spec command
      // schema is the authority and applies any defaults (e.g. frame status).
      const spec = {
        pageId,
        name: suggested.name || page.name,
        purpose: suggested.purpose || '',
        version: 1,
        status: 'draft',
        basedOnIntakeRev: state.intakeRev,
        sections: suggested.sections.map((s, si) => ({
          key: s.key,
          // The provider's section key names the role when it matches a
          // canonical role; anything else becomes a custom frame.
          role: (sectionRoles as readonly string[]).includes(s.key)
            ? (s.key as PageSpec['sections'][number]['role'])
            : 'custom',
          roleLabel: (sectionRoles as readonly string[]).includes(s.key) ? undefined : s.key,
          purpose: s.purpose,
          goal: s.purpose,
          layout: 'stack',
          emphasis: 'primary',
          elements: s.elements.map((e, ei) => ({
            key: `${s.key}-el-${ei}`,
            kind: e.kind,
            purpose: e.purpose,
            required: e.required,
          })),
        })),
      }
      const errors = validatePageSpec(spec as PageSpec)
      if (errors.length > 0) {
        setProviderError('Suggested spec failed validation: ' + errors.join('; '))
        return
      }
      setSuggestedSpec(spec as PageSpec)
      setSpecDraft(
        spec.sections.flatMap((section) =>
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
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Could not suggest page spec')
    }
  }

  // ── Edit page spec ────────────────────────────────────────────────────

  const handleSpecChange = (elements: BlueprintEl[]): void => {
    setSpecDraft(elements)
  }

  const specDraftForEditor = React.useMemo(
    () => specDraft.map((e) => ({ id: e.id, kind: e.kind, label: e.label } as { id: string; kind: string; label: string })),
    [specDraft]
  )

  const handleApproveSpec = async (): Promise<void> => {
    const pageId = selectedPageId
    if (!pageId || !suggestedSpec) return
    setSaving(true)
    try {
      // Rebuild the stored spec from the draft, preserving structure.
      const nextSpec: PageSpec = {
        ...suggestedSpec,
        sections: suggestedSpec.sections.map((section) => ({
          ...section,
          elements: section.elements.map((el) => {
            const draftEl = specDraft.find((d) => d.id === el.key && d.sectionKey === section.key)
            return {
              ...el,
              required: draftEl?.required ?? el.required,
            }
          }),
        })),
      }

      const setCmd = {
        type: 'set_page_spec',
        commandId: newCommandId('set-spec') as never,
        baseRev: store.getState().rev,
        pageId,
        spec: nextSpec,
      }
      const setApplied = store.dispatch(setCmd)
      if (!setApplied.ok) throw new Error(setApplied.error.message)

      // approve_page_spec requires the version the spec currently has — it
      // rejects a stale base with STALE_SPEC.
      const storedSpec = store.getState().pageSpecs.get(pageId)
      if (!storedSpec) throw new Error('Page spec was not stored')

      const approveCmd = {
        type: 'approve_page_spec',
        commandId: newCommandId('approve-spec') as never,
        baseRev: store.getState().rev,
        pageId,
        baseSpecVersion: storedSpec.version,
      }
      const approveApplied = store.dispatch(approveCmd)
      if (!approveApplied.ok) throw new Error(approveApplied.error.message)

      // Instantiate the skeleton (idempotent: only creates missing nodes).
      const instCmd = {
        type: 'instantiate_spec_skeleton',
        commandId: newCommandId('instantiate') as never,
        baseRev: store.getState().rev,
        pageId,
      }
      const instApplied = store.dispatch(instCmd)
      if (!instApplied.ok) throw new Error(instApplied.error.message)

      setStage('variants')
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Failed to approve spec')
    } finally {
      setSaving(false)
    }
  }

  // ── Generation dock (max 3 variants) ──────────────────────────────────

  const handleGenerate = async (): Promise<void> => {
    const pageId = selectedPageId
    if (!pageId) return

    // Generation target: the spec's hero section first element when it is
    // instantiated, else the page's first section. The chosen element and its
    // matching ComponentDef are captured so approval re-validates against the
    // same definition that produced the candidates.
    let targetId: ElementId | null = null
    let componentDefId: string | null = null
    const spec = suggestedSpec
    if (spec) {
      const hero = spec.sections.find((s) => s.key === 'hero' || s.role === 'hero')
      const sectionEl = hero ?? spec.sections[0]
      const firstEl = sectionEl?.elements[0]
      if (firstEl?.elementId && state.nodes.has(firstEl.elementId)) {
        targetId = firstEl.elementId
        const node = state.nodes.get(firstEl.elementId)!
        componentDefId = node.kind === 'section' ? 'hero' : node.kind === 'button' ? 'button' : null
      }
    }
    if (!targetId) {
      const page = state.pages.get(pageId)
      const firstSection = page?.sectionIds[0]
      if (firstSection) {
        const sectionNode = state.nodes.get(firstSection)
        if (sectionNode) {
          targetId = sectionNode.id
          componentDefId = 'hero'
        }
      }
    }
    if (!targetId) {
      setProviderError('No element to generate for yet — approve the spec first.')
      return
    }

    const contextResult = buildVariantContext(store.getState(), targetId, (componentDefId ?? 'hero') as never, [])
    if (!contextResult.ok) {
      setProviderError(contextResult.error.message)
      return
    }

    if (!variantProvider) {
      setProviderError('Connect a model in Settings — generation needs a real provider.')
      return
    }

    try {
      const output = await variantProvider.proposeVariants({ context: contextResult.context, instruction: null })
      const candidates = output.candidates.map((c, i) => ({
        id: `var-${i + 1}`,
        name: `Variant ${i + 1}`,
        props: c.props,
        explanation: c.explanation,
      } as { id: string; name: string; props: Record<string, unknown>; explanation: string }))
      setVariants(candidates)
      setActiveVariant(candidates[0]?.id ?? null)
      setGenerationTarget({ elementId: targetId, componentDefId: componentDefId ?? 'hero' })
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Generation failed')
    }
  }

  const handleApproveVariant = async (variantId: string): Promise<void> => {
    const variant = variants.find((v) => v.id === variantId)
    const target = generationTarget
    if (!variant || !target) return
    setSaving(true)
    try {
      // Build patches from variant props.
      const patches = Object.entries(variant.props).map(([property, value]) => ({ property, value }))

      const targetId = target.elementId
      const scope: DecisionScope = { kind: 'instance', elementId: targetId }
      const cmd = {
        type: 'apply_candidate',
        commandId: newCommandId('candidate') as never,
        candidateId: `cand-${variantId}` as never,
        componentDefId: target.componentDefId,
        baseRev: store.getState().rev,
        targetId,
        patches,
        scope,
      }
      const applied = store.dispatch(cmd)
      if (!applied.ok) throw new Error(applied.error.message)

      setVariants([])
      setActiveVariant(null)
      setGenerationTarget(null)
      setStage('done')
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Failed to apply variant')
    } finally {
      setSaving(false)
    }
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
          Page specs and variant generation need a real AI provider. Add your Anthropic or OpenAI-compatible key in Settings — nothing runs against the built-in mock.
        </p>
        <Link to="/settings" style={{ alignSelf: 'flex-start', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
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
      if (!pageAnswerInput.trim()) return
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
          <div data-testid="spec-error" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)', marginBottom: 'var(--space-4)' }}>
            {providerError}
          </div>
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
          Edit the suggested skeleton. Add, reorder, or change elements — then approve.
        </p>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto' }}>
          <BlueprintEditor
            elements={specDraftForEditor}
            onChange={(elements) => handleSpecChange(elements as BlueprintEl[])}
            onApprove={handleApproveSpec}
          />
        </div>
        {providerError && (
          <div data-testid="spec-error" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)' }}>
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
        <DecisionDock
          variants={variants.map((v) => ({ id: v.id, name: v.name, preview: v.explanation, active: activeVariant === v.id, stale: false }))}
          activeVariantId={activeVariant}
          onPreview={() => {}}
          onApprove={handleApproveVariant}
          onReject={() => {}}
          onRegenerate={handleGenerate}
          onRebase={() => {}}
        />
        {providerError && (
          <div data-testid="spec-error" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)' }}>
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
