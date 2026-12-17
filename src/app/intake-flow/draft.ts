import { z } from 'zod'
import { applyIntakeUpdateCommandSchema, coverage, getSlotDef } from '../../core'
import { createIntakeStore, getAuthState, type IntakeSession } from '../../engine'

const enc = new TextEncoder()
const dec = new TextDecoder()
const DRAFT_CIPHER_VERSION = 'enc-v1'
const DRAFT_KDF_ITERATIONS = 120_000
const DRAFT_IV_BYTES = 12
const DRAFT_SALT = 'quil:intake:draft:v1'

function toB64(bytes: Uint8Array): string {
  let bin = ''
  for (const byte of bytes) bin += String.fromCharCode(byte)
  return btoa(bin)
}

function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function deriveDraftKey(owner: string): Promise<CryptoKey> {
  const keyMaterial = await crypto.subtle.importKey('raw', enc.encode('quil-draft-key-material'), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: enc.encode(DRAFT_SALT + '/' + owner), iterations: DRAFT_KDF_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
}

async function encryptDraft(owner: string, plaintext: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(DRAFT_IV_BYTES))
  const key = await deriveDraftKey(owner)
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plaintext))
  return DRAFT_CIPHER_VERSION + ':' + toB64(iv) + ':' + toB64(new Uint8Array(cipher))
}

async function decryptDraft(owner: string, packed: string): Promise<string | null> {
  const parts = packed.split(':')
  const [version, nonce, ciphertext] = parts
  if (version !== DRAFT_CIPHER_VERSION || !nonce || !ciphertext || parts.length !== 3) return null
  const iv = fromB64(nonce)
  if (iv.length !== DRAFT_IV_BYTES) return null
  const data = fromB64(ciphertext)
  const key = await deriveDraftKey(owner)
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data)
  return dec.decode(plain)
}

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

// Encryption can finish out of order. Only the latest edit may commit,
// and clearing a completed intake invalidates all outstanding writes.
const pending = new Map<string, Promise<boolean>>()

export function saveDraft(owner: string, data: Draft | null): Promise<boolean> {
  const write = Promise.resolve().then(async () => {
    if (pending.get(owner) !== write) return false
    try {
      if (!data) sessionStorage.removeItem(key(owner))
      else {
        const encrypted = await encryptDraft(owner, JSON.stringify(schema.parse(data)))
        if (pending.get(owner) !== write || encrypted.length > limit) return false
        sessionStorage.setItem(key(owner), encrypted)
      }
      return true
    } catch { return false }
    finally {
      if (pending.get(owner) === write) pending.delete(owner)
    }
  })
  pending.set(owner, write)
  return write
}

export async function resumeDraft(owner: string) {
  while (pending.has(owner)) await pending.get(owner)
  const store = createIntakeStore()
  try {
    const raw = sessionStorage.getItem(key(owner))
    if (!raw) return { store }
    if (raw.length > limit) throw Error()
    const decrypted = await decryptDraft(owner, raw)
    if (!decrypted || decrypted.length > limit) throw Error()
    const data = schema.parse(JSON.parse(decrypted))
    const age = Date.now() - data.at
    if (age > 86_400_000 && sessionStorage.getItem(key(owner)) === raw) {
      sessionStorage.removeItem(key(owner))
      return { store }
    }
    if (data.owner !== owner || age < 0 || age > 86_400_000 ||
      new Set(data.pages.map(p => p.id)).size !== data.pages.length ||
      (data.editId !== null && !data.pages.some(p => p.id === data.editId)) ||
      data.skipped.some(k => getSlotDef(k)?.required !== false)) throw Error()
    for (const [i, cmd] of data.commands.entries()) {
      if (cmd.scope !== undefined || cmd.baseRev !== i || cmd.turnId !== 'turn-' + (i + 1) || !store.dispatch(cmd).ok) throw Error()
    }
    const { intake, turnRecords } = store.getState()
    const session: IntakeSession = { turnIdCounter: data.commands.length, slots: intake, turnRecords,
      complete: coverage(intake).complete, lastQuestion: data.question?.question ?? '',
      summary: [...intake].filter(([, v]) => v.value !== undefined).map(([k, v]) => k + '=' + JSON.stringify(v.value) + ' (' + v.basis + ')').join('; ') }
    if (data.stage === 'stack' && !session.complete) throw Error()
    return { store, data, session }
  } catch (error) {
    store.dispose()
    throw error
  }
}
