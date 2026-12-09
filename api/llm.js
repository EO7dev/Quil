const NVIDIA_CHAT_URL = 'https://integrate.api.nvidia.com/v1/chat/completions'
const MAX_BODY_BYTES = 200_000
const MAX_MODEL_LENGTH = 200
const MAX_MESSAGE_LENGTH = 20_000
const MAX_MESSAGES = 2
const MAX_TOKENS = 8192
const UPSTREAM_TIMEOUT_MS = 30_000

function json(res, status, body) {
  res.status(status).setHeader('content-type', 'application/json; charset=utf-8').send(JSON.stringify(body))
}

function bodyBytes(value) {
  return Buffer.byteLength(typeof value === 'string' ? value : JSON.stringify(value ?? ''))
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body)
    } catch {
      return null
    }
  }
  return null
}

function validRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false
  if (typeof body.model !== 'string' || body.model.length === 0 || body.model.length > MAX_MODEL_LENGTH) return false
  if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) return false
  if (!Number.isInteger(body.max_tokens) || body.max_tokens < 1 || body.max_tokens > MAX_TOKENS) return false
  return body.messages.every((message) => (
    message && typeof message === 'object' &&
    (message.role === 'system' || message.role === 'user') &&
    typeof message.content === 'string' && message.content.length <= MAX_MESSAGE_LENGTH
  ))
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('allow', 'POST')
    return json(res, 405, { error: { message: 'Only POST is supported' } })
  }

  const authorization = req.headers.authorization
  if (typeof authorization !== 'string' || !/^Bearer\s+\S+$/.test(authorization)) {
    return json(res, 401, { error: { message: 'Bearer authorization is required' } })
  }

  const body = parseBody(req)
  if (!validRequest(body) || bodyBytes(body) > MAX_BODY_BYTES) {
    return json(res, 400, { error: { message: 'Invalid or oversized chat request' } })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS)
  try {
    const upstream = await fetch(NVIDIA_CHAT_URL, {
      method: 'POST',
      headers: {
        authorization,
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })
    const text = await upstream.text()
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
      return json(res, 502, { error: { message: 'Provider response exceeded the response limit' } })
    }
    res.status(upstream.status).setHeader('content-type', upstream.headers.get('content-type') ?? 'application/json').send(text)
  } catch (error) {
    const message = error?.name === 'AbortError' ? 'Provider request timed out' : 'Provider request failed'
    return json(res, 502, { error: { message } })
  } finally {
    clearTimeout(timeout)
  }
}
