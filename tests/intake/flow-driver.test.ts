// Driver test for the page-spec → generation → approval path that the browser
// E2E could not reach offline (the mock page-spec provider returns no
// sections, so no generation target exists without a real provider).
//
// This drives the same commands the UI dispatches, through the same store, in
// the same order, and ends by proving the resolver returns the approved
// variant's props — which is what the canvas renders.

import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState } from '../../src/core'
import type { ElementId, PageId, ProjectState, ProjectId } from '../../src/core'
import { createResolverMemo, resolveElement } from '../../src/core'
import { buildGenerationContext, buildVariantContext } from '../../src/core/generation'
import { mockProvider } from '../../src/modules/variants/mock-provider'
import { validateCandidate } from '../../src/core/generation'
import { newCommandId, newId } from '../../src/engine/command-id'

function dispatch(state: ProjectState, cmd: unknown): ProjectState {
  const result = applyCommand(state, cmd)
  if (!result.ok) {
    const type = typeof cmd === 'object' && cmd !== null && 'type' in cmd ? String((cmd as { type: unknown }).type) : 'command'
    throw new Error(`${type} rejected: ${result.error.code} ${result.error.message}`)
  }
  return result.state
}

function buildDesignedProject(): { state: ProjectState; pageId: PageId; buttonId: ElementId } {
  const pageId = 'page-home' as PageId
  let state = createProjectState(newId('proj') as ProjectId, 'TaskFlow')

  // Intake data the workspace needs before a spec is allowed.
  state = dispatch(state, {
    type: 'set_intake_slot',
    commandId: newCommandId('slot') as never,
    baseRev: state.rev,
    scope: { kind: 'project' } as never,
    slot: 'purpose',
    value: 'Help project managers track work',
  })

  state = dispatch(state, {
    type: 'add_page',
    commandId: newCommandId('page') as never,
    baseRev: state.rev,
    pageId,
    name: 'Home',
  })

  // A typed page spec: hero section with a heading and a button.
  state = dispatch(state, {
    type: 'set_page_spec',
    commandId: newCommandId('set-spec') as never,
    baseRev: state.rev,
    pageId,
    spec: {
      pageId,
      name: 'Home',
      purpose: 'Landing page with hero',
      version: 1,
      sections: [
        {
          key: 'hero',
          role: 'hero',
          purpose: 'Welcome visitors and drive sign-ups',
          goal: 'Convert visitors',
          layout: 'centered',
          emphasis: 'primary',
          elements: [
            { key: 'title', kind: 'heading', purpose: 'Page headline', required: true },
            { key: 'cta', kind: 'button', purpose: 'Primary action', required: true },
          ],
        },
      ],
    },
  })

  // Approving the spec must instantiate the skeleton (idempotent reconcile).
  state = dispatch(state, {
    type: 'approve_page_spec',
    commandId: newCommandId('approve-spec') as never,
    baseRev: state.rev,
    pageId,
    baseSpecVersion: 1,
  })

  const page = state.pages.get(pageId)
  expect(page).toBeDefined()
  expect(page!.sectionIds.length).toBe(1)

  // Find the button element the spec created.
  let buttonId: ElementId | null = null
  for (const [, node] of state.nodes) {
    if (node.kind === 'button') buttonId = node.id
  }
  expect(buttonId).not.toBeNull()
  return { state, pageId, buttonId: buttonId! }
}

