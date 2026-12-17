import { createProjectState, generationTarget, resolveElement } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { approveCandidate, proposeCandidates } from '../../src/engine/usecases/variants'

import { expect, it, vi } from 'vitest'
import { sectionVariants } from '../fixtures/section-variants'
import { pageSpecResponseSchema } from '../../src/modules/intake/schemas'
import { patternNames } from '../../src/core/section-patterns'
import { buildPageSpecFromSuggestion } from '../../src/engine/usecases/page-spec'

const section = { key: 'plans', pattern: 'pricing', purpose: 'Compare', copy: ['Basic', 'Team', 'Scale'] }
const parse = (input: unknown) => pageSpecResponseSchema.safeParse({ name: 'Home', purpose: 'Sell', sections: [input] })
it('rejects arbitrary markup fields, invalid layout and missing copy slots', () => {
  for (const extra of [{ html: 'x' }, { layout: 'absolute' }, { copy: ['One'] }, { pattern: 'constructor' }])
    expect(parse({ ...section, ...extra }).success).toBe(false)
})
it.each(patternNames)('expands %s into a typed draft with its requested layout', pattern => {
  const parsed = parse({ ...section, pattern, layout: 'split' })
  if (!parsed.success) throw parsed.error
  const result = buildPageSpecFromSuggestion({ suggested: parsed.data, pageId: 'page-home' as never, pageName: 'Home', intakeRev: 0 })
  if (!result.ok) throw Error(result.errors.join(','))
  expect(result.spec.sections[0]?.layout).toBe('split')
  expect(result.spec.sections[0]?.elements).toHaveLength(3)
})

const patches = {
  heading: { text: 'Plans', align: 'center', fontSize: { value: 32, unit: 'px' }, fontWeight: 700 },
  text: { lineHeight: 1.6, color: '#121212' },
  image: { alt: 'Product', fit: 'contain', width: 320 },
  button: { bgColor: '#111111', textColor: '#ffffff', label: 'Buy' },
  card: { borderColor: '#121212', borderWidth: 2, shadow: 'shadow-2', gap: { value: 12 }, radius: 8 },
  navigation: { items: [{ label: 'Home', pageId: 'page-home' }] },
  form: { fields: [{ label: 'Email', type: 'email' }], submitLabel: 'Join' },
}
function instantiate() {
  const store = new QuilStore(createProjectState('project-test' as never, 'Test'))
  const pageId = 'page-home' as never
  const suggested = pageSpecResponseSchema.parse({ name: 'Home', purpose: 'Choose', sections: [
    { ...section, key: 'intro', pattern: 'hero' }, section,
    { key: 'custom', purpose: 'Explore', elements: Object.keys(patches).map(kind => ({ key: kind, kind, purpose: kind, required: true })) },
  ] })
  const built = buildPageSpecFromSuggestion({ suggested, pageName: 'Home', pageId, intakeRev: 0 })
  if (!built.ok) throw Error(built.errors.join(','))
  for (const cmd of [{ type: 'add_page', name: 'Home' }, { type: 'set_page_spec', spec: built.spec },
    { type: 'instantiate_spec_skeleton' }]) {
    const result = store.dispatch({ ...cmd, pageId, commandId: 'cmd-' + cmd.type, baseRev: store.getState().rev })
    if (!result.ok) throw Error(result.error.message)
  }
  return store
}
it('maps by blueprint role and never treats the pricing frame as a hero', () => {
  const state = instantiate().getState()
  expect(generationTarget(state, 'sec-page-home-intro' as never)).toBe('hero')
  expect(generationTarget(state, 'sec-page-home-plans' as never)).toBe('section')
  expect(state.nodes.get('sec-page-home-plans' as never)?.props.layout).toBe('grid-3')
})

it.each(Object.entries(patches))('proposes, approves and resolves %s', async (kind, props) => {
  const store = instantiate()
  const target = [...store.getState().nodes.values()].find(n => n.kind === kind)!
  const result = await proposeCandidates({ store, target: { ...target, targetType: kind }, instruction: '',
    provider: { async proposeVariants({ context }) {
      expect(context.target.componentDefId).toBe(kind)
      return { candidates: [{ componentDefId: kind, props, uses: [], deviatesFrom: [], explanation: 'Help visitors choose' }] }
    } } })
  if (!result.ok) throw Error(JSON.stringify(result.error))
  expect(store.getState().decisions.size).toBe(0)
  const approval = approveCandidate({ store, scope: 'instance', candidate: result.candidates[0]! })
  if (!approval.ok) throw Error(approval.error.message)
  const resolved = resolveElement(store.getState(), target.id)
  expect(resolved.ok && resolved.result.props).toMatchObject(props)
})

