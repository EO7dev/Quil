// src/app/byok.ts
// BYOK provider configuration storage.
//
// DEC-010 (binding): BYOK keys are SESSION-ONLY — memory only, never plaintext
// in localStorage, project data, logs, URLs or prompts. The key lives in a
// module-level variable and dies with the page session. Any legacy plaintext
// key left by earlier versions is removed from localStorage on first access.
//
// The NON-secret parts of the configuration (provider kind, base URL, model
// name) are not covered by DEC-010 and ARE persisted in localStorage so the
// user does not retype them every session. The key is never written there —
// after a reload the user re-enters only the key and the app is unconfigured
// until they do.
//
// Storage access stays guarded so the app degrades to the unconfigured state
// instead of crashing on a white screen.

import {
  ANTHROPIC_DEFAULT_BASE_URL,
  OPENAI_DEFAULT_BASE_URL,
  resolveProviderCapabilities,
  type LlmConfig,
  type LlmProtocol,
  type ProviderIdentity,
  type ProviderKind,
  type TransportRoute,
} from './llm-transport'

export type { LlmConfig, ProviderKind }

export const PROVIDER_KINDS: ReadonlyArray<ProviderKind> = ['anthropic', 'openai']

/** Default endpoints, exported for the Settings prefill. */
export const DEFAULT_BASE_URLS: Record<ProviderKind, string> = {
  anthropic: ANTHROPIC_DEFAULT_BASE_URL,
  openai: OPENAI_DEFAULT_BASE_URL,
}

const LEGACY_KEY = 'quil.provider'
const PREFS_KEY = 'quil.providerPrefs'

export type ProviderConfig = LlmConfig

/** Non-secret preferences persisted across sessions. */
export interface ProviderPrefs {
  provider: ProviderKind
  baseUrl: string
  model: string
  providerId?: ProviderIdentity
  protocol?: LlmProtocol
  route?: TransportRoute
}

/** Session-only configuration. The key never leaves this module. */
let memoryConfig: ProviderConfig | null = null

export function isValidProviderKind(value: unknown): value is ProviderKind {
  return value === 'anthropic' || value === 'openai'
}

function isValidProviderIdentity(value: unknown): value is ProviderIdentity {
  return value === undefined || (typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(value))
}

const URL_PATTERN = /^https?:\/\/[^\s]+$/

/** Full validation: key non-empty, model non-empty, baseUrl valid http(s). */
export function validateProviderConfig(config: ProviderConfig): string | null {
  if (!isValidProviderKind(config.provider)) return 'Choose a provider kind.'
  if (!config.apiKey.trim()) return 'Enter an API key.'
  if (!config.model.trim()) return 'Enter a model name.'
  if (!URL_PATTERN.test(config.baseUrl.trim())) return 'Enter a valid http(s) endpoint.'
  if (!isValidProviderIdentity(config.providerId)) return 'Choose a valid provider identity.'
  if (config.protocol !== undefined && config.protocol !== 'anthropic' && config.protocol !== 'openai-compatible') {
    return 'Choose a supported provider protocol.'
  }
  if (config.route !== undefined && config.route !== 'direct' && config.route !== 'same-origin-proxy') {
    return 'Choose a supported provider route.'
  }
  if (!resolveProviderCapabilities(config)) return 'Choose a provider protocol.'
  return null
}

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

/** Read the session configuration (including the key), or null when
 * unconfigured. A valid config requires key AND model AND endpoint. */
export function getStoredProviderConfig(): ProviderConfig | null {
  clearLegacyStorage()
  return memoryConfig
}

function readPrefs(): ProviderPrefs | null {
  try {
    const storage = globalThis.localStorage
    if (!storage) return null
    const raw = storage.getItem(PREFS_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const candidate = parsed as Record<string, unknown>
    if (!isValidProviderKind(candidate.provider)) return null
    if (!isValidProviderIdentity(candidate.providerId)) return null
    if (typeof candidate.baseUrl !== 'string' || !URL_PATTERN.test(candidate.baseUrl)) return null
    if (typeof candidate.model !== 'string' || !candidate.model.trim()) return null
    const protocol = candidate.protocol === undefined ? undefined : candidate.protocol
    const route = candidate.route === undefined ? undefined : candidate.route
    if (protocol !== undefined && protocol !== 'anthropic' && protocol !== 'openai-compatible') return null
    if (route !== undefined && route !== 'direct' && route !== 'same-origin-proxy') return null
    const prefs: ProviderPrefs = { provider: candidate.provider, baseUrl: candidate.baseUrl, model: candidate.model }
    if (candidate.providerId !== undefined) prefs.providerId = candidate.providerId
    if (protocol !== undefined) prefs.protocol = protocol
    if (route !== undefined) prefs.route = route
    if (!resolveProviderCapabilities(prefs)) return null
    return prefs
  } catch {
    // Storage unavailable or corrupt — degrade to no prefs.
    return null
  }
}

/** Persisted non-secret prefs (provider, endpoint, model), or null. The key
 * is not part of this — read getStoredProviderConfig() for the session key. */
export function getPersistedProviderPrefs(): ProviderPrefs | null {
  clearLegacyStorage()
  return readPrefs()
}

function writePrefs(prefs: ProviderPrefs | null): void {
  try {
    const storage = globalThis.localStorage
    if (!storage) return
    if (prefs) storage.setItem(PREFS_KEY, JSON.stringify(prefs))
    else storage.removeItem(PREFS_KEY)
  } catch {
    // Storage unavailable — session-only config still works.
  }
}

/** Hold the provider config for this session (DEC-010: key in memory only)
 * and persist the non-secret parts for next time. Null clears both. */
export function setStoredProviderConfig(config: ProviderConfig | null): void {
  clearLegacyStorage()
  if (!config) {
    memoryConfig = null
    writePrefs(null)
    return
  }
  const invalid = validateProviderConfig(config)
  if (invalid) {
    memoryConfig = null
    return
  }
  memoryConfig = {
    provider: config.provider,
    ...(config.providerId ? { providerId: config.providerId } : {}),
    ...(config.protocol ? { protocol: config.protocol } : {}),
    ...(config.route ? { route: config.route } : {}),
    baseUrl: config.baseUrl.trim(),
    model: config.model.trim(),
    apiKey: config.apiKey,
  }
  // Never persist the key — provider, base URL and model only.
  writePrefs({
    provider: memoryConfig.provider,
    ...(memoryConfig.providerId ? { providerId: memoryConfig.providerId } : {}),
    baseUrl: memoryConfig.baseUrl,
    model: memoryConfig.model,
    ...(memoryConfig.protocol ? { protocol: memoryConfig.protocol } : {}),
    ...(memoryConfig.route ? { route: memoryConfig.route } : {}),
  })
}

/** Back-compat shim: the old single-key accessor. */
export function getStoredByokKey(): string | null {
  return getStoredProviderConfig()?.apiKey ?? null
}
