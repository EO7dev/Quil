// Shared LLM transport — adversarial-first tests with a fake fetch. No real
// network anywhere. For each provider: exact URL, headers (including
// Anthropic's dangerous-direct-browser-access opt-in), body contains the
// model, response parsing, every error mapping, key redaction in thrown
// errors, abort/deadline behaviour, and the oversized-response cap.

import { describe, expect, it, vi } from 'vitest'
import {
  complete,
  createComplete,
  TransportError,
  ANTHROPIC_DEFAULT_BASE_URL,
  OPENAI_DEFAULT_BASE_URL,
  type LlmConfig,
} from '../../src/engine/ai/llm-transport'

const KEY = 'sk-ant-test-key-0123456789abcdefghij'

const ANTHROPIC: LlmConfig = {
  provider: 'anthropic',
  baseUrl: 'https://provider.example.com/',
  model: 'claude-sonnet-5-5',
  apiKey: KEY,
}

const OPENAI: LlmConfig = {
  provider: 'openai',
  baseUrl: 'https://openai-compatible.example.com/v1',
  model: 'vendor/model-id',
  apiKey: KEY,
}

const NVIDIA: LlmConfig = {
  provider: 'openai',
  providerId: 'nvidia',
  protocol: 'openai-compatible',
  baseUrl: 'https://integrate.api.nvidia.com/v1',
  model: 'nvidia/nemotron-3-nano-30b-a3b',
  apiKey: KEY,
}

const CUSTOM_COMPATIBLE: LlmConfig = {
  provider: 'openai',
  providerId: 'my-gateway',
  protocol: 'openai-compatible',
  baseUrl: 'https://gateway.example.com/v1',
  model: 'vendor/model-id',
  apiKey: KEY,
}

const REQ = { system: 'You are Quil’s intake engine.', user: 'hello', maxTokens: 64 }

interface Captured {
  url: string
  headers: Record<string, string>
  body: Record<string, unknown>
  signal: AbortSignal | null
}

/** fetch stand-in that records the request and replies with the given body. */
function makeFetch(
  body: string | (() => Promise<string>),
  captured: Captured,
  status = 200,
  headers: Record<string, string> = { 'content-type': 'application/json' }
) {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    captured.url = String(input)
    captured.headers = Object.fromEntries(new Headers(init?.headers).entries())
    captured.body = init?.body ? JSON.parse(String(init.body)) : {}
    captured.signal = (init?.signal as AbortSignal) ?? null
    const text = typeof body === 'function' ? await body() : body
    return new Response(text, { status, headers })
  }) as unknown as typeof fetch
}

/** Await a promise expected to reject with a TransportError. */
async function errOf(p: Promise<unknown>): Promise<TransportError> {
  try {
    await p
  } catch (e) {
    return e as TransportError
  }
  throw new Error('expected the promise to reject')
}

function anthropicEnvelope(text: string): string {
  return JSON.stringify({ content: [{ type: 'text', text }] })
}

function openaiEnvelope(text: string): string {
  return JSON.stringify({ choices: [{ message: { role: 'assistant', content: text } }] })
}

describe('transport — anthropic branch', () => {
  it('posts to {base}/v1/messages with the required headers, including browser access', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(anthropicEnvelope('ok'), captured) })
    const out = await c(ANTHROPIC, REQ)

    expect(out).toBe('ok')
    expect(captured.url).toBe('https://provider.example.com/v1/messages')
    expect(captured.headers['x-api-key']).toBe(KEY)
    expect(captured.headers['anthropic-version']).toBe('2023-06-01')
    expect(captured.headers['anthropic-dangerous-direct-browser-access']).toBe('true')
    expect(captured.headers['content-type']).toBe('application/json')
    // The key never travels in the URL or the body.
    expect(captured.url).not.toContain(KEY)
    expect(JSON.stringify(captured.body)).not.toContain(KEY)
  })

  it('body carries model, system, one user message and the token cap', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(anthropicEnvelope('ok'), captured) })
    await c(ANTHROPIC, REQ)

    expect(captured.body.model).toBe('claude-sonnet-5-5')
    expect(captured.body.system).toBe(REQ.system)
    expect(captured.body.max_tokens).toBe(64)
    const messages = captured.body.messages as Array<{ role: string; content: string }>
    expect(messages).toEqual([{ role: 'user', content: REQ.user }])
  })

  it('joins multiple text blocks and defaults the base URL when empty', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(JSON.stringify({ content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }), captured) })
    const out = await c({ ...ANTHROPIC, baseUrl: '' }, REQ)
    expect(out).toBe('a\nb')
    expect(captured.url).toBe(`${ANTHROPIC_DEFAULT_BASE_URL}/v1/messages`)
  })

  it('fails closed on an empty content envelope', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(JSON.stringify({ content: [] }), captured) })
    await expect(c(ANTHROPIC, REQ)).rejects.toThrow(/no text/)
  })
})

