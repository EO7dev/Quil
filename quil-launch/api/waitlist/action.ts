import { z } from 'zod'
import { matches, readPost, response, rpc, sign } from '../../server/common.js'

const input = z.object({
  action: z.enum(['confirm', 'unsubscribe']),
  token: z.string().max(110).transform(value => value.split('.')).pipe(z.tuple([z.string().uuid(), z.string().length(64)])),
}).strict()

export async function POST(request: Request) {
  const body = await readPost(request)
  if (body instanceof Response) return body
  const parsed = input.safeParse(body.data)
  if (!parsed.success) return response(400)
  const { action, token: [id, signature] } = parsed.data
  if (!matches(signature, sign(action, id))) return response(400)
  try {
    const changed = await rpc('action', { p_id: id, p_action: action })
    if (changed === false) return response(410)
    if (changed !== true) return response(503)
    return response(200, { status: 'done' })
  } catch { return response(503) }
}
