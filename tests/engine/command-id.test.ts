import { describe, expect, it, vi } from 'vitest'
import { newCommandId } from '../../src/engine/command-id'
import { commandIdSchema } from '../../src/core'

describe('newCommandId', () => {
  it('produces ids that pass the command schema', () => {
    for (let i = 0; i < 100; i++) {
      expect(commandIdSchema.safeParse(newCommandId('set-property')).success).toBe(true)
    }
  })

  it('never repeats, even within one millisecond', () => {
    const ids = new Set(Array.from({ length: 1000 }, () => newCommandId('burst')))
    expect(ids.size).toBe(1000)
  })

  it('falls back to a safe prefix for hostile input', () => {
    for (const p of ['', 'UPPER', 'has space', '../../etc', 'a'.repeat(80)]) {
      expect(commandIdSchema.safeParse(newCommandId(p)).success).toBe(true)
    }
  })

  it('accepts the longest prefix and appends a UUID from Web Crypto', () => {
    const id = newCommandId('a'.repeat(20))
    expect(commandIdSchema.safeParse(id).success).toBe(true)
    expect(id).toMatch(/^cmd-a{20}-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })

  it('draws fresh random bytes when randomUUID is unavailable', () => {
    const getRandomValues = vi.fn(crypto.getRandomValues.bind(crypto))
    vi.stubGlobal('crypto', { getRandomValues })
    try {
      const first = newCommandId('preview')
      expect(first).toMatch(/^cmd-preview-[0-9a-f]{32}$/)
      expect(newCommandId('preview')).not.toBe(first)
      expect(getRandomValues).toHaveBeenCalledTimes(2)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
