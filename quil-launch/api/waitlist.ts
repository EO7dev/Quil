import { isIP } from 'node:net'
import { z } from 'zod'
import { email, readPost, registration, response, rpc, sign } from '../server/common.js'

const signup = z.object({ email, consent: z.literal(true) }).strict()
export async function POST(request: Request) {
  if (!registration.safeParse(process.env).success) return response(503)
  const body = await readPost(request)
  if (body instanceof Response) return body
  const parsed = signup.safeParse(body.data)
  if (!parsed.success) return response(422)
  const ip = request.headers.get('x-vercel-forwarded-for')
  if (!ip || !isIP(ip)) return response(503)
  try {
    const address = parsed.data.email
    const result = await rpc('join', {
      p_email: address, p_address: sign('address', address), p_client: sign('client', ip),
    })
    if (result === 'limited') return response(429, { status: 'limited' })
    if (result === 'accepted') return response(202, { status: 'accepted' })
    return response(503)
  } catch { return response(503) }
}
