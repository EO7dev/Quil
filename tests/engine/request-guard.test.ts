import { afterEach, expect, it, vi } from 'vitest'
import { RequestLayer, RequestTimeoutError } from '../../src/modules/intake/request-layer'
import { createProjectState } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { request } from '../../src/engine/usecases/request'

afterEach(() => {
  vi.useRealTimers()
})

it('times out a transport that ignores abort and stops retry delays immediately', async () => {
  vi.useFakeTimers()
  const never = vi.fn(() => new Promise<Response>(() => {}))
  const layer = new RequestLayer({ fetchImpl: never, deadlineMs: 50 })
  const timed = expect(layer.request('one', '/', {}, String)).rejects.toBeInstanceOf(RequestTimeoutError)
  await vi.advanceTimersByTimeAsync(50)
  await timed
  const cancel = new AbortController()
  const busy = vi.fn(async () => new Response('private', { status: 429 }))
  const retry = new RequestLayer({ fetchImpl: busy })
  const stopped = expect(retry.request('two', '/', { signal: cancel.signal }, String)).rejects.toBeInstanceOf(
    RequestTimeoutError,
  )
  await vi.advanceTimersByTimeAsync(5)
  cancel.abort()
  await stopped
  expect(busy).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('does not retry a parse failure or expose provider detail', async () => {
  const fetchImpl = vi.fn(async () => new Response('{}'))
  await expect(
    new RequestLayer({ fetchImpl }).request('read', '/', {}, () => {
      throw Error('private')
    }),
  ).rejects.toMatchObject({ code: 'INVALID_RESPONSE' })
  expect(fetchImpl).toHaveBeenCalledTimes(1)
})

it('supersedes previous work and stops on disposal even if the model never settles', async () => {
  const store = new QuilStore(createProjectState('proj-guard' as never, 'Test'))
  const never = () => new Promise<never>(() => {})
  const first = request(store, 'same', undefined, never)
  const second = request(store, 'same', undefined, never)
  await expect(first).rejects.toMatchObject({ code: 'STALE' })
  store.dispose()
  await expect(second).rejects.toMatchObject({ code: 'ABORTED' })
})

it('rejects an already cancelled operation without starting a model or leaking its reason', async () => {
  const store = new QuilStore(createProjectState('proj-abort' as never, 'Test'))
  const model = vi.fn(async () => 'late')
  await expect(request(store, 'draft', AbortSignal.abort('private'), model)).rejects.toMatchObject({
    code: 'ABORTED', target: 'draft', message: 'Generation cancelled.',
  })
  expect(model).not.toHaveBeenCalled()
  store.dispose()
})
