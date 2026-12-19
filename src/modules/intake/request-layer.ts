// Request layer for provider calls.
//
// Enforces: AbortController deadline, retry with jittered backoff on 429 and 5xx
// only, circuit breaker, cancel on navigation (AbortController), size caps on
// inputs and outputs. Returns parsed, schema-validated data or a typed error.
// Never logs secrets.

import { ProviderError } from './provider'

export interface RequestLayerOptions {
  /** Fetch implementation (defaults to global fetch). */
  fetchImpl?: typeof fetch
  /** Max retry attempts. Default 3. */
  maxAttempts?: number
  /** Base delay in ms for exponential backoff. Default 500. */
  baseDelayMs?: number
  /** Maximum delay in ms. Default 8000. */
  maxDelayMs?: number
  /** Deadline in ms for the whole request. Default 30000. */
  deadlineMs?: number
  /** Maximum response body bytes. Default 200000 (~200KB). */
  maxResponseBytes?: number
  /** Maximum request body bytes. Default 100000 (~100KB). */
  maxRequestBytes?: number
  /** Circuit breaker: trips after this many failures. Default 5. */
  circuitThreshold?: number
  /** Circuit breaker cooldown in ms. Default 30000. */
  circuitCooldownMs?: number
}

export class CircuitOpenError extends Error {
  readonly code = 'CIRCUIT_OPEN'
  readonly recoverable = true
  constructor(message: string) {
    super(message)
    this.name = 'CircuitOpenError'
  }
}

export class RequestTimeoutError extends Error {
  readonly code = 'TIMEOUT'
  readonly recoverable = true
  constructor(message: string) {
    super(message)
    this.name = 'RequestTimeoutError'
  }
}

export class RequestTooLargeError extends Error {
  readonly code = 'TOO_LARGE'
  readonly recoverable = false
  constructor(message: string) {
    super(message)
    this.name = 'RequestTooLargeError'
  }
}

export class RequestUnavailableError extends Error {
  readonly code = 'UNAVAILABLE'
  readonly recoverable = true
  constructor(message: string) {
    super(message)
    this.name = 'RequestUnavailableError'
  }
}

export interface CircuitState {
  failures: number
  lastFailureTime: number | null
  state: 'closed' | 'open' | 'half-open'
}

export class RequestLayer {
  private fetchImpl: typeof fetch
  private maxAttempts: number
  private baseDelayMs: number
  private maxDelayMs: number
  private deadlineMs: number
  private maxResponseBytes: number
  private maxRequestBytes: number
  private circuitThreshold: number
  private circuitCooldownMs: number
  private circuits = new Map<string, CircuitState>()

  constructor(options: RequestLayerOptions = {}) {
    this.fetchImpl = options.fetchImpl ?? fetch
    this.maxAttempts = options.maxAttempts ?? 3
    this.baseDelayMs = options.baseDelayMs ?? 500
    this.maxDelayMs = options.maxDelayMs ?? 8000
    this.deadlineMs = options.deadlineMs ?? 30000
    this.maxResponseBytes = options.maxResponseBytes ?? 200000
    this.maxRequestBytes = options.maxRequestBytes ?? 100000
    this.circuitThreshold = options.circuitThreshold ?? 5
    this.circuitCooldownMs = options.circuitCooldownMs ?? 30000
  }

  /** Get or create circuit state for an endpoint key. */
  private circuit(key: string): CircuitState {
    let c = this.circuits.get(key)
    if (!c) {
      c = { failures: 0, lastFailureTime: null, state: 'closed' }
      this.circuits.set(key, c)
    }
    return c
  }

  private canProceed(circuit: CircuitState): boolean {
    if (circuit.state === 'closed') return true
    if (circuit.state === 'open') {
      const last = circuit.lastFailureTime
      if (last !== null && Date.now() - last >= this.circuitCooldownMs) {
        circuit.state = 'half-open'
        return true
      }
      return false
    }
    // A half-open probe is already running.
    return false
  }

  private recordFailure(circuit: CircuitState): void {
    circuit.failures++
    circuit.lastFailureTime = Date.now()
    if (circuit.failures >= this.circuitThreshold) {
      circuit.state = 'open'
    } else {
      circuit.state = 'closed'
    }
  }

  private recordSuccess(circuit: CircuitState): void {
    circuit.failures = 0
    circuit.lastFailureTime = null
    circuit.state = 'closed'
  }

  private delayMs(attempt: number): number {
    const exp = this.baseDelayMs * Math.pow(2, attempt - 1)
    if (exp >= this.maxDelayMs) return this.maxDelayMs
    const range = Math.min(Math.ceil(exp * 0.2), Math.floor(this.maxDelayMs - exp) + 1, 2 ** 31)
    if (range <= 1) return exp
    // Draw enough bits to cover the range and reject the unused tail.
    const mask = 2 ** Math.ceil(Math.log2(range)) - 1
    const bytes = new Uint8Array(4)
    const view = new DataView(bytes.buffer)
    let jitter: number
    do {
      crypto.getRandomValues(bytes)
      jitter = view.getUint32(0) & mask
    } while (jitter >= range)
    return exp + jitter
  }

