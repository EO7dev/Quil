// Proposed public HTTP contract; backend owner must approve and implement it.
// No provider keys, backend SDK, authentication or persistence in this frontend.
import { z } from 'zod'

const configSchema = z.object({
  enabled: z.boolean(),
  privacyUrl: z.string().startsWith('/').refine(value => !value.startsWith('//') && !value.includes('\\') && !/[\u0000-\u0020]/.test(value)),
}).strict()
const acceptedSchema = z.object({ status: z.literal('accepted') }).strict()
const emailSchema = z.string().trim().max(254).email()
export type WaitlistConfig = z.infer<typeof configSchema>
export type SubmitResult = 'accepted' | 'invalid' | 'rate-limited' | 'unavailable'
export const isValidEmail = (value: string) => emailSchema.safeParse(value).success

async function request(path: string, signal: AbortSignal, init: RequestInit = {}) {
  return fetch(path, { ...init, signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
    credentials: 'same-origin', redirect: 'error', cache: 'no-store' })
}

export async function getWaitlistConfig(signal: AbortSignal): Promise<WaitlistConfig | null> {
  try {
    const response = await request('/api/waitlist/config', signal)
    if (response.status !== 200) return null
    const parsed = configSchema.safeParse(await response.json())
    return parsed.success ? parsed.data : null
  } catch { return null }
}

export async function joinWaitlist(email: string, consent: boolean, signal: AbortSignal): Promise<SubmitResult> {
  const parsed = emailSchema.safeParse(email)
  if (!parsed.success || !consent) return 'invalid'
  try {
    const response = await request('/api/waitlist', signal, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ email: parsed.data, consent: true }),
    })
    if (response.status === 429) return 'rate-limited'
    if (response.status === 400 || response.status === 422) return 'invalid'
    if (response.status !== 202) return 'unavailable'
    return acceptedSchema.safeParse(await response.json()).success ? 'accepted' : 'unavailable'
  } catch { return 'unavailable' }
}
