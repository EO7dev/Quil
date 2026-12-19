import { it, expect } from 'vitest'
import {
  applyCommand,
  buildSyntheticFixture,
  type ProjectState,
  type ElementId,
  type PageId,
  validateProject,
} from '../../src/core'
import { typography, exportReact } from '../../src/engine'
import { serializeProjectState, deserializeProjectState } from '../../src/persistence/indexeddb-repository'
const target = 'el-perf-0-0' as ElementId
const source = 'page-main' as PageId
function fixture() {
  let state = buildSyntheticFixture(2)
  state.nodes.get(target)!.props.text = 'Go 🙂 Go'
  let seq = 0
  function send(command: object) {
    const result = applyCommand(state, {
      ...(['undo', 'redo'].includes((command as { type: string }).type) ? {} : { baseRev: state.rev }),
      commandId: 'cmd-launch-' + ++seq,
      ...command,
    })
    if (result.ok) state = result.state
    return result
  }
  function edit(value: string | null, extra: object = {}) {
    return send({
      type: 'set_typography',
      targetId: target,
      targetRev: state.nodes.get(target)!.rev,
      property: 'fontFamily',
      scope: 'instance',
      value,
      ...extra,
    })
  }
  return { send, edit, get: () => state }
}
const range = { start: 6, end: 8 }
function families(state: ProjectState, id = target) {
  return typography(state, id).runs.map((run) => run.values.fontFamily)
}
it('retains Unicode ranges and scope precedence through undo, reload, copy and export', () => {
  const { edit, get, send } = fixture()
  expect(edit('Inter', { scope: 'global' }).ok).toBe(true)
  expect(edit('Archivo', { scope: 'page' })).toMatchObject({
    ok: false,
    error: { code: 'CONFLICT_NEEDS_CONFIRMATION' },
  })
  expect(edit('Archivo', { scope: 'page', confirmed: true }).ok).toBe(true)
  expect(edit('Space Mono', { range, confirmed: true }).ok).toBe(true)
  expect(families(get())).toEqual(['Archivo', 'Space Mono'])
  const before = get()
  expect(edit('Inter', { range: { start: 4, end: 5 }, confirmed: true }).ok).toBe(false)
  expect(edit('Inter', { range, targetRev: 99 }).ok).toBe(false)
  expect(send({ type: 'set_property', targetId: target, property: 'text', value: 'Go' }).ok).toBe(false)
  expect(get()).toBe(before)
  expect(edit(null, { range }).ok).toBe(true)
  expect(families(get())).toEqual(['Archivo'])
  expect(send({ type: 'undo' }).ok).toBe(true)
  expect(families(get())).toEqual(['Archivo', 'Space Mono'])
  const copy = { type: 'copy_design', sourcePageId: source, pageId: 'page-copy', name: 'Second' }
  expect(send(copy).ok).toBe(true)
  expect(send(copy).ok).toBe(false)
  const restored = deserializeProjectState(serializeProjectState(get()))
  const copied = [...restored.nodes.values()].find((n) => n.pageId === 'page-copy' && n.kind === 'text')!
  expect(families(restored, copied.id)).toEqual(['Archivo', 'Space Mono'])
  expect(validateProject(restored)).toEqual([])
  const output = exportReact(restored)
  if (!output.ok) throw Error(output.error)
  expect(output.source).toContain('@fontsource/space-mono')
  expect(output.source).toContain('span')
  expect(send({ type: 'undo' }).ok).toBe(true)
  expect(get().pages.size).toBe(1)
  expect(send({ type: 'redo' }).ok).toBe(true)
  expect(get().pages.size).toBe(2)
})
it('preserves both sides of an overlap and rejects incompatible weights atomically', () => {
  const { edit, get } = fixture()
  expect(edit('Space Mono', { range: { start: 0, end: 8 } }).ok).toBe(true)
  expect(edit('Inter', { range: { start: 3, end: 5 }, confirmed: true }).ok).toBe(true)
  expect(families(get())).toEqual(['Space Mono', 'Inter', 'Space Mono'])
  expect(typography(get(), target).mixed).toContain('fontFamily')
  expect(edit(null, { property: 'fontWeight', value: 500, confirmed: true }).ok).toBe(false)
})
it('copies sections independently and rejects unapproved templates', () => {
  const { send, get } = fixture()
  const args = { type: 'copy_design', sourcePageId: source, pageId: source, sectionId: 'sec-perf-0' }
  expect(send(args).ok).toBe(true)
  expect(get().nodes.size).toBe(4)
  expect(send({ ...args, pageId: 'missing' }).ok).toBe(false)
  expect(
    send({ ...args, sectionId: undefined, pageId: 'new', name: 'New', templatePurpose: 'Shop' }).ok,
  ).toBe(false)
  expect(get().nodes.size).toBe(4)
})

