import { expect, it, vi } from 'vitest'
import {
  buildSyntheticFixture,
  emptySlotValue,
  referenceProject,
  resolveElement,
  type PageId,
  type ElementId,
  type ProjectState,
} from '../../src/core'
import { nearby } from '../../src/core/nearby'
import { blueprints, designContext, QuilStore, templates, typography, exportReact } from '../../src/engine'
import { preparePackage } from '../../src/engine/package'
import { serializeProjectState, deserializeProjectState } from '../../src/persistence/indexeddb-repository'
import * as context from '../../src/core/page-context'

const first = 'page-main' as PageId
const second = 'page-copy' as PageId
const target = 'el-perf-0-0' as ElementId
const section = 'sec-perf-0' as ElementId
const reload = (state: ProjectState) => deserializeProjectState(serializeProjectState(state))
function approved() {
  const state = buildSyntheticFixture(2)
  state.pageSpecs.set(first, {
    pageId: first,
    name: 'Main',
    purpose: 'Browse',
    version: 1,
    status: 'approved',
    basedOnIntakeRev: 0,
    sections: [
      {
        key: 'hero',
        role: 'hero',
        goal: 'Browse',
        status: 'approved',
        purpose: 'Intro',
        elements: [
          {
            kind: 'text',
            key: 'title',
            purpose: 'Greeting',
            required: true,
            draftCopy: 'Old text',
            elementId: target,
          },
        ],
      },
    ],
  })
  return state
}
function dispatch(store: QuilStore, cmd: object) {
  const baseRev = store.getState().rev
  return store.dispatch({ commandId: 'cmd-check-' + baseRev, baseRev, ...cmd })
}
it('preserves approved purpose after rename and never trusts stale sitemap or draft copy', () => {
  const state = approved()
  state.pages.get(first)!.name = 'New name'
  const result = designContext(new QuilStore(state), first)
  expect(result.input).toMatchObject({ pageName: 'New name', answers: { 'page.purpose': 'Browse' } })
  expect(result.sources.purpose).toBe('approved')
  const plan = buildSyntheticFixture(2)
  const id = 'page-shop-1' as PageId
  plan.pages.set(id, { id, name: 'Store', sectionIds: [] })
  plan.intake.set('pages', {
    ...emptySlotValue(),
    basis: 'stated',
    value: [{ name: 'Shop', purpose: 'Buy gifts' }],
    stale: true,
  })
  const active = designContext(new QuilStore(plan), id)
  expect(JSON.stringify(active.input)).not.toContain('Buy gifts')
  expect(active.remaining.map((q) => q.key)).toContain('purpose')
  const draft = approved()
  draft.pageSpecs.get(first)!.status = 'draft'
  expect(JSON.stringify(designContext(new QuilStore(draft), first).input)).not.toContain('Browse')
})
it('keeps unrelated page answers out of the cache key and refreshes a changed page name', () => {
  const state = buildSyntheticFixture(2)
  state.pages.set(second, { id: second, name: 'Other', sectionIds: [] })
  const store = new QuilStore(state)
  const spy = vi.spyOn(context, 'pageContext')
  try {
    designContext(store, first)
    expect(
      dispatch(store, {
        type: 'set_intake_slot',
        scope: { kind: 'page', pageId: second },
        slot: 'visitorIntent',
        value: 'Private',
      }).ok,
    ).toBe(true)
    const again = designContext(store, first)
    expect(again.intakeRev).toBe(store.getState().intakeRev)
    expect(JSON.stringify(again.input)).not.toContain('Private')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(dispatch(store, { type: 'rename_page', pageId: first, name: 'Updated' }).ok).toBe(true)
    expect(designContext(store, first).input.pageName).toBe('Updated')
  } finally {
    spy.mockRestore()
  }
})
it('classifies grid boundaries, stack order, nested nodes and isolated sections', () => {
  const state = buildSyntheticFixture(6)
  state.nodes.get(section)!.props.layout = 'grid-2'
  const relations = (i: number) => nearby(state, ('el-perf-0-' + i) as ElementId).map((n) => n.relation)
  expect(relations(0)).toEqual(['right', 'below'])
  expect(relations(2)).toEqual(['right', 'above', 'below'])
  expect(relations(4)).toEqual(['above'])
  state.nodes.get(section)!.props.layout = 'stack'
  expect(relations(2)).toEqual(['above', 'below'])
  expect(nearby(buildSyntheticFixture(2), target)).toEqual([])
  expect(nearby(referenceProject(), 'el-card-a-h' as ElementId).map((n) => n.relation)).toEqual([
    'section-above',
    'section-below',
  ])
})
it('rejects invisible approval gaps and creates an independent editable template with one undo', () => {
  const state = approved()
  const store = new QuilStore(state)
  const args = {
    type: 'copy_design',
    pageId: second,
    name: 'Help',
    sourcePageId: first,
    templatePurpose: 'Get support',
  }
  expect(templates(state)).toHaveLength(1)
  expect(dispatch(store, args).ok).toBe(true)
  const cloned = store.getState()
  const spec = cloned.pageSpecs.get(second)!
  expect(spec).toMatchObject({ status: 'draft', purpose: 'Get support', sections: [{ status: 'pending' }] })
  const el = spec.sections[0]!.elements[0]!
  expect(el.draftCopy).toBeUndefined()
  expect(el.elementId).not.toBe(target)
  expect(cloned.pageIntake.has(second)).toBe(false)
  expect(
    dispatch(store, { type: 'set_property', targetId: el.elementId, property: 'text', value: 'New copy' }).ok,
  ).toBe(true)
  expect(store.getState().nodes.get(target)?.props.text).toBe(state.nodes.get(target)?.props.text)
  for (let i = 0; i < 2; i++) expect(store.dispatch({ type: 'undo', commandId: 'cmd-un-' + i }).ok).toBe(true)
  expect(store.getState().pages.has(second)).toBe(false)
  expect(dispatch(store, { ...args, baseRev: 0 }).ok).toBe(false)
  const invalid = approved()
  invalid.pageSpecs.get(first)!.sections[0]!.elements[0]!.elementId = 'missing' as ElementId
  expect(templates(invalid)).toEqual([])
})
it('aborts an outstanding asset read even when storage ignores cancellation', async () => {
  const state = referenceProject()
  Object.assign([...state.assets.values()][0]!, { digest: 'a'.repeat(64) })
  const controller = new AbortController()
  const result = await preparePackage(
    new QuilStore(state),
    () => {
      controller.abort()
      return new Promise<never>(() => {})
    },
    controller.signal,
  )
  expect(result.files).toBeUndefined()
  expect(result.findings.some((f) => f.kind === 'cancelled')).toBe(true)
}, 1500)
it('gives single and batch requests the same confirmed context across 12 Unicode pages', async () => {
  const state = buildSyntheticFixture(2)
  const ids = [first]
  for (let i = 1; i < 12; i++) {
    const id = ('page-' + i) as PageId
    ids.push(id)
    state.pages.set(id, { id, name: '店' + i, sectionIds: [] })
  }
  state.brief = '服饰🙂'.repeat(1100)
  const store = new QuilStore(state)
  for (const id of ids)
    expect(
      dispatch(store, {
        type: 'set_intake_slot',
        scope: { kind: 'page', pageId: id },
        slot: 'purpose',
        value: id + ' 商品',
      }).ok,
    ).toBe(true)
  const generatePageSpec = vi.fn(async (input: ReturnType<typeof designContext>['input']) => {
    return {
      name: input.pageName,
      purpose: 'Provider override',
      sections: [
        {
          key: 'hero',
          purpose: 'Intro',
          elements: [{ kind: 'text' as const, key: 'copy', purpose: 'Intro', required: true }],
        },
      ],
    }
  })
  const one = blueprints(store, [first], { generatePageSpec })
  await one.done()
  const many = blueprints(store, ids, { generatePageSpec })
  await many.done()
  expect(generatePageSpec.mock.calls).toHaveLength(13)
  expect(generatePageSpec.mock.calls[0]![0]).toEqual(generatePageSpec.mock.calls[1]![0])
  for (const [i, job] of many.read().entries()) {
    expect(job.spec?.purpose).toBe(ids[i] + ' 商品')
    expect(
      new TextEncoder().encode(JSON.stringify(generatePageSpec.mock.calls[i + 1]![0])).length,
    ).toBeLessThanOrEqual(32768)
  }
  expect(store.getState().pageSpecs.size).toBe(0)
  const tooLarge = buildSyntheticFixture(2)
  tooLarge.brief = '界'.repeat(12000)
  const blocked = blueprints(new QuilStore(tooLarge), [first], { generatePageSpec })
  await blocked.done()
  expect(blocked.read()[0]).toMatchObject({ status: 'failed', error: { code: 'CONTEXT_LIMIT' } })
  expect(generatePageSpec).toHaveBeenCalledTimes(13)
})
it('declines a conflicting section atomically and restores explicit exceptions through undo and reload', () => {
  const state = buildSyntheticFixture(2)
  const store = new QuilStore(state)
  const send = (cmd: object) => dispatch(store, cmd)
  expect(send({ type: 'copy_design', sourcePageId: first, pageId: second, name: 'Second' }).ok).toBe(true)
  const original = [...store.getState().nodes.values()].find((n) => n.pageId === second && n.kind === 'text')!
  const font = {
    type: 'set_typography',
    property: 'fontFamily',
    targetId: target,
    targetRev: 0,
    scope: 'global',
    value: 'Inter',
  }
  expect(send(font).ok).toBe(true)
  const local = {
    ...font,
    scope: 'page',
    targetId: original.id,
    targetRev: store.getState().nodes.get(original.id)!.rev,
    value: 'Archivo',
  }
  const prev = store.getState()
  expect(send(local)).toMatchObject({ ok: false, error: { code: 'CONFLICT_NEEDS_CONFIRMATION' } })
  expect(store.getState()).toBe(prev)
  expect(send({ ...local, confirmed: true }).ok).toBe(true)
  const range = {
    ...font,
    targetRev: store.getState().nodes.get(target)!.rev,
    scope: 'instance',
    range: { start: 0, end: 3 },
    value: 'Space Mono',
    confirmed: true,
  }
  expect(send(range).ok).toBe(true)
  expect(
    send({
      type: 'set_property',
      targetId: target,
      property: 'color',
      value: '#123456',
      scope: { kind: 'instance', elementId: target },
    }).ok,
  ).toBe(true)
  const copy = { type: 'copy_design', sourcePageId: first, sectionId: section, pageId: second }
  const before = store.getState()
  expect(send(copy)).toMatchObject({ ok: false, error: { code: 'CONFLICT_NEEDS_CONFIRMATION' } })
  expect(store.getState()).toBe(before)
  expect(send({ ...copy, confirmed: true }).ok).toBe(true)
  const saved = reload(store.getState())
  const copied = saved.nodes.get(saved.pages.get(second)!.sectionIds[1]!)!.childIds[0]!
  expect(typography(saved, copied).runs.map((r) => r.values.fontFamily)).toEqual(['Space Mono', 'Archivo'])
  expect(resolveElement(saved, copied)).toMatchObject({ result: { props: { color: '#123456' } } })
  expect(typography(saved, original.id).runs[0]?.values.fontFamily).toBe('Archivo')
  expect(typography(saved, target).runs[1]?.values.fontFamily).toBe('Inter')
  expect(exportReact(saved)).toMatchObject({ ok: true, source: expect.stringContaining('Space Mono') })
  expect(store.dispatch({ type: 'undo', commandId: 'cmd-undo-copy' }).ok).toBe(true)
  expect(store.getState().nodes.has(copied)).toBe(false)
  expect(store.getState().decisions.size).toBe(before.decisions.size)
})