it('supports a pricing comparison with names, prices and calls to action in three rows', () => {
  const result = parse({ ...section, details: ['$0', '$20', '$50'], actions: ['Try', 'Buy', 'Contact'] })
  if (!result.success) throw result.error
  expect(result.data.sections[0]!.elements.map(e => e.kind)).toEqual([
    'heading', 'heading', 'heading', 'text', 'text', 'text', 'button', 'button', 'button',
  ])
})

it('rejects links to unknown pages before writing to the trail', async () => {
  const store = instantiate()
  const state = store.getState()
  const target = [...state.nodes.values()].find(n => n.kind === 'navigation')!
  const result = await proposeCandidates({ store, target: { ...target, targetType: 'navigation' }, instruction: '',
    provider: { async proposeVariants() {
      return { candidates: [{ componentDefId: 'navigation', props: { items: [{ label: 'Unknown', pageId: 'missing' }] },
        uses: [], deviatesFrom: [], explanation: 'Show links' }] }
    } } })
  expect(result.ok).toBe(false)
  expect(store.getState()).toBe(state)
})

it('discards generation if a global rule changes during the request', async () => {
  const store = instantiate()
  const target = [...store.getState().nodes.values()].find(n => n.kind === 'heading')!
  const result = await proposeCandidates({ store, target: { ...target, targetType: 'heading' }, instruction: '',
    provider: { async proposeVariants() {
      expect(store.dispatch({ type: 'set_property', commandId: 'cmd-during', targetId: target.id,
        baseRev: store.getState().rev, scope: { kind: 'global', targetType: 'heading' }, property: 'align', value: 'left' }).ok).toBe(true)
      return { candidates: [{ componentDefId: 'heading', props: patches.heading,
        uses: [], deviatesFrom: [], explanation: 'Emphasis' }] }
    } } })
  expect(result.ok).toBe(false)
  expect(store.getState().candidateTrail).toHaveLength(0)
})

const plans = 'sec-page-home-plans' as never
function layoutRequest(store: QuilStore) {
  return { store, target: { id: plans, targetType: 'section', rev: store.getState().nodes.get(plans)!.rev },
    instruction: '', layoutOnly: true, provider: sectionVariants }
}

it('keeps the original section, child IDs and rule provenance through reconciliation', async () => {
  const store = instantiate()
  const result = await proposeCandidates(layoutRequest(store))
  if (!result.ok) throw Error(result.error.code)
  expect(approveCandidate({ store, candidate: result.candidates[0]!, scope: 'instance' }).ok).toBe(true)
  const before = store.getState()
  expect(store.dispatch({ type: 'instantiate_spec_skeleton', commandId: 'cmd-reconcile',
    pageId: 'page-home', baseRev: before.rev }).ok).toBe(true)
  const after = store.getState()
  expect(after.nodes).toEqual(before.nodes)
  expect(after.decisions).toEqual(before.decisions)
  const resolved = resolveElement(after, plans)
  expect(resolved.ok && resolved.result.props.layout).toBe('split')
  expect(resolved.ok && resolved.result.provenance.get('layout')).toBe([...before.decisions.keys()][0])
})

it('skips the provider when layout is already locked', async () => {
  const store = instantiate()
  expect(store.dispatch({ type: 'set_property', targetId: plans, commandId: 'cmd-lock',
    property: 'layout', value: 'stack', scope: { kind: 'instance', elementId: plans }, baseRev: store.getState().rev }).ok).toBe(true)
  const before = store.getState()
  const provider = { proposeVariants: vi.fn(sectionVariants.proposeVariants) }
  expect(await proposeCandidates({ ...layoutRequest(store), provider })).toMatchObject({ ok: false, error: { code: 'CONTEXT_INVALID' } })
  expect(provider.proposeVariants).not.toHaveBeenCalled()
  expect(store.getState()).toBe(before)
})

it('leaves the entire proposal pending when the final approval batch operation fails', async () => {
  const store = instantiate()
  const result = await proposeCandidates(layoutRequest(store))
  if (!result.ok) throw Error(result.error.code)
  const before = store.getState()
  const dispatch = store.dispatch.bind(store)
  const write = vi.spyOn(store, 'dispatch').mockImplementationOnce(command => {
    const batch = command as { commands: Record<string, unknown>[] }
    expect(batch.commands.map(c => c.type)).toEqual(['apply_candidate', 'record_candidate', 'edit_page_spec'])
    return dispatch({ ...batch, commands: batch.commands.map(c =>
      c.type === 'edit_page_spec' ? { ...c, baseSpecVersion: 999 } : c) })
  })
  const approval = approveCandidate({ store, candidate: result.candidates[0]!, scope: 'instance' })
  expect(write).toHaveBeenCalledOnce()
  expect(approval.ok).toBe(false)
  expect(store.getState()).toBe(before)
  expect(before.candidateTrail.every(c => c.outcome === 'proposed')).toBe(true)
})