  private isRetryable(status: number): boolean {
    return status === 429 || (status >= 500 && status < 600)
  }

  /**
   * Execute a provider request with deadline, retries, circuit breaker, and size caps.
   * `run` receives an AbortSignal and must return a Response-like object with
   * `ok`, `status`, `json()`, and `text()` methods.
   */
  async request<T>(
    key: string,
    input: RequestInfo | URL,
    init: RequestInit,
    parse: (json: unknown) => T,
    options?: Partial<RequestLayerOptions> & { signal?: AbortSignal },
  ): Promise<T> {
    const circuit = this.circuit(key)
    if (!this.canProceed(circuit)) {
      throw new CircuitOpenError(`Circuit breaker open for ${key}`)
    }

    const controller = new AbortController()
    const { signal } = controller
    const abort = () => { controller.abort() }
    const timeout = () => new RequestTimeoutError('Request cancelled or timed out')
    const external = new Set([init.signal, options?.signal])
    const deadline = setTimeout(abort, options?.deadlineMs ?? this.deadlineMs)
    const attempts = options?.maxAttempts ?? this.maxAttempts
    const limit = options?.maxResponseBytes ?? this.maxResponseBytes
    for (const source of external) {
      if (source?.aborted) abort()
      else source?.addEventListener('abort', abort)
    }
    if (typeof window !== 'undefined') window.addEventListener('pagehide', abort)
    const stopped = new Promise<never>((_, reject) => {
      signal.addEventListener('abort', () => { reject(timeout()) }, { once: true })
    })
    try {
      signal.throwIfAborted()
      if (
        !Number.isSafeInteger(attempts) ||
        attempts < 1 ||
        attempts > 10 ||
        !Number.isSafeInteger(limit) ||
        limit < 1
      )
        throw new RangeError('Invalid request limits')
      if (
        init.body != null &&
        (typeof init.body !== 'string' ||
          new TextEncoder().encode(init.body).length > (options?.maxRequestBytes ?? this.maxRequestBytes))
      ) {
        throw new RequestTooLargeError('Expected a bounded text request')
      }
      for (let attempt = 1; ; attempt++) {
        signal.throwIfAborted()
        const response = await Promise.race([this.fetchImpl(input, { ...init, signal }), stopped])
        if (!response.ok) {
          void response.body?.cancel().catch(() => undefined)
          if (this.isRetryable(response.status) && attempt < attempts) {
            let timer: ReturnType<typeof setTimeout> | undefined
            try {
              await Promise.race([
                stopped,
                new Promise<void>((resolve) => {
                  timer = setTimeout(resolve, this.delayMs(attempt))
                }),
              ])
            } finally {
              clearTimeout(timer)
            }
            continue
          }
          const code =
            response.status === 429
              ? 'RATE_LIMIT'
              : [401, 403].includes(response.status)
                ? 'AUTH'
                : 'INVALID_RESPONSE'
          throw new ProviderError(
            code,
            'Model request failed (' + response.status + ')',
            'provider-response',
            key,
            this.isRetryable(response.status),
          )
        }
        const reader = response.body?.getReader()
        if (!reader) throw new ProviderError('INVALID_RESPONSE', 'Empty response', 'provider-response', key)
        let bytes = 0
        let text = ''
        const decoder = new TextDecoder('utf-8', { fatal: true })
        try {
          if (Number(response.headers.get('content-length')) > limit)
            throw new RequestTooLargeError('Response exceeds cap')
          for (;;) {
            const chunk = await Promise.race([reader.read(), stopped])
            if (chunk.done) break
            bytes += chunk.value.byteLength
            if (bytes > limit) throw new RequestTooLargeError('Response exceeds cap')
            text += decoder.decode(chunk.value, { stream: true })
          }
          text += decoder.decode()
        } finally {
          void reader.cancel().catch(() => undefined)
        }
        signal.throwIfAborted()
        try {
          const result = parse(JSON.parse(text))
          this.recordSuccess(circuit)
          return result
        } catch {
          throw new ProviderError('INVALID_RESPONSE', 'Invalid model response', 'provider-response', key)
        }
      }
    } catch (error) {
      if (signal.aborted) {
        if (circuit.state === 'half-open') circuit.state = 'open'
        throw timeout()
      }
      this.recordFailure(circuit)
      if (error instanceof ProviderError || error instanceof RequestTooLargeError) throw error
      throw new ProviderError('NETWORK', 'Model request failed', 'provider', key)
    } finally {
      clearTimeout(deadline)
      if (typeof window !== 'undefined') window.removeEventListener('pagehide', abort)
      for (const source of external) source?.removeEventListener('abort', abort)
    }
  }
}

export const requestLayer = new RequestLayer()