it('retains the inherited rule across decline, exception, adoption, undo and reopen', () => {
  const store = new QuilStore(buildSyntheticFixture(2))
  const edit = (scope: string, value: number | null, confirmed = false) =>
    dispatch(store, {
      type: 'set_typography',
      targetId: target,
      targetRev: store.getState().nodes.get(target)!.rev,
      scope,
      value,
      confirmed,
      property: 'lineHeight',
    })
  const read = () => typography(reload(store.getState()), target).runs[0]!
  expect(edit('global', 1.4).ok).toBe(true)
  const origin = read().origins.lineHeight
  const before = store.getState()
  expect(edit('instance', 1.8)).toMatchObject({ ok: false, error: { code: 'CONFLICT_NEEDS_CONFIRMATION' } })
  expect(store.getState()).toBe(before)
  expect(edit('instance', 1.8, true).ok).toBe(true)
  expect(read().values.lineHeight).toBe(1.8)
  expect(edit('instance', 1.8).ok).toBe(true)
  expect(edit('instance', null).ok).toBe(true)
  expect(read().origins.lineHeight).toEqual(origin)
  expect(store.dispatch({ type: 'undo', commandId: 'cmd-undo-adopt' }).ok).toBe(true)
  expect(read().values.lineHeight).toBe(1.8)
  expect(store.dispatch({ type: 'redo', commandId: 'cmd-redo-adopt' }).ok).toBe(true)
  expect(edit('global', 1.6, true).ok).toBe(true)
  expect(read().values.lineHeight).toBe(1.6)
})
