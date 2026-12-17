import { createClient } from '@supabase/supabase-js'
import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

export const email = z.string().trim().max(254).email().toLowerCase()
const origin = z.string().url().refine(value => {
  if (!URL.canParse(value)) return false
  const url = new URL(value)
  return url.protocol === 'https:' && url.origin === value
})
const storage = z.object({
  WAITLIST_ORIGIN: origin,
  WAITLIST_SIGNING_KEY: z.string().min(32),
  SUPABASE_URL: z.string().regex(/^https:\/\/[a-z0-9-]+\.supabase\.co$/),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
})
export const delivery = storage.extend({
  WAITLIST_FROM: email,
  RESEND_API_KEY: z.string().min(1),
  CRON_SECRET: z.string().min(32),
})
export const registration = delivery.extend({
  WAITLIST_ENABLED: z.literal('true'),
  WAITLIST_PRIVACY_APPROVED: z.literal('v1'),
  WAITLIST_CONTROLLER: z.string().trim().min(1),
  WAITLIST_CONTACT: email,
})
export function response(status: number, data: object = { status: 'unavailable' }) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}
export function sign(purpose: string, value: string) {
  const key = storage.parse(process.env).WAITLIST_SIGNING_KEY
  return createHmac('sha256', key).update(purpose + ':' + value).digest('hex')
}
export function matches(a: string, b: string) {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}
export async function readPost(request: Request) {
  const settings = storage.safeParse(process.env)
  if (!settings.success) return response(503)
  if (request.headers.get('origin') !== settings.data.WAITLIST_ORIGIN ||
      new URL(request.url).origin !== settings.data.WAITLIST_ORIGIN) return response(403)
  if (request.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json') return response(415)
  const reader = request.body?.getReader()
  if (!reader) return response(400)
  const bytes = new Uint8Array(1024)
  let offset = 0
  try {
    for (;;) {
      const part = await reader.read()
      if (part.done) break
      if (offset + part.value.length > bytes.length) {
        await reader.cancel()
        return response(413)
      }
      bytes.set(part.value, offset)
      offset += part.value.length
    }
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, offset)))
    return { data }
  } catch { return response(400) }
}

export async function rpc(name: 'join' | 'claim' | 'sent' | 'action', args: object): Promise<unknown> {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: key } = storage.parse(process.env)
  const db = createClient(SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  const { data, error } = await db.rpc('waitlist_' + name, args).abortSignal(AbortSignal.timeout(3000))
  if (error) throw Error('Waitlist database unavailable')
  return data
}