describe('transport — openai-compatible branch', () => {
  it('routes NVIDIA through the same-origin proxy to avoid provider CORS', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('nvidia ok'), captured) })
    await expect(c(NVIDIA, REQ)).resolves.toBe('nvidia ok')
    expect(captured.url).toBe('/api/llm')
    expect(captured.headers.authorization).toBe(`Bearer ${KEY}`)
    expect(captured.body.model).toBe(NVIDIA.model)
    expect(JSON.stringify(captured.body)).not.toContain(KEY)
  })

  it('posts to {base}/chat/completions with Bearer auth and system+user messages', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('hi there'), captured) })
    const out = await c(OPENAI, REQ)

    expect(out).toBe('hi there')
    expect(captured.url).toBe('https://openai-compatible.example.com/v1/chat/completions')
    expect(captured.headers['authorization']).toBe(`Bearer ${KEY}`)
    expect(captured.headers['x-api-key']).toBeUndefined()
    const messages = captured.body.messages as Array<{ role: string; content: string }>
    expect(messages).toEqual([
      { role: 'system', content: REQ.system },
      { role: 'user', content: REQ.user },
    ])
    expect(captured.body.model).toBe('vendor/model-id')
    // Compatible servers expect max_tokens; only OpenAI's own host gets the new name.
    expect(captured.body.max_tokens).toBe(64)
    expect(captured.body.max_completion_tokens).toBeUndefined()
  })

  it('uses max_completion_tokens on api.openai.com itself', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('ok'), captured) })
    await c({ ...OPENAI, baseUrl: 'https://api.openai.com/v1' }, REQ)
    expect(captured.body.max_completion_tokens).toBe(64)
    expect(captured.body.max_tokens).toBeUndefined()
    expect(captured.url).toBe('https://api.openai.com/v1/chat/completions')
  })

  it('routes an explicitly compatible custom provider through the shared protocol', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('gateway ok'), captured) })
    await expect(c(CUSTOM_COMPATIBLE, REQ)).resolves.toBe('gateway ok')
    expect(captured.url).toBe('https://gateway.example.com/v1/chat/completions')
    expect(captured.headers.authorization).toBe(`Bearer ${KEY}`)
    expect(captured.body.max_tokens).toBe(64)
    expect(captured.body.max_completion_tokens).toBeUndefined()
  })

  it('defaults the base URL to OpenAI v1 when empty', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('ok'), captured) })
    await c({ ...OPENAI, baseUrl: '' }, REQ)
    expect(captured.url).toBe(`${OPENAI_DEFAULT_BASE_URL}/chat/completions`)
  })

  it('fails closed when choices[0].message.content is empty', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(JSON.stringify({ choices: [{ message: { content: '' } }] }), captured) })
    await expect(c(OPENAI, REQ)).rejects.toThrow(/no text/)
  })

  it('names reasoning exhaustion when reasoning_content is present but content is empty', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({
      fetchImpl: makeFetch(JSON.stringify({ choices: [{ message: { content: '', reasoning_content: 'Let me think…' } }] }), captured),
    })
    const error = await errOf(c(OPENAI, REQ))
    expect(error.code).toBe('INVALID_RESPONSE')
    expect(error.message).toMatch(/token budget on reasoning/)
  })

  it('disables thinking on NVIDIA hosts only when the request asks for it (connection probe)', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('ok'), captured) })
    await c(NVIDIA, { ...REQ, disableThinking: true })
    expect(captured.url).toBe('/api/llm')
    expect(captured.body.chat_template_kwargs).toEqual({ thinking: false })
  })

  it('keeps normal reasoning behaviour for NVIDIA intake/generation requests (no probe flag)', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('ok'), captured) })
    await c(NVIDIA, REQ)
    expect(captured.body.chat_template_kwargs).toBeUndefined()
  })

  it('never sends chat_template_kwargs to non-NVIDIA compatible hosts', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(openaiEnvelope('ok'), captured) })
    await c(OPENAI, REQ)
    expect(captured.body.chat_template_kwargs).toBeUndefined()
  })

  it('stays a typed INVALID_RESPONSE when reasoning_content is not a string', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({
      fetchImpl: makeFetch(JSON.stringify({ choices: [{ message: { content: '', reasoning_content: { parts: ['x'] } } }] }), captured),
    })
    const error = await errOf(c(OPENAI, REQ))
    expect(error).toBeInstanceOf(TransportError)
    expect(error.code).toBe('INVALID_RESPONSE')
    expect(error.message).toMatch(/no text/)
  })

  it('stays a typed INVALID_RESPONSE when content is not a string', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({
      fetchImpl: makeFetch(JSON.stringify({ choices: [{ message: { content: [{ type: 'text', text: 'a' }] } }] }), captured),
    })
    const error = await errOf(c(OPENAI, REQ))
    expect(error).toBeInstanceOf(TransportError)
    expect(error.code).toBe('INVALID_RESPONSE')
    expect(error.message).toMatch(/no text/)
  })
})

