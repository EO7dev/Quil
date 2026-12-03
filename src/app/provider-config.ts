// src/app/provider-config.ts
// Single place the app decides between the real BYOK adapters and the mock
// providers.
//
// A real adapter is constructed only when BOTH a key and a valid http(s)
// endpoint are stored. Configuring just a key (the easy mistake) leaves the
// app on the mock provider instead of silently calling a placeholder host
// that cannot resolve.

import { createLlmAdapter as createIntakeLlm } from '../modules/intake/adapters/llm-adapter'
import { mockProvider as intakeMock } from '../modules/intake/mock-provider'
import type { AIProvider } from '../modules/intake/provider'
import { createLlmAdapter as createVariantLlm } from '../modules/variants/llm-adapter'
import { mockProvider as variantMock } from '../modules/variants/mock-provider'
import type { VariantProvider } from '../modules/variants/provider'
import { getStoredProviderConfig } from './byok'

/** The intake provider, or the deterministic mock when BYOK is not configured. */
export function resolveIntakeProvider(): AIProvider {
  const config = getStoredProviderConfig()
  if (!config) return intakeMock
  return createIntakeLlm({ apiKey: config.apiKey, baseUrl: config.baseUrl })
}

/** The variant provider, or the deterministic mock when BYOK is not configured. */
export function resolveVariantProvider(): VariantProvider {
  const config = getStoredProviderConfig()
  if (!config) return variantMock
  return createVariantLlm({ apiKey: config.apiKey, baseUrl: config.baseUrl })
}