import { expect, it } from 'vitest'
import { demoProject, referenceProject } from '../../src/core'
import { exportReact } from '../../src/engine'

it('exports resolved exceptions in child order and keeps private data out', () => {
  const state = demoProject()
  state.brief = 'private brief'
  const button = state.nodes.get('el-demo-btn-1' as never)
  if (!button) throw Error('Missing demo button')
  button.props.label = '</button>{alert(1)}'
  const result = exportReact(state)
  expect(result).toEqual(exportReact(state))
  if (!result.ok) throw Error(result.error)
  expect(result.source).not.toContain('private brief')
  expect(result.source).not.toContain('</button>{alert')
  expect(result.source).toContain('#8B5CF6')
  expect(result.source).toContain('#868076')
  expect(result.source.indexOf('Save draft')).toBeLessThan(result.source.indexOf('Promo'))
})

it('fails closed on unresolved navigation and missing image bytes', () => {
  const state = referenceProject()
  expect(exportReact(state).ok).toBe(false)
  const page = state.pages.get('page-about' as never)
  const section = state.pages.get('page-home' as never)?.sectionIds.pop()
  if (!page || !section) throw Error('Missing reference pages')
  page.sectionIds.push(section)
  for (const node of state.nodes.values()) {
    if (node.id === page.sectionIds[0] || node.parentId === page.sectionIds[0]) node.pageId = page.id
  }
  expect(exportReact(state)).toMatchObject({ ok: false, error: expect.stringMatching(/image/i) })
})

it('keeps hostile text in string literals and emits no raw markup', () => {
  const state = demoProject()
  const button = state.nodes.get('el-demo-btn-1' as never)
  if (!button) throw Error('Missing demo button')
  button.props.label = '</button><script>alert("x")</script>'
  const result = exportReact(state)
  if (!result.ok) throw Error(result.error)
  expect(result.source).toContain('\\u003cscript\\u003e')
  expect(result.source).not.toMatch(/<\/?[a-z]/i)
})
