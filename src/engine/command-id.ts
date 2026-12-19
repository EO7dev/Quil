// Command ids must satisfy ID_PATTERN (max 64 chars). Date.now() collided inside one
// millisecond and the replay guard silently dropped the second command.
const prefixPattern = /^[a-z][a-z0-9-]{0,19}$/

export function newId(prefix: string): string {
  const safe = prefixPattern.test(prefix) ? prefix : 'id'
  // randomUUID requires a secure context. Local HTTP previews can still
  // draw 128 bits from Web Crypto, with no clock or Math.random fallback.
  const suffix = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
  return `${safe}-${suffix}`
}

export function newCommandId(prefix: string): string {
  return `cmd-${newId(prefix)}`
}
