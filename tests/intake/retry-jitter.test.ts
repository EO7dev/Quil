import { expect, it, vi } from 'vitest'
import { RequestLayer } from '../../src/modules/intake/request-layer'

it('rejects out-of-range jitter and retries once within the delay cap', async () => {
  vi.useFakeTimers()
  // The inclusive interval 500–550 needs six bits. Discard 63, accept 50.
  const samples = [63, 50]
  const random = vi.fn((buffer: Uint8Array) => {
    const value = samples.shift()
    if (value === undefined) throw new Error('Unexpected extra draw')
    new DataView(buffer.buffer).setUint32(0, value)
    return buffer
  })
  vi.stubGlobal('crypto', { getRandomValues: random })
  try {
    const fetchImpl = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(new Response(null, { status: 429 }))
      .mockResolvedValueOnce(new Response('true'))
    const layer = new RequestLayer({ fetchImpl, baseDelayMs: 500, maxDelayMs: 550 })
    const result = layer.request('test', '/api/llm', {}, value => value)
    await vi.advanceTimersByTimeAsync(549)
    expect(fetchImpl).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(1)
    await expect(result).resolves.toBe(true)
    expect(random).toHaveBeenCalledTimes(2)
    expect(fetchImpl).toHaveBeenCalledTimes(2)
  } finally {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  }
})
