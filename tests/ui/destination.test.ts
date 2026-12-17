import { expect, it } from 'vitest'
import { consume, destination, remember } from '../../src/pages/destination'

it('restores one protected route only once', () => {
  remember('/p/proj-x?mode=design#hero')
  expect(consume()).toBe('/p/proj-x?mode=design#hero')
  expect(consume()).toBe('/projects')
  for (const path of ['/auth', 'https://example.net', '//example.org', '/p/../auth', '/p/%2F', '/new?x=%']) {
    expect(destination(path)).toBe('/projects')
  }
})
