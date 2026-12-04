// src/app/byok.ts
// BYOK provider configuration storage.
//
// DEC-010 (binding): BYOK keys are SESSION-ONLY — memory only, never plaintext
// in localStorage, project data, logs, URLs or prompts. The key lives in a
// module-level variable and dies with the page session; nothing is written to
// persistent storage. Any legacy plaintext key left by earlier versions is
// removed from localStorage on first access.
//
// A key without an endpoint is unusable — the adapters never fall back to a
// hardcoded placeholder host. Without a full config, callers use the mock
// provider; with both, they construct the real adapter.
//
// Storage access stays guarded so the app degrades to the mock provider
// instead of crashing on a white screen.

const LEGACY_KEY = 'quil.provider'

export interface ProviderConfig {
  apiKey: string
  /** Absolute http(s) origin of a Quil-compatible provider. No placeholder. */
  baseUrl: string
}

/** Session-only configuration. Never persisted; never leaves this module. */
let memoryConfig: ProviderConfig | null = null

/** Best-effort cleanup of plaintext keys written by pre-DEC-010 versions.
 * Idempotent and cheap — a missing key is a no-op. */
function clearLegacyStorage(): void {
  try {
    const storage = globalThis.localStorage
    if (storage && storage.getItem(LEGACY_KEY) !== null) {
      storage.removeItem(LEGACY_KEY)
    }
  } catch {
    // Storage unavailable — nothing to clean.
  }
}

/** Read the session configuration, or null when unconfigured. */
export function getStoredProviderConfig(): ProviderConfig | null {
  clearLegacyStorage()
  return memoryConfig
}

/** Hold the provider config for this session only (DEC-010). */
export function setStoredProviderConfig(config: ProviderConfig | null): void {
  clearLegacyStorage()
  if (config && config.apiKey && /^https?:\/\/[^\s]+$/.test(config.baseUrl)) {
    memoryConfig = { apiKey: config.apiKey, baseUrl: config.baseUrl }
  } else {
    memoryConfig = null
  }
}

/** Back-compat shim: the old single-key accessor. */
export function getStoredByokKey(): string | null {
  return getStoredProviderConfig()?.apiKey ?? null
}