describe('transport — error mapping', () => {
  const cases: Array<{ status: number; code: string; recoverable: boolean; match: RegExp }> = [
    { status: 401, code: 'AUTH', recoverable: false, match: /API key rejected/ },
    { status: 403, code: 'AUTH', recoverable: false, match: /API key rejected/ },
    { status: 404, code: 'NOT_FOUND', recoverable: false, match: /Model or endpoint not found/ },
    { status: 429, code: 'RATE_LIMITED', recoverable: true, match: /rate limited/i },
    { status: 500, code: 'PROVIDER', recoverable: true, match: /Provider error \(500\)/ },
    { status: 503, code: 'PROVIDER', recoverable: true, match: /Provider error \(503\)/ },
  ]

  for (const { status, code, recoverable, match } of cases) {
    it(`maps ${status} → ${code} (recoverable=${recoverable})`, async () => {
      for (const config of [ANTHROPIC, OPENAI]) {
        const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
        const c = createComplete({ fetchImpl: makeFetch('upstream exploded', captured, status) })
        const error = await errOf(c(config, REQ))
        expect(error).toBeInstanceOf(TransportError)
        expect(error.code).toBe(code)
        expect(error.recoverable).toBe(recoverable)
        expect(error.message).toMatch(match)
      }
    })
  }

  it('maps a network/CORS failure to a clear message, not a raw TypeError', async () => {
    const fetcher = (async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    const c = createComplete({ fetchImpl: fetcher })
    const error = await errOf(c(ANTHROPIC, REQ))
    expect(error).toBeInstanceOf(TransportError)
    expect(error.code).toBe('NETWORK')
    expect(error.recoverable).toBe(true)
    expect(error.message).toMatch(/Could not reach the provider/)
    expect(error.message).not.toMatch(/TypeError/)
  })

  it('fails closed on a non-JSON success body', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch('<html>not json</html>', captured) })
    const error = await errOf(c(ANTHROPIC, REQ))
    expect(error.code).toBe('INVALID_RESPONSE')
  })

  it('rejects an oversized response via content-length', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({
      fetchImpl: makeFetch(anthropicEnvelope('ok'), captured, 200, { 'content-length': String(500000) }),
      maxResponseBytes: 200000,
    })
    const error = await errOf(c(ANTHROPIC, REQ))
    expect(error.code).toBe('TOO_LARGE')
    expect(error.recoverable).toBe(false)
  })

  it('rejects an oversized response when the actual body exceeds the cap (no content-length)', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const bigText = 'x'.repeat(60000)
    const c = createComplete({
      fetchImpl: makeFetch(anthropicEnvelope(bigText), captured),
      maxResponseBytes: 1000,
    })
    const error = await errOf(c(ANTHROPIC, REQ))
    expect(error.code).toBe('TOO_LARGE')
    expect(error.recoverable).toBe(false)
  })
})

describe('transport — key redaction', () => {
  it('redacts the key from error bodies echoing it back (bearer and header echoes)', async () => {
    for (const config of [ANTHROPIC, OPENAI]) {
      const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
      const leakBody = `denied; Authorization: Bearer ${KEY}; x-api-key: ${KEY}; sk-ant-extra-abcdefghijklmnop1234`
      const c = createComplete({ fetchImpl: makeFetch(leakBody, captured, 401) })
      const error = await errOf(c(config, REQ))
      expect(error.message).not.toContain(KEY)
      expect(error.message).not.toContain('sk-ant-extra-abcdefghijklmnop1234')
      expect(error.message).toContain('[REDACTED KEY]')
    }
  })

  it('redacts even a key that matches no sk- pattern (literal strip)', async () => {
    const weird: LlmConfig = { provider: 'openai', baseUrl: 'https://p.example.com/v1', model: 'm', apiKey: 'ZZZ-UNUSUAL-KEY-9876' }
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(`denied: ZZZ-UNUSUAL-KEY-9876 was rejected`, captured, 401) })
    const error = await errOf(c(weird, REQ))
    expect(error.message).not.toContain('ZZZ-UNUSUAL-KEY-9876')
    expect(error.message).toContain('[REDACTED KEY]')
  })
})