it('keeps page and project decisions through conflicting generation, approval, undo and reload', async () => {
  const { QuilStore, proposeCandidates, approveCandidate } = await import('../../src/engine')
  const { resolveElement } = await import('../../src/core')
  const store = new QuilStore(buildSyntheticFixture(3))
  function send(command: object) {
    const state = store.getState()
    const r = store.dispatch({ commandId: 'cmd-step-' + state.rev, baseRev: state.rev, ...command })
    if (!r.ok) throw Error(r.error.message)
  }
  send({
    type: 'set_property',
    targetId: target,
    property: 'color',
    value: '#223344',
    scope: { kind: 'global', targetType: 'text' },
  })
  send({ type: 'edit_intake_fact', scope: { kind: 'project' }, factId: 'brand-typeface', answer: 'Inter' })
  send({ type: 'copy_design', sourcePageId: source, pageId: 'page-second', name: 'Catalogue' })
  const second = [...store.getState().nodes.values()].find(
    (n) => n.pageId === 'page-second' && n.kind === 'text',
  )!
  send({
    type: 'set_property',
    targetId: second.id,
    property: 'color',
    value: '#334455',
    scope: { kind: 'page', targetType: 'text', pageId: second.pageId },
  })
  const sibling = [...store.getState().nodes.values()].find(n =>
    n.pageId === second.pageId && n.kind === 'text' && n.id !== second.id)!
  send({
    type: 'set_typography', property: 'fontFamily', value: 'Archivo', scope: 'instance',
    targetId: sibling.id, targetRev: sibling.rev, range: { start: 0, end: 3 }, confirmed: true,
  })
  send({
    type: 'set_property', targetId: second.id, property: 'fontWeight', value: 700,
    scope: { kind: 'page', targetType: 'text', pageId: second.pageId },
  })
  const snapshot = store.getState()
  const rules = [...snapshot.decisions.keys()]
  const result = await proposeCandidates({
    store,
    target: { id: second.id, targetType: 'text', rev: snapshot.nodes.get(second.id)!.rev },
    instruction: 'Refresh copy',
    provider: {
      async proposeVariants({ context }) {
        expect(context.project.brief).toContain('Inter')
        expect(context.nearby?.[0]?.style.color).toBe('#334455')
        expect(context.target.props.color).toBe('#334455')
        return {
          candidates: [
            {
              componentDefId: 'text',
              props: { color: '#ff0000', fontWeight: 400, text: 'Fresh copy' },
              uses: [],
              deviatesFrom: [],
              explanation: 'Clarity',
            },
          ],
        }
      },
    },
  })
  if (!result.ok) throw Error(result.error.code)
  expect(result.candidates[0]?.props).toEqual({ text: 'Fresh copy' })
  expect(approveCandidate({ store, candidate: result.candidates[0]!, scope: 'instance' }).ok).toBe(true)
  expect(store.dispatch({ type: 'undo', commandId: 'cmd-undo' }).ok).toBe(true)
  expect(store.dispatch({ type: 'redo', commandId: 'cmd-redo' }).ok).toBe(true)
  const saved = deserializeProjectState(serializeProjectState(store.getState()))
  expect([...saved.decisions.keys()]).toEqual(expect.arrayContaining(rules))
  expect(resolveElement(saved, second.id)).toMatchObject({
    result: { props: { text: 'Fresh copy', color: '#334455', fontWeight: 700 } },
  })
  const output = exportReact(saved)
  if (!output.ok) throw Error(output.error)
  expect(output.source).toContain('Archivo')
  expect(output.source).toContain('Fresh copy')
  expect(typography(saved, sibling.id).runs[0]?.values.fontFamily).toBe('Archivo')
  expect(typography(saved, target).runs[0]?.values.fontFamily).toBe('Inter')
  expect(resolveElement(saved, target)).toMatchObject({ result: { props: { color: '#223344' } } })
})

it('rejects malformed stored ranges instead of silently treating them as whole text', () => {
  const { edit, get } = fixture()
  expect(edit('Inter', { range }).ok).toBe(true)
  const corrupted = structuredClone(get())
  const rule = [...corrupted.decisions.values()].at(0)
  if (!rule) throw Error('Missing range decision')
  Object.assign(rule, { range: null })
  expect(() => typography(corrupted, target)).toThrow()
  expect(validateProject(corrupted).length).toBeGreaterThan(0)
})

it('refuses to retarget text when grapheme segmentation is unavailable', () => {
  const { get } = fixture()
  const descriptor = Object.getOwnPropertyDescriptor(Intl, 'Segmenter')
  if (!descriptor) throw Error('Expected Unicode support in the test runtime')
  try {
    Object.defineProperty(Intl, 'Segmenter', { value: undefined, configurable: true })
    expect(() => typography(get(), target, range)).toThrow(/complete characters|safely select/)
  } finally {
    Object.defineProperty(Intl, 'Segmenter', descriptor)
  }
})
