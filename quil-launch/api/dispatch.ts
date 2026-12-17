import { setTimeout as pause } from 'node:timers/promises'
import { z } from 'zod'
import { delivery, email, matches, response, rpc, sign } from '../server/common.js'

const job = z.object({ id: z.string().uuid(), email }).strict().nullable()
const receipt = z.object({ id: z.string().uuid() })

export async function GET(request: Request) {
  const config = delivery.safeParse(process.env)
  if (!config.success) return response(503)
  const env = config.data
  if (!matches(request.headers.get('authorization') ?? '', 'Bearer ' + env.CRON_SECRET)) return response(403)
  try {
    for (let sent = 0; sent < 5; sent++) {
      if (sent > 0) await pause(600)
      const item = job.parse(await rpc('claim', {}))
      if (!item) break
      const { id, email: to } = item
      const link = (purpose: string) => env.WAITLIST_ORIGIN + '/' + purpose + '#' + id + '.' + sign(purpose, id)
      const result = await fetch('https://api.resend.com/emails', {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(4000),
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + env.RESEND_API_KEY,
          'Idempotency-Key': 'quil-' + id },
        body: JSON.stringify({ from: env.WAITLIST_FROM, to: [to], subject: 'Confirm your Quil waitlist request',
          text: [
            'Confirm your email within 24 hours to receive Quil early-access invitations and launch updates.',
            link('confirm'), 'If you did not request this, ignore the message.',
            'Cancel or unsubscribe at any time', link('unsubscribe'), env.WAITLIST_ORIGIN + '/privacy',
          ].join('\n\n') }),
      })
      if (!result.ok || !receipt.safeParse(await result.json()).success) return response(503)
      if (await rpc('sent', { p_id: id }) !== true) return response(503)
    }
    return response(200, { status: 'complete' })
  } catch { return response(503) }
}