describe('transport — config gate', () => {
  it('fails on an empty key, an empty model, a bad URL and an unknown provider', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch('ok', captured) })
    await expect(c({ ...ANTHROPIC, apiKey: ' ' }, REQ)).rejects.toThrow(/API key is missing/)
    await expect(c({ ...ANTHROPIC, model: '' }, REQ)).rejects.toThrow(/Model name is missing/)
    await expect(c({ ...ANTHROPIC, baseUrl: 'not-a-url' }, REQ)).rejects.toThrow(/http\(s\)/)
    await expect(c({ ...ANTHROPIC, providerId: 'cohere' }, REQ)).rejects.toThrow(/protocol/i)
    await expect(c({ ...ANTHROPIC, protocol: 'unsupported' as never }, REQ)).rejects.toThrow(/protocol/i)
    // No fetch ever happened for these config failures.
    expect(captured.url).toBe('')
  })
})

describe('transport — deadline and abort', () => {
  it('rejects with TIMEOUT when the deadline fires first', async () => {
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      await new Promise((resolve) => setTimeout(resolve, 120))
      // Real fetch rejects when its signal aborts mid-flight.
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      return new Response(anthropicEnvelope('too late'), { status: 200 })
    }) as unknown as typeof fetch
    const c = createComplete({ fetchImpl: fetcher, deadlineMs: 40 })
    const error = await errOf(c(ANTHROPIC, REQ))
    expect(error.code).toBe('TIMEOUT')
    expect(error.recoverable).toBe(true)
  })

  it('rejects with CANCELLED when the caller signal fires first', async () => {
    const controller = new AbortController()
    const fetcher = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      await new Promise((resolve) => setTimeout(resolve, 120))
      // Real fetch rejects when its signal aborts mid-flight.
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      return new Response(anthropicEnvelope('too late'), { status: 200 })
    }) as unknown as typeof fetch
    const c = createComplete({ fetchImpl: fetcher, deadlineMs: 5000 })
    const pending = c(ANTHROPIC, { ...REQ, signal: controller.signal })
    controller.abort()
    const error = await errOf(pending)
    expect(error.code).toBe('CANCELLED')
    expect(error.recoverable).toBe(true)
  })

  it('rejects immediately when the caller signal is already aborted', async () => {
    const controller = new AbortController()
    controller.abort()
    const fetcher = vi.fn(async () => new Response(anthropicEnvelope('ok'), { status: 200 })) as unknown as typeof fetch
    const c = createComplete({ fetchImpl: fetcher })
    const error = await errOf(c(ANTHROPIC, { ...REQ, signal: controller.signal }))
    expect(error.code).toBe('CANCELLED')
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('clears the deadline timer after a successful response', async () => {
    const captured: Captured = { url: '', headers: {}, body: {}, signal: null }
    const c = createComplete({ fetchImpl: makeFetch(anthropicEnvelope('ok'), captured) })
    await expect(c(ANTHROPIC, REQ)).resolves.toBe('ok')
  })
})

describe('transport — shared default instance', () => {
  it('exported complete() is a function bound to the default options', async () => {
    expect(typeof complete).toBe('function')
    await expect(complete({ ...ANTHROPIC, apiKey: '' }, REQ)).rejects.toThrow(/API key is missing/)
  })
})

it.each([0, -1, 1.25, Infinity, NaN])('rejects invalid output limit %s before sending credentials', async maxTokens => {
  const fetchImpl = vi.fn<typeof fetch>()
  const send = createComplete({ fetchImpl })
  await expect(send(ANTHROPIC, { ...REQ, maxTokens })).rejects.toMatchObject({ code: 'CONFIG' })
  expect(fetchImpl).not.toHaveBeenCalled()
})

it('counts the response stream against the deadline and does not expose private error bodies',async()=>{
  const fetchImpl=async()=>new Response(new ReadableStream<Uint8Array>({start(){ /* Deliberately never completes. */ }}))
  await expect(createComplete({fetchImpl,deadlineMs:15})(OPENAI,REQ)).rejects.toMatchObject({code:'TIMEOUT'})
  const denied=createComplete({fetchImpl:async()=>new Response('PRIVATE PROMPT',{status:403})})
  expect((await errOf(denied(OPENAI,REQ))).message).not.toContain('PRIVATE PROMPT')
})
