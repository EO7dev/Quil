import { afterEach, describe, expect, it, vi } from 'vitest'
import handler from '../api/llm.js'

function response() {
  return {
    statusCode: 200,
    headers: {},
    body: '',
    status(code) {
      this.statusCode = code
      return this
    },
    setHeader(name, value) {
      this.headers[name] = value
      return this
    },
    send(body) {
      this.body = body
      return this
    },
  }
}

const authorization = `Bearer ${crypto.randomUUID()}`
const outputLimit = 32

function request(overrides = {}) {
  return {
    method: 'POST',
    headers: { authorization },
    body: {
      model: 'nvidia/test-model',
      messages: [
        { role: 'system', content: 'system' },
        { role: 'user', content: 'hello' },
      ],
      max_tokens: outputLimit,
    },
    ...overrides,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('NVIDIA proxy', () => {
  it('forwards only the validated request to the fixed NVIDIA endpoint', async () => {
    const upstream = vi.fn(async (url, init) => {
      expect(url).toBe('https://integrate.api.nvidia.com/v1/chat/completions')
      expect(init.headers).toEqual({ authorization, 'content-type': 'application/json' })
      expect(JSON.parse(init.body)).toEqual(request().body)
      return { status: 200, headers: new Headers({ 'content-type': 'application/json' }), text: async () => '{"ok":true}' }
    })
    vi.stubGlobal('fetch', upstream)

    const res = response()
    await handler(request(), res)

    expect(upstream).toHaveBeenCalledOnce()
    expect(res.statusCode).toBe(200)
    expect(res.body).toBe('{"ok":true}')
  })

  it('rejects missing bearer auth and malformed requests before calling upstream', async () => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)

    const missingAuth = response()
    await handler(request({ headers: {} }), missingAuth)
    expect(missingAuth.statusCode).toBe(401)

    const malformed = response()
    await handler(request({ body: { model: 'nvidia/test-model', messages: [], max_tokens: outputLimit } }), malformed)
    expect(malformed.statusCode).toBe(400)
    expect(upstream).not.toHaveBeenCalled()
  })

  it('rejects non-POST methods without contacting NVIDIA', async () => {
    const upstream = vi.fn()
    vi.stubGlobal('fetch', upstream)
    const res = response()

    await handler(request({ method: 'GET' }), res)

    expect(res.statusCode).toBe(405)
    expect(res.headers.allow).toBe('POST')
    expect(upstream).not.toHaveBeenCalled()
  })
})
