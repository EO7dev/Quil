// src/app/byok.ts
// BYOK provider configuration storage.
//
// Holds the API key AND the endpoint. A key without an endpoint is unusable —
// the adapters never fall back to a hardcoded placeholder host (that silently
// made every real-key call fail). Without both, callers must use the mock
// provider; with both, they construct the real adapter.
//
// localStorage can be missing entirely (non-browser environments, some test
// runners) or throw (private browsing, blocked third-party storage). Every
// access is guarded so the app degrades to the mock provider instead of
// crashing on a white screen.

const CONFIG_KEY = 'quil.provider'

export interface ProviderConfig {
  apiKey: string
  /** Absolute http(s) origin of a Quil-compatible provider. No placeholder. */
  baseUrl: string
}

/** Read the stored provider config, or null when storage is unavailable or unconfigured. */
export function getStoredProviderConfig(): ProviderConfig | null {
  try {
    const storage = globalThis.localStorage
    if (!storage) return null
    const raw = storage.getItem(CONFIG_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    if (typeof parsed !== 'object' || parsed === null) return null
    const cfg = parsed as Partial<ProviderConfig>
    const apiKey = typeof cfg.apiKey === 'string' ? cfg.apiKey : ''
    // Endpoint must be an absolute http(s) URL — same allowlist rule as the app elsewhere.
    if (typeof cfg.baseUrl !== 'string' || !/^https?:\/\/[^\s]+$/.test(cfg.baseUrl)) return null
    if (!apiKey) return null
    return { apiKey, baseUrl: cfg.baseUrl }
  } catch {
    return null
  }
}

/** Persist the provider config. Silently no-ops when storage is unavailable. */
export function setStoredProviderConfig(config: ProviderConfig | null): void {
  try {
    const storage = globalThis.localStorage
    if (!storage) return
    if (!config || !config.apiKey || !/^https?:\/\/[^\s]+$/.test(config.baseUrl)) {
      storage.removeItem(CONFIG_KEY)
      return
    }
    storage.setItem(CONFIG_KEY, JSON.stringify({ apiKey: config.apiKey, baseUrl: config.baseUrl }))
  } catch {
    // Config stays in memory for this session only.
  }
}

/** Back-compat shim: the old single-key storage location. */
export function getStoredByokKey(): string | null {
  return getStoredProviderConfig()?.apiKey ?? null
}