function changeLayout(store: QuilStore, layout: string) {
  const state = store.getState()
  const pageId = 'page-home' as never
  const spec = state.pageSpecs.get(pageId)
  if (!spec) throw Error('Missing spec')
  const result = store.dispatch({ type: 'edit_page_spec', commandId: 'cmd-edit-' + layout, pageId,
    baseRev: state.rev, baseSpecVersion: spec.version, ops: [{ op: 'update_section', key: 'plans', patch: { layout } }] })
  if (!result.ok) throw Error(result.error.message)
}

it('discards a response after a spec-only edit without recording any candidates', async () => {
  const store = instantiate()
  const request = layoutRequest(store)
  const result = await proposeCandidates({ ...request, provider: { async proposeVariants() {
    changeLayout(store, 'centered')
    return sectionVariants.proposeVariants()
  } } })
  expect(result).toMatchObject({ ok: false, error: { code: 'CONTEXT_INVALID' } })
  expect(store.getState().candidateTrail).toHaveLength(0)
})

it('updates inherited layout but keeps children, unrelated edits and the approved override', () => {
  const store = instantiate()
  const set = (property: string, value: unknown, scoped: boolean) => {
    expect(store.dispatch({ type: 'set_property', targetId: plans, property, value,
      commandId: 'cmd-set-' + property, baseRev: store.getState().rev,
      ...(scoped ? { scope: { kind: 'instance', elementId: plans } } : {}) }).ok).toBe(true)
  }
  set('gap', { value: 33 }, false)
  set('layout', 'list', true)
  const before = store.getState()
  changeLayout(store, 'split')
  expect(store.dispatch({ type: 'instantiate_spec_skeleton', commandId: 'cmd-refresh',
    pageId: 'page-home', baseRev: store.getState().rev }).ok).toBe(true)
  const after = store.getState()
  expect(after.nodes.get(plans)?.props).toMatchObject({ layout: 'split', gap: { value: 33 } })
  expect(after.nodes.get(plans)?.childIds).toEqual(before.nodes.get(plans)?.childIds)
  expect(after.decisions).toEqual(before.decisions)
  const resolved = resolveElement(after, plans)
  expect(resolved.ok && resolved.result.props.layout).toBe('list')
})

it.each([
  ['button', { label: 'Subscribe' }], ['button', { radius: 16 }], ['hero', { padding: { value: 36 } }],
] as const)('approves a partial %s patch without re-approving inherited colors %j', async (kind, props) => {
  const store = instantiate()
  const target = [...store.getState().nodes.values()].find(n => generationTarget(store.getState(), n.id) === kind)
  if (!target) throw Error('Missing target')
  const result = await proposeCandidates({ store, target: { ...target, targetType: kind }, instruction: '',
    provider: { async proposeVariants() { return { candidates: [
      { componentDefId: kind, props, explanation: 'Adjust emphasis', uses: [], deviatesFrom: [] },
    ] } } } })
  if (!result.ok) throw Error(result.error.code)
  const candidate = result.candidates[0]
  if (!candidate) throw Error('No candidate')
  expect(approveCandidate({ store, candidate, scope: 'instance' }).ok).toBe(true)
  expect([...store.getState().decisions.values()].map(d => d.property)).toEqual(Object.keys(props))
})

it('does not let a delayed rejection overwrite an approved proposal', async () => {
  const store = instantiate()
  const result = await proposeCandidates(layoutRequest(store))
  if (!result.ok) throw Error(result.error.code)
  const candidate = result.candidates[0]
  if (!candidate) throw Error('Missing proposal')
  expect(approveCandidate({ store, candidate, scope: 'instance' }).ok).toBe(true)
  const before = store.getState()
  const { id, baseRev, ...fields } = candidate
  const late = store.dispatch({ type: 'record_candidate', ...fields, candidateId: id, targetRev: baseRev,
    baseRev: before.rev, commandId: 'cmd-late-reject', outcome: 'rejected' })
  expect(late).toMatchObject({ ok: false, error: { code: 'CANDIDATE_INVALID' } })
  expect(store.getState()).toBe(before)
})

it('rejects malformed slots even when Zod processes a dirty object', () => {
  for (const copy of [[], ['one'], ['one', 'two'], ['one', 'two', 'three', 'four']]) {
    expect(parse({ ...section, copy }).success).toBe(false)
    expect(parse({ ...section, details: copy }).success).toBe(false)
    expect(parse({ ...section, details: section.copy, actions: copy }).success).toBe(false)
  }
})
