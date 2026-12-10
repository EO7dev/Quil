// src/app/provider-config.ts
// Single place the app decides between the real BYOK adapters and nothing.
//
// A real adapter is constructed only when a full valid config (provider kind,
// key, model, http(s) endpoint) is stored for this session. When it is not,
// resolve* returns NULL — the entry points (IntakeFlow, SpecFlow,
// GeneratePanel) show an explicit "Connect a model" state instead. There is
// NO silent mock fallback: the deterministic mock stays available for tests
// and for the explicitly-labelled demo mode (IntakeFlow's demo switch), never
// as an automatic default (SCR-003).

import { complete } from './llm-transport'
import type { LlmConfig } from './llm-transport'
import { createLlmAdapter as createIntakeLlm } from '../../modules/intake/adapters/llm-adapter'
import type { AIProvider } from '../../modules/intake/provider'
import { createLlmAdapter as createVariantLlm } from '../../modules/variants/llm-adapter'
import type { VariantProvider } from '../../modules/variants/provider'
import { getStoredProviderConfig } from './byok'
import { mockProvider } from '../../modules/intake/mock-provider'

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

/** The explicitly-labelled demo intake provider (IntakeFlow's demo switch), or
 * null when BYOK is not configured. The mock never runs as an automatic
 * default (SCR-003); the demo choice is made at the UI call site. */
export function resolveIntakeProviderOrDemo(demo: boolean): AIProvider | null {
  if (demo) return mockProvider
  return resolveIntakeProvider()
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
