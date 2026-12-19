import type { QuilStore } from '../store'

const reasons = {
  TIMEOUT: 'The model request timed out. Retry the request.',
  ABORTED: 'Generation cancelled.',
  STALE: 'The design changed. Review the current selection and try again.',
  AUTH: 'The provider rejected the API key. Review model settings.',
  CONFIG: 'Check model settings and endpoint.',
  NOT_FOUND: 'Model or endpoint unavailable. Check model settings.',
  PROVIDER: 'The model service is unavailable. Retry shortly.',
  TOO_LARGE: 'The response was too large. Request fewer changes.',
  RATE_LIMITED: 'The model is busy. Wait before retrying.',
  CONFIGURATION: 'Check the model connection and credentials.',
  INVALID_RESPONSE: 'The model returned an invalid result. Retry or change the instruction.',
  CONTEXT_LIMIT: 'Required context is too large. Shorten the brief or instruction.',
  NO_CHANGES: 'No unlocked changes are available. Review the selected rules.',
  NETWORK: 'Provider endpoint unreachable. Check the connection and retry.',
}
export type FailureCode = keyof typeof reasons
export class GenerationFailure extends Error {
  readonly retryable: boolean
  readonly code: FailureCode
  readonly target: string
  constructor(code: FailureCode, target: string) {
    super(reasons[code])
    this.code = code
    this.target = target
    this.retryable = ['NETWORK', 'TIMEOUT', 'RATE_LIMITED', 'INVALID_RESPONSE'].includes(code)
  }
}

export function failure(error: unknown, target: string) {
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined
  if (error instanceof DOMException && error.name === 'AbortError')
    return new GenerationFailure('ABORTED', target)
  if (typeof code === 'string' && Object.prototype.hasOwnProperty.call(reasons, code))
    return new GenerationFailure(code as FailureCode, target)
  switch (code) {
    case 429:
      return new GenerationFailure('RATE_LIMITED', target)
    case 'CANCELLED':
      return new GenerationFailure('ABORTED', target)
    case 'UNAUTHORIZED':
    case 'INVALID_KEY':
    case 401:
    case 403:
      return new GenerationFailure('CONFIGURATION', target)
    case 'NETWORK_ERROR':
      return new GenerationFailure('NETWORK', target)
    default:
      return new GenerationFailure('INVALID_RESPONSE', target)
  }
}

// Both contenders in the request race accept the same signal. Cancellation
// can only reject and never supplies a fallback value for the operation.
function cancellationTask<T>(key: string) {
  return (signal: AbortSignal) =>
    new Promise<T>((_, reject) => {
      signal.addEventListener(
        'abort',
        () => {
          const reason: unknown = signal.reason
          reject(reason instanceof GenerationFailure ? reason : new GenerationFailure('ABORTED', key))
        },
        { once: true },
      )
    })
}

type RequestTask<T> = ReturnType<typeof cancellationTask<T>>

// Only the latest request for a given workspace and operation may publish.
// Race cancellation even when an injected adapter ignores AbortSignal.
const active = new WeakMap<QuilStore, Map<string, AbortController>>()
export async function request<T>(
  store: QuilStore,
  key: string,
  signal: AbortSignal | undefined,
  run: RequestTask<T>,
  timeout = 30000,
): Promise<T> {
  const snapshot = store.getState()
  const jobs = active.get(store) ?? new Map<string, AbortController>()
  if (signal?.aborted === true || store.closedSignal.aborted) throw new GenerationFailure('ABORTED', key)
  active.set(store, jobs)
  const controller = new AbortController()
  const previous = jobs.get(key)
  jobs.set(key, controller)
  previous?.abort(new GenerationFailure('STALE', key))
  const cancel = () => {
    controller.abort(new GenerationFailure('ABORTED', key))
  }
  const stale = () => {
    controller.abort(new GenerationFailure('STALE', key))
  }
  const unsubscribe = store.subscribe(stale)
  signal?.addEventListener('abort', cancel)
  store.closedSignal.addEventListener('abort', cancel)
  const timer = setTimeout(() => {
    controller.abort(new GenerationFailure('TIMEOUT', key))
  }, timeout)
  const stopped = cancellationTask<T>(key)(controller.signal)
  try {
    controller.signal.throwIfAborted()
    const result = await Promise.race([run(controller.signal), stopped])
    controller.signal.throwIfAborted()
    if (store.getState() !== snapshot || jobs.get(key) !== controller)
      throw new GenerationFailure('STALE', key)
    return result
  } catch (error) {
    controller.signal.throwIfAborted()
    throw error
  } finally {
    clearTimeout(timer)
    unsubscribe()
    signal?.removeEventListener('abort', cancel)
    store.closedSignal.removeEventListener('abort', cancel)
    if (jobs.get(key) === controller) jobs.delete(key)
  }
}
