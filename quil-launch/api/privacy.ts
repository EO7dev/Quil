import { z } from 'zod'
import { email } from '../server/common.js'

export function GET() {
  const owner = z.object({
    WAITLIST_CONTROLLER: z.string().trim().min(1),
    WAITLIST_CONTACT: email,
    WAITLIST_PRIVACY_APPROVED: z.literal('v1'),
  }).safeParse(process.env)
  const text = [
    'Quil waitlist privacy notice · v1',
    owner.success ? owner.data.WAITLIST_CONTROLLER + ' manages this list. Contact ' + owner.data.WAITLIST_CONTACT +
      ' to request access, correction, deletion or help with your privacy rights.' :
      'Draft for review. Registration is closed until the operator and privacy contact are confirmed.',
    'Joining is optional. With your consent we use your email for verification, early-access invitations and launch updates. You can decline without creating an account.',
    'Vercel hosts the site, Supabase stores subscriber data and Resend delivers verification mail. These providers may process data outside your country. We do not sell the list.',
    'We record your email, consent version, request and confirmation times and delivery attempts. We use a keyed fingerprint of your IP address to limit abuse for one hour. Hosting and email providers may also keep operational logs.',
    'We remove unverified addresses after 24 hours and confirmed addresses after 180 days. The scheduled worker performs cleanup. Unsubscribe using the link in your email. This removes your address and retains a keyed suppression record for 180 days to prevent repeat signups.',
    'You can withdraw consent at any time and raise concerns with your local data protection authority.',
  ]
  return new Response(text.join('\n\n'), { headers: {
    'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  } })
}
