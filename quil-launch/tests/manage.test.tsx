// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { Manage } from '../src/Manage'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); history.replaceState(null, '', '/') })

it.each(['confirm', 'unsubscribe'] as const)('requires an explicit %s click and leaves failed links retryable', async action => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ status: 'wrong' }))
    .mockResolvedValueOnce(Response.json({ status: 'done' }))
  vi.stubGlobal('fetch', fetcher)
  history.replaceState(null, '', '/' + action + '#example')
  render(<Manage action={action} />)
  expect(fetcher).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button'))
  await screen.findByText(/Could not verify/)
  expect(location.hash).toBe('#example')
  expect(fetcher).toHaveBeenCalledWith('/api/waitlist/action', expect.objectContaining({
    method: 'POST', body: JSON.stringify({ action, token: 'example' }),
  }))
  fireEvent.click(screen.getByRole('button'))
  await screen.findByText(action === 'confirm' ? 'Your email is confirmed.' : 'You have been unsubscribed.')
  expect(location.hash).toBe('')
  expect(screen.queryByRole('button')).toBeNull()
})
