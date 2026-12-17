import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { POST as join } from '../api/waitlist'
import { GET as config } from '../api/waitlist/config'
import { POST as act } from '../api/waitlist/action'
import { GET as dispatch } from '../api/dispatch'

const origin = 'https://launch.example.test'
const email = 'designer@example.test'
const secret = 'a'.repeat(48)
const id = '01234567-1234-4234-9234-123456789abc'
const mock = vi.fn<typeof fetch>()
const request = (body: unknown, site = origin) => new Request(origin + '/api/waitlist', {
  method: 'POST', headers: { origin: site, 'content-type': 'application/json', 'x-vercel-forwarded-for': '192.0.2.1' },
  body: JSON.stringify(body),
})
const cron = () => dispatch(new Request(origin + '/api/dispatch', { headers: { authorization: 'Bearer ' + secret } }))
beforeEach(() => {
  vi.stubGlobal('fetch', mock)
  for (const [key, value] of Object.entries({
    WAITLIST_ORIGIN: origin, WAITLIST_ENABLED: 'true', WAITLIST_PRIVACY_APPROVED: 'v1',
    WAITLIST_CONTROLLER: 'Example', WAITLIST_CONTACT: 'privacy@example.test',
    WAITLIST_SIGNING_KEY: secret, CRON_SECRET: secret, RESEND_API_KEY: 'test',
    WAITLIST_FROM: 'hello@example.test', SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'fixture',
  })) vi.stubEnv(key, value)
})
afterEach(() => { mock.mockReset(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it('requires approved configuration and rejects cross-origin and invalid writes', async () => {
  expect((await config().json()).enabled).toBe(true)
  expect((await join(request({ email, consent: true }, 'https://bad.test'))).status).toBe(403)
  for (const data of [{ email, consent: false }, { email: 'bad', consent: true }, { email, consent: true, admin: true }]) {
    expect((await join(request(data))).status).toBe(422)
  }
  vi.stubEnv('WAITLIST_PRIVACY_APPROVED', '')
  expect((await config().json()).enabled).toBe(false)
  expect((await join(request({ email, consent: true }))).status).toBe(503)
  expect(mock).not.toHaveBeenCalled()
})

it('acknowledges only a durable enqueue, hides membership and never forwards raw IP', async () => {
  for (const [reply, code] of [['accepted',202],['limited',429],['unknown',503]] as const) {
    mock.mockResolvedValueOnce(Response.json(reply))
    const res = await join(request({ email: ' Designer@example.test ', consent: true }))
    expect(res.status).toBe(code)
    if (code === 202) expect(await res.json()).toEqual({ status: 'accepted' })
  }
  expect(mock.mock.calls[0]?.[1]?.body).toContain(email)
  expect(mock.mock.calls[0]?.[1]?.body).not.toContain('192.0.2.1')
  mock.mockRejectedValueOnce(Error('private'))
  expect((await join(request({ email, consent: true }))).status).toBe(503)
})

it('keeps provider failures retryable with identical mail and purpose-bound links', async () => {
  expect((await dispatch(new Request(origin))).status).toBe(403)
  const job = { id, email }
  mock.mockResolvedValueOnce(Response.json(job)).mockResolvedValueOnce(new Response('', { status: 503 }))
  expect((await cron()).status).toBe(503)
  expect(mock).toHaveBeenCalledTimes(2)
  mock.mockResolvedValueOnce(Response.json(job)).mockResolvedValueOnce(Response.json({ id }))
    .mockResolvedValueOnce(Response.json(true)).mockResolvedValueOnce(Response.json(null))
  expect((await cron()).status).toBe(200)
  const mail = mock.mock.calls[1]?.[1]
  expect(mail?.body).toEqual(mock.mock.calls[3]?.[1]?.body)
  expect(new Headers(mail?.headers).get('Idempotency-Key')).toBe('quil-' + id)
  const links = String(JSON.parse(String(mail?.body)).text).split(/\s+/).filter(s => s.includes('#'))
  expect(links).toHaveLength(2)
  for (const link of links) {
    const token = new URL(link).hash.slice(1)
    const action = link.includes('confirm') ? 'confirm' : 'unsubscribe'
    expect((await act(request({ action: action === 'confirm' ? 'unsubscribe' : 'confirm', token }))).status).toBe(400)
    mock.mockResolvedValueOnce(Response.json(true))
    expect((await act(request({ action, token }))).status).toBe(200)
  }
})

it('limits request bytes and refuses missing trusted IP or wrong host', async () => {
  expect((await join(request({ email, consent: true, pad: 'x'.repeat(2048) }))).status).toBe(413)
  const forged = request({ email, consent: true })
  forged.headers.delete('x-vercel-forwarded-for')
  forged.headers.set('x-forwarded-for', '192.0.2.50')
  expect((await join(forged)).status).toBe(503)
  expect(mock).not.toHaveBeenCalled()
})

it('does not consume a lease if the mail acknowledgement is malformed', async () => {
  mock.mockResolvedValueOnce(Response.json({ id, email })).mockResolvedValueOnce(Response.json({}))
  expect((await cron()).status).toBe(503)
  expect(mock).toHaveBeenCalledTimes(2)
})

it('fails closed before sending credentials to a non-Supabase destination', async () => {
  for (const url of ['https://example.supabase.co.other.test', 'https://other.test', 'http://example.supabase.co']) {
    vi.stubEnv('SUPABASE_URL', url)
    expect((await config().json()).enabled).toBe(false)
    expect((await join(request({ email, consent: true }))).status).toBe(503)
  }
  expect(mock).not.toHaveBeenCalled()
})
