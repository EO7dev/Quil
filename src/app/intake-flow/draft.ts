import { z } from 'zod'
import { applyIntakeUpdateCommandSchema, coverage, getSlotDef } from '../../core'
import { createIntakeStore, getAuthState, type IntakeSession } from '../../engine'

const slot = z.string().refine(k => getSlotDef(k)?.key === k)
const row = z.object({ id: z.string().min(1).max(100), name: z.string().trim().min(1).max(280), purpose: z.string().max(280) }).strict()
export type DraftPage = z.infer<typeof row>
const schema = z.object({
  version: z.literal(1), owner: z.string(), at: z.number(),
  stage: z.enum(['start', 'questions', 'stack']),
  commands: z.array(applyIntakeUpdateCommandSchema).max(12),
  question: z.object({ kind: z.enum(['ask', 'confirm']), question: z.string().max(500),
    slots: z.array(slot).max(12), options: z.array(z.string().max(280)).max(10), why: z.string().max(500) }).strict().nullable(),
  skipped: z.array(slot).max(64), pages: z.array(row).max(12),
  editId: row.shape.id.nullable(), name: z.string().max(280), purpose: z.string().max(280),
  start: z.string().max(2000), answer: z.string().max(2000),
}).strict()
export type Draft = z.infer<typeof schema>
export function draftOwner(): string {
  const auth = getAuthState()
  return auth.provider + '/' + (auth.provider === 'fake' ? auth.user?.email : auth.user?.id)
}
const key = (owner: string) => 'quil.intake.1/' + owner
const limit = 200_000

export function saveDraft(owner: string, data: Draft | null): boolean {
  try {
    if (!data) sessionStorage.removeItem(key(owner))
    else {
      const value = JSON.stringify(schema.parse(data))
      if (value.length > limit) return false
      sessionStorage.setItem(key(owner), value)
    }
    return true
  } catch { return false }
}

export function resumeDraft(owner: string) {
  const store = createIntakeStore()
  try {
    const raw = sessionStorage.getItem(key(owner))
    if (!raw || raw.length > limit) return { store }
    const data = schema.parse(JSON.parse(raw))
    const age = Date.now() - data.at
    if (data.owner !== owner || age < 0 || age > 86_400_000 ||
      new Set(data.pages.map(p => p.id)).size !== data.pages.length ||
      (data.editId && !data.pages.some(p => p.id === data.editId)) ||
      data.skipped.some(k => getSlotDef(k)?.required !== false)) throw Error()
    for (const [i, cmd] of data.commands.entries()) {
      if (cmd.scope || cmd.baseRev !== i || cmd.turnId !== 'turn-' + (i + 1) || !store.dispatch(cmd).ok) throw Error()
    }
    const { intake, turnRecords } = store.getState()
    const session: IntakeSession = { turnIdCounter: data.commands.length, slots: intake, turnRecords,
      complete: coverage(intake).complete, lastQuestion: data.question?.question ?? '',
      summary: [...intake].filter(([, v]) => v.value !== undefined).map(([k, v]) => k + '=' + JSON.stringify(v.value) + ' (' + v.basis + ')').join('; ') }
    if (data.stage === 'stack' && !session.complete) throw Error()
    return { store, data, session }
  } catch {
    store.dispose()
    saveDraft(owner, null)
    return { store: createIntakeStore() }
  }
}
