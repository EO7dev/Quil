// BYOK provider configuration — adversarial cases.
//
// DEC-010 (binding, 2026-12-04): BYOK keys are session-only — memory only,
// never plaintext in localStorage, project data, logs, URLs or prompts. The
// adapter must never be constructed from a half-configured state (a key
// without a valid http(s) endpoint resolves to null → mock provider), and
// every storage failure must degrade to null rather than throw.

import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { getStoredProviderConfig, setStoredProviderConfig } from '../../src/app/byok'

const LEGACY_KEY = 'quil.provider'

function fakeStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(k: string) {
      return store.get(k) ?? null
    },
    key(index: number) {
      return [...store.keys()][index] ?? null
    },
    removeItem(k: string) {
      store.delete(k)
    },
    setItem(k: string, v: string) {
      store.set(k, v)
    },
  }
}

function withStorage(available: boolean): void {
  Object.defineProperty(globalThis, 'localStorage', {
    value: available ? fakeStorage() : undefined,
    configurable: true,
    writable: true,
  })
}

function storageDump(): Record<string, string> {
  const storage = globalThis.localStorage as Storage
  const out: Record<string, string> = {}
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i) as string
    out[k] = storage.getItem(k) as string
  }
  return out
}

describe('provider config storage (DEC-010: session-only, memory only)', () => {
  beforeEach(() => {
    withStorage(true)
    setStoredProviderConfig(null)
  })

  afterEach(() => {
    withStorage(true)
  })

  it('returns null when nothing is set', () => {
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('round-trips a valid key + endpoint within the session', () => {
    setStoredProviderConfig({ apiKey: 'sk-test-key', baseUrl: 'https://provider.example.com' })
    expect(getStoredProviderConfig()).toEqual({ apiKey: 'sk-test-key', baseUrl: 'https://provider.example.com' })
  })

  it('rejects a key with no endpoint (the placeholder trap)', () => {
    setStoredProviderConfig({ apiKey: 'sk-only-a-key', baseUrl: '' })
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects a non-http(s) endpoint', () => {
    setStoredProviderConfig({ apiKey: 'sk-k', baseUrl: 'ftp://provider.example.com' })
    expect(getStoredProviderConfig()).toBeNull()
    setStoredProviderConfig({ apiKey: 'sk-k', baseUrl: 'provider.example.com' })
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('never persists the key to localStorage (no plaintext at rest)', () => {
    setStoredProviderConfig({ apiKey: 'sk-secret-value', baseUrl: 'https://p.example.com' })
    expect(getStoredProviderConfig()?.apiKey).toBe('sk-secret-value')
    const dump = storageDump()
    expect(Object.keys(dump)).toEqual([])
    expect(JSON.stringify(dump)).not.toContain('sk-secret-value')
  })

  it('removes any legacy plaintext key from localStorage', () => {
    ;(globalThis.localStorage as Storage).setItem(LEGACY_KEY, JSON.stringify({ apiKey: 'sk-legacy', baseUrl: 'https://old.example.com' }))
    expect(getStoredProviderConfig()).toBeNull()
    expect((globalThis.localStorage as Storage).getItem(LEGACY_KEY)).toBeNull()
  })

  it('returns null when storage is unavailable entirely (guarded, no throw)', () => {
    withStorage(false)
    expect(getStoredProviderConfig()).toBeNull()
    expect(() => setStoredProviderConfig({ apiKey: 'sk-k', baseUrl: 'https://p.example.com' })).not.toThrow()
    expect(getStoredProviderConfig()).toEqual({ apiKey: 'sk-k', baseUrl: 'https://p.example.com' })
  })

  it('clearing removes the config', () => {
    setStoredProviderConfig({ apiKey: 'sk-k', baseUrl: 'https://p.example.com' })
    setStoredProviderConfig(null)
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('does not store an invalid config', () => {
    setStoredProviderConfig({ apiKey: 'sk-k', baseUrl: 'not-a-url' })
    expect(getStoredProviderConfig()).toBeNull()
  })
})
