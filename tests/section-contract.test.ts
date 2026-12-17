import { expect, it } from 'vitest'
import { patternNames, patternRequest } from '../src/core/section-patterns'
import { sectionVariants } from './fixtures/section-variants'

const request = { key: 'plans', pattern: 'pricing', purpose: 'Compare tiers', copy: ['Basic', 'Team', 'Scale'] }

it('rejects missing, unsafe or oversized pattern data', () => {
  const { key, purpose, pattern } = request
  expect(patternRequest.safeParse({ key, purpose, pattern }).success).toBe(false)
  for (const change of [
    { elementId: 'external' }, { pattern: 'constructor' }, { layout: 'float' },
    { copy: [] }, { copy: Array(13).fill('tier') }, { copy: ['', 'B', 'C'] },
    { copy: ['x'.repeat(281), 'B', 'C'] }, { copy: ['A', 'B', 'C\u200B'] },
  ]) expect(patternRequest.safeParse({ ...request, ...change }).success).toBe(false)
})

it('accepts exactly the ten named patterns with or without a supported layout', () => {
  const names = ['hero', 'features', 'pricing', 'testimonials', 'faq', 'contact', 'cta',
    'footer', 'product-showcase', 'logo-cloud']
  expect([...patternNames].sort()).toEqual(names.sort())
  for (const pattern of names) {
    const input = { ...request, pattern, copy: ['x'.repeat(280), 'Team', 'Scale'] }
    expect(patternRequest.parse(input)).toEqual(input)
    for (const layout of ['stack', 'centered', 'split', 'grid-2', 'grid-3', 'list']) {
      expect(patternRequest.parse({ ...input, layout }).layout).toBe(layout)
    }
  }
})

it('supplies three distinct section layouts with an intentional color conflict', async () => {
  const { candidates } = await sectionVariants.proposeVariants()
  expect(candidates.map(({ componentDefId, props }) => [componentDefId, props])).toEqual(
    ['split', 'grid-3', 'stack'].map(layout => ['section', { layout, bgColor: '#ff0000' }]))
})
