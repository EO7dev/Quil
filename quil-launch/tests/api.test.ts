import { afterEach, describe, expect, it, vi } from 'vitest'
import { getWaitlistConfig, joinWaitlist } from '../src/api'
const signal = () => new AbortController().signal
const response = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
afterEach(() => vi.unstubAllGlobals())
describe('public waitlist contract', () => {
  it('fails closed if backend is missing, malformed or returns an unsafe privacy link', async () => {
    for (const payload of [{ enabled: 'true', privacyUrl: '/privacy' }, { enabled: true, privacyUrl: '//external.test' }, { enabled: true, privacyUrl: '/\\external.test' }, { enabled: true, privacyUrl: '/privacy', secret: 'unexpected' }]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(payload)))
      expect(await getWaitlistConfig(signal())).toBeNull()
    }
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    expect(await getWaitlistConfig(signal())).toBeNull()
  })
  it('accepts valid public configuration including disabled state', async () => {
    const expected = { enabled: false, privacyUrl: '/privacy' }
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(expected)))
    expect(await getWaitlistConfig(signal())).toEqual(expected)
  })
  it('never sends missing consent or invalid email', async () => {
    const fetcher = vi.fn()
    vi.stubGlobal('fetch', fetcher)
    expect(await joinWaitlist('invalid', true, signal())).toBe('invalid')
    expect(await joinWaitlist('designer@example.test', false, signal())).toBe('invalid')
    expect(fetcher).not.toHaveBeenCalled()
  })
  it('uses a bounded same-origin POST and a strict accepted response', async () => {
    const fetcher = vi.fn().mockResolvedValue(response({ status: 'accepted' }, 202))
    vi.stubGlobal('fetch', fetcher)
    expect(await joinWaitlist(' designer@example.test ', true, signal())).toBe('accepted')
    expect(fetcher).toHaveBeenCalledWith('/api/waitlist', expect.objectContaining({
      method: 'POST', credentials: 'same-origin', redirect: 'error',
      body: JSON.stringify({ email: 'designer@example.test', consent: true })
    }))
  })
  it('does not claim success for HTML fallback, invalid JSON or provider failures', async () => {
    for (const r of [new Response('<html></html>', { status: 200 }), response({ status: 'wrong' }, 202), new Response('not json', { status: 202 }), response({}, 503)]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(r))
      expect(await joinWaitlist('designer@example.test', true, signal())).toBe('unavailable')
    }
  })
  it('handles rate limits and validation errors without exposing provider messages', async () => {
    for (const [code, expected] of [[429, 'rate-limited'], [400, 'invalid'], [422, 'invalid']] as const) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ message: 'internal details' }, code)))
      expect(await joinWaitlist('designer@example.test', true, signal())).toBe(expected)
    }
  })
})
