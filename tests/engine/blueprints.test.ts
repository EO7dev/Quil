import { expect, it, vi } from 'vitest'
import { createProjectState, type PageId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { blueprints } from '../../src/engine/usecases/blueprints'

const ids = Array.from({ length: 12 }, (_, i) => ('page-' + i) as PageId)
function fixture() {
  const store = new QuilStore(createProjectState('proj-specs' as never, 'Shop'))
  for (const pageId of ids) {
    const result = store.dispatch({
      type: 'add_page',
      pageId,
      name: pageId,
      baseRev: store.getState().rev,
      commandId: 'cmd-' + pageId,
    })
    if (!result.ok) throw Error(result.error.message)
  }
  return store
}
const suggestion = {
  name: 'Shop',
  purpose: 'Browse',
  sections: [
    {
      key: 'hero',
      purpose: 'Welcome',
      elements: [{ kind: 'text' as const, key: 'copy', purpose: 'Greeting', required: true }],
    },
  ],
}
it('bounds concurrency, deduplicates pages, isolates failures and retries one draft', async () => {
  const store = fixture()
  let running = 0,
    peak = 0
  const generatePageSpec = vi.fn(async ({ pageName }: { pageName: string }) => {
    peak = Math.max(peak, ++running)
    await Promise.resolve()
    running--
    if (pageName === ids[2] && generatePageSpec.mock.calls.length < 12) throw Error('PRIVATE')
    return suggestion
  })
  const batch = blueprints(store, [...ids, ids[1]!], { generatePageSpec })
  await batch.done()
  expect(peak).toBe(2)
  expect(batch.read().map((r) => r.id)).toEqual(ids)
  expect(batch.read()[2]?.status).toBe('failed')
  expect(JSON.stringify(batch.read())).not.toContain('PRIVATE')
  batch.retry(ids[2]!)
  batch.retry(ids[2]!)
  await batch.done()
  expect(generatePageSpec).toHaveBeenCalledTimes(13)
  expect(batch.read().every((r) => r.status === 'ready' && r.spec?.status === 'draft')).toBe(true)
  expect(store.getState().pageSpecs.size).toBe(0)
})
it('cancels queued and live work and invalidates late results after an edit', async () => {
  const store = fixture()
  const generatePageSpec = vi.fn(() => new Promise<never>(() => {}))
  const batch = blueprints(store, ids, { generatePageSpec })
  batch.cancel(ids[3]!)
  batch.cancel(ids[0]!)
  store.dispatch({
    type: 'rename_page',
    commandId: 'cmd-edit',
    pageId: ids[1],
    name: 'Changed',
    baseRev: store.getState().rev,
  })
  await batch.done()
  expect(
    batch
      .read()
      .map((r) => r.status)
      .slice(0, 4),
  ).toEqual(['cancelled', 'stale', 'stale', 'cancelled'])
  expect(generatePageSpec).toHaveBeenCalledTimes(2)
  expect(store.getState().pageSpecs.size).toBe(0)
})

it('reuses only reliable local answers and invalidates stale context after the brief changes', async () => {
  const { designContext } = await import('../../src/engine/usecases/design-context')
  const store = fixture()
  const send = (cmd: object) => {
    const state = store.getState()
    const r = store.dispatch({ commandId: 'cmd-' + state.rev, baseRev: state.rev, ...cmd })
    if (!r.ok) throw Error(r.error.message)
  }
  const id = ids[0]!
  send({
    type: 'set_intake_slot',
    scope: { kind: 'page', pageId: id },
    slot: 'visitorIntent',
    value: 'Compare products',
  })
  const context = designContext(store, id)
  expect(context.sources.visitorIntent).toBe('page')
  context.input.answers['page.visitorIntent'] = 'poison'
  expect(designContext(store, id).input.answers['page.visitorIntent']).toBe('Compare products')
  expect(designContext(store, ids[1]!).sources.visitorIntent).toBeUndefined()
  send({ type: 'set_brief', brief: 'Changed business' })
  expect(designContext(store, id).remaining.map((q) => q.key)).toContain('visitorIntent')
  store.dispose()
  expect(() => designContext(store, id)).toThrow()
})
