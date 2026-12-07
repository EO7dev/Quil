// src/app/verified-models.ts
// Verified model-id snapshot for the Settings model combobox.
//
// These are REAL provider model ids, gathered from public provider/model
// directories on 2026-12-07 (sources below). A snapshot goes stale — provider
// dashboards are the source of truth — so the combobox ALWAYS allows typing a
// custom id (X2: any model id the provider serves, no hard-coded allowlist;
// the transport never rejects ids not listed here).
//
// Sources consulted 2026-12-07:
//   - anthropic.com/news/models (release announcements)
//   - benchlm.ai/providers/anthropic, benchlm.ai/providers/openai (API id directories)
//   - aibusinessweekly.net/p/openai-models-list (chat-completions-capable ids, Nov 2026)
//   - taku.ai/blog/claude-model-names (dateless-id format notes)
// Official docs (platform.claude.com, developers.openai.com) were unreachable
// from this sandbox (region redirect / 403); ids are cross-checked across the
// directories above but should be treated as best-effort.

export interface VerifiedModel {
  /** exact API model id to send to the provider */
  id: string
  /** human-readable display name */
  name: string
}

import type { ProviderKind } from './llm-transport'

export const VERIFIED_MODELS: Record<ProviderKind, VerifiedModel[]> = {
  anthropic: [
    { id: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
    { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
    { id: 'claude-fable-5-2', name: 'Claude Fable 5.2' },
    { id: 'claude-mythos-5-2', name: 'Claude Mythos 5.2' },
    { id: 'claude-fable-5-1', name: 'Claude Fable 5.1' },
    { id: 'claude-opus-5', name: 'Claude Opus 5' },
    { id: 'claude-sonnet-5', name: 'Claude Sonnet 5' },
    { id: 'claude-mythos-5', name: 'Claude Mythos 5' },
    { id: 'claude-opus-4-8', name: 'Claude Opus 4.8' },
    { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6' },
    { id: 'claude-haiku-4-5', name: 'Claude Haiku 4.5' },
    { id: 'claude-sonnet-4-5', name: 'Claude Sonnet 4.5' },
    { id: 'claude-3-7-sonnet', name: 'Claude 3.7 Sonnet (legacy)' },
    { id: 'claude-3-5-haiku', name: 'Claude 3.5 Haiku (legacy)' },
  ],
  openai: [
    { id: 'gpt-6.2-astra', name: 'GPT-6.2 Astra' },
    { id: 'gpt-6.2-sol', name: 'GPT-6.2 Sol' },
    { id: 'gpt-6.1-terra', name: 'GPT-6.1 Terra' },
    { id: 'gpt-6.1-sol', name: 'GPT-6.1 Sol' },
    { id: 'gpt-6-luna', name: 'GPT-6 Luna' },
    { id: 'gpt-6-astra', name: 'GPT-6 Astra' },
    { id: 'gpt-5.6-sol', name: 'GPT-5.6 Sol' },
    { id: 'gpt-5.6-terra', name: 'GPT-5.6 Terra' },
    { id: 'gpt-5.6-luna', name: 'GPT-5.6 Luna' },
    { id: 'gpt-5.5', name: 'GPT-5.5' },
    { id: 'gpt-5.5-pro', name: 'GPT-5.5 Pro' },
    { id: 'gpt-5.4', name: 'GPT-5.4' },
    { id: 'gpt-5.4-mini', name: 'GPT-5.4 mini' },
    { id: 'gpt-5.2', name: 'GPT-5.2' },
  ],
}
