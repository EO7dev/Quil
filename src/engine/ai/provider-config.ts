// src/engine/ai/provider-config.ts
// Single place the app decides between the real BYOK adapters and nothing.
//
// A real adapter is constructed only when a full valid config (provider kind,
// key, model, http(s) endpoint) is stored for this session. When it is not,
// resolve* returns NULL — the entry points (IntakeFlow, SpecFlow,
// GeneratePanel, the Workspace gate) show an explicit "Connect a model" state
// instead. The mock provider has been erased (SCR-003 revised): there is no
// demo mode and no offline fallback — nothing runs without BYOK.

import { complete } from './llm-transport'
import type { LlmConfig } from './llm-transport'
import { createLlmAdapter as createIntakeLlm } from '../../modules/intake/adapters/llm-adapter'
import type { AIProvider } from '../../modules/intake/provider'
import { createLlmAdapter as createVariantLlm } from '../../modules/variants/llm-adapter'
import type { VariantProvider } from '../../modules/variants/provider'
import { getStoredProviderConfig } from './byok'

function storedConfig(): LlmConfig | null {
  const config = getStoredProviderConfig()
  return config
    ? {
        provider: config.provider,
        ...(config.providerId ? { providerId: config.providerId } : {}),
        ...(config.protocol ? { protocol: config.protocol } : {}),
        ...(config.route ? { route: config.route } : {}),
        baseUrl: config.baseUrl,
        model: config.model,
        apiKey: config.apiKey,
      }
    : null
}

/** True when a full BYOK config (provider + key + model + endpoint) is stored
 * for this session. The workspace and every AI entry point gate on this: the
 * workspace only starts when BYOK has been set. */
export function isByokConfigured(): boolean {
  return getStoredProviderConfig() !== null
}

/** The intake provider, or null when BYOK is not configured. */
export function resolveIntakeProvider(): AIProvider | null {
  const config = storedConfig()
  if (!config) return null
  return createIntakeLlm({ config, complete })
}

/** The variant provider, or null when BYOK is not configured. */
export function resolveVariantProvider(): VariantProvider | null {
  const config = storedConfig()
  if (!config) return null
  return createVariantLlm({ config, complete })
}
