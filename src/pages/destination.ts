import { projectIdSchema } from '../core'

const key = 'quil.auth.return.v1'
const ttl = 15 * 60_000
export function destination(value: unknown): string {
  if (typeof value !== 'string' || value.length > 2048 || /[\\\s]|%(?![0-9a-f]{2})|%(?:0[ad]|5c)/i.test(value)) return '/projects'
  const [path = ''] = value.split(/[?#]/, 1)
  if (['/new', '/settings', '/projects'].includes(path)) return value
  return path.startsWith('/p/') && projectIdSchema.safeParse(path.slice(3)).success ? value : '/projects'
}

export function remember(value: string): void {
  try { sessionStorage.setItem(key, JSON.stringify({ value: destination(value), at: Date.now() })) }
  catch { /* Router state still works without tab storage. */ }
}

export function consume(): string {
  try {
    const raw = sessionStorage.getItem(key)
    sessionStorage.removeItem(key)
    const data = JSON.parse(raw ?? 'null')
    const age = Date.now() - data?.at
    if (typeof data?.at === 'number' && age >= 0 && age < ttl) return destination(data.value)
  } catch { /* Private storage or malformed data. */ }
  return '/projects'
}