describe('page spec → generation → approval driver', () => {
  it('instantiates a skeleton from an approved spec', () => {
    const { state, buttonId } = buildDesignedProject()
    const button = state.nodes.get(buttonId)
    expect(button).toBeDefined()
    expect(button!.kind).toBe('button')
    // Section nodes exist for the spec's sections.
    const sections = [...state.nodes.values()].filter((n) => n.kind === 'section')
    expect(sections.length).toBe(1)
    // Skeleton props carry the spec's element purposes.
    expect(typeof button!.props.label).toBe('string')
  })

  it('generates at most 3 variants and validates every one', async () => {
    const { state, buttonId } = buildDesignedProject()
    // Proposing uses the variant context; per-candidate validation against the
    // ComponentDefs uses the generation context — the same split apply uses.
    const proposeCtx = buildVariantContext(state, buttonId, 'button' as never, [])
    expect(proposeCtx.ok).toBe(true)
    if (!proposeCtx.ok) return

    const output = await mockProvider.proposeVariants({ context: proposeCtx.context, instruction: null })
    expect(output.candidates.length).toBeGreaterThan(0)
    expect(output.candidates.length).toBeLessThanOrEqual(3)

    const validateCtx = buildGenerationContext(state, buttonId, 'button' as never)
    expect(validateCtx.ok).toBe(true)
    if (!validateCtx.ok) return

    for (const candidate of output.candidates) {
      const result = validateCandidate(validateCtx.context, {
        candidateId: 'cand-validate-check' as never,
        componentDefId: candidate.componentDefId,
        targetId: buttonId,
        props: candidate.props,
      })
      expect(result.ok).toBe(true)
    }
  })

  it('approving a variant records a decision the resolver then applies', async () => {
    const { state: before, buttonId } = buildDesignedProject()
    const memo = createResolverMemo()

    // Resolved props before approval: the skeleton props only.
    const beforeResolved = resolveElement(before, buttonId, memo)
    expect(beforeResolved.ok).toBe(true)
    if (!beforeResolved.ok) return
    const beforeProps = beforeResolved.result.props

    const ctx = buildVariantContext(before, buttonId, 'button' as never, [])
    expect(ctx.ok).toBe(true)
    if (!ctx.ok) return
    const output = await mockProvider.proposeVariants({ context: ctx.context, instruction: null })
    const chosen = output.candidates[0]!

    // Approve: an instance-scoped decision through apply_candidate.
    const after = dispatch(before, {
      type: 'apply_candidate',
      commandId: newCommandId('candidate') as never,
      candidateId: 'cand-approve-check' as never,
      componentDefId: chosen.componentDefId,
      baseRev: before.rev,
      targetId: buttonId,
      patches: Object.entries(chosen.props).map(([property, value]) => ({ property, value })),
      scope: { kind: 'instance', elementId: buttonId } as never,
    })

    // The decision is recorded, and the resolver now returns its value —
    // which is exactly what the canvas renders.
    const memo2 = createResolverMemo()
    const afterResolved = resolveElement(after, buttonId, memo2)
    expect(afterResolved.ok).toBe(true)
    if (!afterResolved.ok) return

    const decisions = [...after.decisions.values()].filter((d) => d.status === 'approved')
    expect(decisions.length).toBeGreaterThan(0)
    const instanceDecision = decisions.find(
      (d) => d.scope.kind === 'instance' && d.scope.elementId === buttonId
    )
    expect(instanceDecision).toBeDefined()
    // At least one resolved prop changed because of the decision.
    const changed = Object.keys(chosen.props).some(
      (key) => (afterResolved.result.props as Record<string, unknown>)[key] !== (beforeProps as Record<string, unknown>)[key]
    )
    expect(changed).toBe(true)
  })

  it('re-approving the same candidate is idempotent', async () => {
    const { state, buttonId } = buildDesignedProject()
    const ctx = buildVariantContext(state, buttonId, 'button' as never, [])
    expect(ctx.ok).toBe(true)
    if (!ctx.ok) return
    const output = await mockProvider.proposeVariants({ context: ctx.context, instruction: null })
    const chosen = output.candidates[0]!
    const patches = Object.entries(chosen.props).map(([property, value]) => ({ property, value }))

    const command = {
      type: 'apply_candidate',
      candidateId: 'cand-dup-check' as never,
      componentDefId: chosen.componentDefId,
      targetId: buttonId,
      patches,
      scope: { kind: 'instance', elementId: buttonId } as never,
    }
    const first = dispatch(state, { ...command, commandId: newCommandId('candidate') as never, baseRev: state.rev })
    const second = dispatch(first, { ...command, commandId: newCommandId('candidate') as never, baseRev: first.rev })
    // Second approval of the same candidate is a replay by candidateId: no new
    // decisions. (apply_candidate records one decision per patch property, so
    // the count after the first approval is the baseline.)
    const decisionsAfterFirst = [...first.decisions.values()].filter((d) => d.status === 'approved')
    const decisionsAfterSecond = [...second.decisions.values()].filter((d) => d.status === 'approved')
    expect(decisionsAfterSecond.length).toBe(decisionsAfterFirst.length)
    expect(decisionsAfterSecond.length).toBeGreaterThan(0)
  })
})