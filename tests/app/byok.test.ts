// BYOK provider configuration — adversarial cases.
//
// The adapter must never be constructed from a half-configured state: a key
// without a valid http(s) endpoint must resolve to null (mock provider), and
// every storage failure must degrade to null rather than throw.

import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { getStoredProviderConfig, setStoredProviderConfig } from '../../src/app/byok'

const KEY = 'quil.provider'

function withStorage(available: boolean): void {
  // A closure-held Map, not `this`: object-literal methods have an untyped
  // `this`, and the fake must behave like the real Storage (string | null).
  const store = new Map<string, string>()
  const fake: Storage = {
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
  Object.defineProperty(globalThis, 'localStorage', {
    value: available ? fake : undefined,
    configurable: true,
    writable: true,
  })
}

describe('provider config storage', () => {
  beforeEach(() => {
    withStorage(true)
  })

  afterEach(() => {
    withStorage(true)
  })

  it('returns null when nothing is stored', () => {
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('round-trips a valid key + endpoint', () => {
    setStoredProviderConfig({ apiKey: 'sk-test-key', baseUrl: 'https://provider.example.com' })
    const config = getStoredProviderConfig()
    expect(config).toEqual({ apiKey: 'sk-test-key', baseUrl: 'https://provider.example.com' })
  })

  it('rejects a key with no endpoint (the placeholder trap)', () => {
    localStorage.setItem(KEY, JSON.stringify({ apiKey: 'sk-only-a-key' }))
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects a non-http(s) endpoint', () => {
    localStorage.setItem(KEY, JSON.stringify({ apiKey: 'sk-k', baseUrl: 'ftp://provider.example.com' }))
    expect(getStoredProviderConfig()).toBeNull()
    localStorage.setItem(KEY, JSON.stringify({ apiKey: 'sk-k', baseUrl: 'provider.example.com' }))
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects malformed JSON instead of throwing', () => {
    localStorage.setItem(KEY, '{not json')
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects a non-object payload', () => {
    localStorage.setItem(KEY, '"just a string"')
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('returns null when storage is unavailable entirely', () => {
    withStorage(false)
    expect(getStoredProviderConfig()).toBeNull()
    // Writing must not throw either.
    expect(() => setStoredProviderConfig({ apiKey: 'sk-k', baseUrl: 'https://p.example.com' })).not.toThrow()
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