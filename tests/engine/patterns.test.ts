import { createProjectState, generationTarget, resolveElement } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { approveCandidate, proposeCandidates } from '../../src/engine/usecases/variants'

import { expect, it } from 'vitest'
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
