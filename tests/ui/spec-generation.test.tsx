import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { createProjectState, type PageId } from '../../src/core'
import { QuilStore } from '../../src/engine'
import { SpecFlow } from '../../src/app/intake-flow/SpecFlow'

vi.mock('../../src/engine/ai/provider-config', async importOriginal => {
  const original = await importOriginal<typeof import('../../src/engine/ai/provider-config')>()
  const { sectionVariants } = await import('../fixtures/section-variants')
  return { ...original, resolveVariantProvider: () => sectionVariants, resolveIntakeProvider: () => ({}) }
})
afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('previews without writing, retains failed rejections and records the eventual choice', async () => {
  const store = new QuilStore(createProjectState('proj-tabs' as never, 'Test'))
  const pageId = 'page-a' as PageId
  const spec = { pageId, name: 'A', purpose: 'Compare plans', version: 1, sections: [{
    key: 'plans', role: 'pricing', purpose: 'Compare plans', goal: 'Choose', layout: 'centered',
    elements: [{ key: 'cta', kind: 'button', required: true, purpose: 'Buy' }],
  }] }
  for (const command of [{ type: 'add_page', name: 'A' }, { type: 'set_page_spec', spec },
    { type: 'approve_page_spec', baseSpecVersion: 1 }]) {
    const result = store.dispatch({ ...command, commandId: 'cmd-' + command.type, pageId, baseRev: store.getState().rev })
    if (!result.ok) throw Error(result.error.message)
  }
  render(<SpecFlow store={store} />)
  fireEvent.click(screen.getByRole('button', { name: 'A' }))
  fireEvent.click(screen.getByTestId('generate-variants'))
  await screen.findByRole('heading', { name: '3 variants' })
  const before = store.getState()
  fireEvent.click(screen.getAllByText('Preview')[1] as HTMLElement)
  expect(screen.getByText(/layout .*grid-3/)).toBeTruthy()
  expect(store.getState()).toBe(before)
  vi.spyOn(store, 'dispatch').mockReturnValueOnce({ ok: false,
    error: { code: 'READ_ONLY', message: 'Blocked', rule: 'writer', target: 'store' } })
  fireEvent.click(screen.getAllByText('Reject')[1] as HTMLElement)
  expect(screen.getByRole('alert').textContent).toMatch(/read-only/i)
  expect(store.getState()).toBe(before)
  fireEvent.click(screen.getAllByText('Reject')[1] as HTMLElement)
  expect(store.getState().candidateTrail[1]?.outcome).toBe('rejected')
  expect(screen.queryByRole('alert')).toBeNull()
  fireEvent.click(screen.getAllByText('Approve')[0] as HTMLElement)
  expect(store.getState().candidateTrail[0]?.outcome).toBe('approved')
})
