import { afterEach, describe, expect, it, vi } from 'vitest'
import { getWaitlistConfig, joinWaitlist } from '../src/api'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
})
const signal = () => new AbortController().signal
const address = 'designer@example.test'
afterEach(() => vi.unstubAllGlobals())

function pendingFetch() {
  return vi.fn((_input: RequestInfo | URL, init?: RequestInit) => new Promise<Response>((_resolve, reject) => {
    const requestSignal = init?.signal
    if (!requestSignal) { reject(new Error('Missing abort signal')); return }
    if (requestSignal.aborted) { reject(requestSignal.reason); return }
    requestSignal.addEventListener('abort', () => reject(requestSignal.reason), { once: true })
  }))
}

describe('waitlist adversarial HTTP cases', () => {
  it('requires exactly HTTP 200 for configuration', async () => {
    for (const code of [201, 202, 206]) {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ enabled: true, privacyUrl: '/privacy' }, code)))
      expect(await getWaitlistConfig(signal())).toBeNull()
    }
  })
  it('rejects a success body with extra keys', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(json({ status: 'accepted', subscribed: true }, 202)))
    expect(await joinWaitlist(address, true, signal())).toBe('unavailable')
  })
  it('never retries an offline POST automatically', async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(json({ status: 'accepted' }, 202))
    vi.stubGlobal('fetch', fetcher)
    expect(await joinWaitlist(address, true, signal())).toBe('unavailable')
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(await joinWaitlist(address, true, signal())).toBe('accepted')
    expect(fetcher).toHaveBeenCalledTimes(2)
  })
  it('cancels a pending request when the caller aborts', async () => {
    const fetcher = pendingFetch()
    vi.stubGlobal('fetch', fetcher)
    const controller = new AbortController()
    const request = joinWaitlist(address, true, controller.signal)
    controller.abort()
    expect(await request).toBe('unavailable')
    expect(fetcher).toHaveBeenCalledTimes(1)
    expect(fetcher.mock.calls[0]?.[1]?.signal?.aborted).toBe(true)
  })
  it('aborts a hung POST at its real ten-second deadline without retry', async () => {
    const fetcher = pendingFetch()
    vi.stubGlobal('fetch', fetcher)
    const start = performance.now()
    expect(await joinWaitlist(address, true, signal())).toBe('unavailable')
    expect(performance.now() - start).toBeGreaterThanOrEqual(9500)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const requestSignal = fetcher.mock.calls[0]?.[1]?.signal
    expect(requestSignal?.aborted).toBe(true)
    expect(requestSignal?.reason).toMatchObject({ name: 'TimeoutError' })
  }, 20000)
})
