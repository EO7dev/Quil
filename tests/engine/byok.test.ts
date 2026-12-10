// BYOK provider configuration — adversarial cases.
//
// DEC-010 (binding, 2026-12-04): BYOK keys are session-only — memory only,
// never plaintext in localStorage, project data, logs, URLs or prompts. The
// adapter must never be constructed from a half-configured state (a missing
// key, model or endpoint resolves to null → the Connect-a-model state), and
// every storage failure must degrade to null rather than throw.
//
// The NON-secret parts (provider kind, baseUrl, model) are persisted in
// localStorage so the user does not retype them; the key never is.

import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import {
  getStoredProviderConfig,
  getPersistedProviderPrefs,
  setStoredProviderConfig,
  validateProviderConfig,
} from '../../src/engine/ai/byok'

const LEGACY_KEY = 'quil.provider'
const PREFS_KEY = 'quil.providerPrefs'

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

const VALID = { provider: 'anthropic' as const, apiKey: 'sk-test-key', baseUrl: 'https://provider.example.com', model: 'claude-sonnet-5-5' }

describe('provider config storage (DEC-010: key session-only, memory only)', () => {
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

  it('round-trips a full valid config within the session', () => {
    setStoredProviderConfig(VALID)
    expect(getStoredProviderConfig()).toEqual(VALID)
  })

  it('rejects a key with no model (half-configured trap)', () => {
    setStoredProviderConfig({ ...VALID, model: '' })
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects a key with no endpoint (the placeholder trap)', () => {
    setStoredProviderConfig({ ...VALID, baseUrl: '' })
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects a non-http(s) endpoint', () => {
    setStoredProviderConfig({ ...VALID, baseUrl: 'ftp://provider.example.com' })
    expect(getStoredProviderConfig()).toBeNull()
    setStoredProviderConfig({ ...VALID, baseUrl: 'provider.example.com' })
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('rejects an unknown provider kind', () => {
    setStoredProviderConfig({ ...VALID, provider: 'cohere' as never })
    expect(getStoredProviderConfig()).toBeNull()
  })

  it('persists provider/baseUrl/model but NEVER the key', () => {
    setStoredProviderConfig({ ...VALID, apiKey: 'sk-secret-value' })
    expect(getStoredProviderConfig()?.apiKey).toBe('sk-secret-value')
    const dump = storageDump()
    expect(Object.keys(dump)).toEqual([PREFS_KEY])
    expect(JSON.stringify(dump)).not.toContain('sk-secret-value')
    expect(JSON.parse(dump[PREFS_KEY]!)).toEqual({ provider: 'anthropic', baseUrl: VALID.baseUrl, model: VALID.model })
  })

  it('exposes the persisted prefs (without any key) for Settings prefill', () => {
    setStoredProviderConfig(VALID)
    expect(getPersistedProviderPrefs()).toEqual({ provider: 'anthropic', baseUrl: VALID.baseUrl, model: VALID.model })
  })

  it('clearing removes both the session config and the persisted prefs', () => {
    setStoredProviderConfig(VALID)
    setStoredProviderConfig(null)
    expect(getStoredProviderConfig()).toBeNull()
    expect(getPersistedProviderPrefs()).toBeNull()
    expect(Object.keys(storageDump())).toEqual([])
  })

  it('removes any legacy plaintext key from localStorage', () => {
    ;(globalThis.localStorage as Storage).setItem(LEGACY_KEY, JSON.stringify({ apiKey: 'sk-legacy', baseUrl: 'https://old.example.com' }))
    expect(getStoredProviderConfig()).toBeNull()
    expect((globalThis.localStorage as Storage).getItem(LEGACY_KEY)).toBeNull()
  })

  it('returns null when storage is unavailable entirely (guarded, no throw)', () => {
    withStorage(false)
    expect(getStoredProviderConfig()).toBeNull()
    expect(() => setStoredProviderConfig(VALID)).not.toThrow()
    expect(getStoredProviderConfig()).toEqual(VALID)
    // Prefs are lost without storage — degrade, never throw.
    expect(getPersistedProviderPrefs()).toBeNull()
  })

  it('degrades to null prefs on corrupt stored JSON', () => {
    setStoredProviderConfig(VALID)
    ;(globalThis.localStorage as Storage).setItem(PREFS_KEY, '{not json')
    expect(getPersistedProviderPrefs()).toBeNull()
  })

  it('validation covers key, model and baseUrl with specific messages', () => {
    expect(validateProviderConfig(VALID)).toBeNull()
    expect(validateProviderConfig({ ...VALID, apiKey: '' })).toMatch(/API key/i)
    expect(validateProviderConfig({ ...VALID, model: ' ' })).toMatch(/model/i)
    expect(validateProviderConfig({ ...VALID, baseUrl: 'nope' })).toMatch(/http/i)
  })

  it('persists an explicit non-secret protocol capability when supplied', () => {
    setStoredProviderConfig({
      ...VALID,
      providerId: 'my-gateway',
      protocol: 'openai-compatible',
    })
    expect(getPersistedProviderPrefs()).toEqual({
      provider: 'anthropic',
      baseUrl: VALID.baseUrl,
      model: VALID.model,
      providerId: 'my-gateway',
      protocol: 'openai-compatible',
    })
    expect(JSON.stringify(storageDump())).not.toContain(VALID.apiKey)
  })
})
