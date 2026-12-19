import { checkPrompt } from '../../core/prompt-budget'
// Direct-LLM adapter for the variant generator (Part 5.3).
//
// The transport is INJECTED (a `complete(config, req)` function from
// src/app/llm-transport.ts, built by src/app/provider-config.ts), so a user's
// key goes straight from their browser to their provider — no Quil proxy.
// The transport speaks the provider's wire shape (Anthropic Messages or
// OpenAI-compatible). Self-contained by module rule (modules may not import
// each other): the adapter receives the transport, it never imports app/
// state itself, and it owns key redaction as defense in depth.
//
// Every response is parsed with variantOutputSchema — unknown keys, over-cap
// candidate counts and non-JSON bodies fail closed with VariantProviderError.
// Transport failures map onto VariantProviderError preserving the transport's
// `recoverable` semantics.
//
// Untrusted text (the page context the app derived from user answers, and any
// instruction the user typed) is escaped before it enters the message so it
// cannot close the prompt's delimiters early.

// Injected transport contract (structural). The real implementation lives in
// src/app/llm-transport.ts (app/ composes; modules import core/ only, so the
// transport arrives via constructor injection and matches this shape).
export type ProviderKind = 'anthropic' | 'openai'
export type LlmProtocol = 'anthropic' | 'openai-compatible'
export type TransportRoute = 'direct' | 'same-origin-proxy'

export interface LlmConfig {
  provider: ProviderKind
  providerId?: string
  protocol?: LlmProtocol
  route?: TransportRoute
  baseUrl: string
  model: string
  apiKey: string
}

export interface CompleteRequest {
  system: string
  user: string
  maxTokens: number
  signal?: AbortSignal
}

/** Injected transport: resolves to the model's plain text. */
export type CompleteFn = (config: LlmConfig, req: CompleteRequest) => Promise<string>

import type { VariantContext, VariantOutput } from './schemas'
import type { VariantProvider } from './provider'
import { VariantProviderError } from './provider'
import { variantOutputSchema } from './schemas'
import { VARIANT_SYSTEM_PROMPT } from './prompts'

export interface LlmAdapterOptions {
  /** Full provider config: kind, endpoint, model, key (memory only). */
  config: LlmConfig
  /** Injected transport (src/app/llm-transport.ts complete()). */
  complete: CompleteFn
  maxTokens?: number
}

/** Tag names a user must not be able to close early inside a prompt block. */
const BLOCK_TAGS = ['context', 'instruction', 'system', 'schema', 'user_turn']

/** Escape `<` before any block tag so the literal close/open substring cannot
 *  appear. Same approach as modules/intake's delimit(); duplicated here
 *  because modules may not import each other. */
/** Escape `<` and `>` so a tag can never open or close a prompt block. */
function escapeTags(s: string): string {
  // Build the replacements by concatenation: the escaped forms must be
  // text, not the live angle brackets (an earlier version escaped `<`
  // with `<` — a silent no-op that let prompt blocks be closed early).
  return s.split('<').join('&' + 'lt;').split('>').join('&' + 'gt;')
}

export function delimit(tag: string, text: string): string {
  let out = text
  for (const blockTag of BLOCK_TAGS.includes(tag) ? BLOCK_TAGS : [...BLOCK_TAGS, tag]) {
    out = out.split(`</${blockTag}>`).join(escapeTags(`</${blockTag}>`))
    out = out.split(`<${blockTag}`).join(escapeTags(`<${blockTag}`))
  }
  return out
}

export class LlmAdapter implements VariantProvider {
  private config: LlmConfig
  private complete: CompleteFn
  private maxTokens: number

  constructor(options: LlmAdapterOptions) {
    this.config = { ...options.config }
    this.complete = options.complete
    this.maxTokens = options.maxTokens ?? 8192
  }

  /** Redact the key from any message so it can never reach a log or the UI.
   * Defense in depth: the transport redacts its own errors already. */
  private redact(message: string): string {
    const key = this.config.apiKey
    const out = key ? message.split(key).join('[REDACTED KEY]') : message
    return out
      .replace(/sk-[A-Za-z0-9_-]{20,}/g, '[REDACTED KEY]')
      .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED KEY]')
      .replace(/(x-api-key|authorization)\s*:\s*\S+/gi, '$1: [REDACTED KEY]')
  }

  async proposeVariants(input: {
    context: VariantContext
    instruction: string | null
    signal?: AbortSignal
  }): Promise<VariantOutput> {
    const userMessage = [
      `<context>\n${delimit('context', JSON.stringify(input.context))}\n</context>`,
      input.instruction ? `<instruction>\n${delimit('instruction', input.instruction)}\n</instruction>` : '',
      'Propose up to three candidates as the schema requires. Return JSON only.',
    ]
      .filter(Boolean)
      .join('\n')

    try {
      const payload = {
        system: VARIANT_SYSTEM_PROMPT,
        user: this.redact(userMessage),
        maxTokens: this.maxTokens,
        signal: input.signal,
      }
      checkPrompt(payload.system,payload.user)
      const modelText = await this.complete(this.config,payload)
      return variantOutputSchema.parse(extractJson(modelText))
    } catch (err) {
      if (err instanceof VariantProviderError) throw err
      // ZodError (schema violation) surfaces raw, as before — fail closed.
      if (err instanceof SyntaxError) {
        throw new VariantProviderError('INVALID_RESPONSE', 'Provider returned non-JSON', 'provider-response', 'propose-variants', true)
      }
      const message = err instanceof Error ? err.message : String(err)
      const recoverable = typeof err === 'object' && err !== null && 'recoverable' in err
        ? Boolean((err as { recoverable?: boolean }).recoverable)
        : true
      throw new VariantProviderError(
        typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
          ? (err as { code: string }).code
          : 'INVALID_RESPONSE',
        this.redact(message),
        'provider-response',
        'propose-variants',
        recoverable
      )
    }
  }

  /** Clear the key from memory. */
  destroy(): void {
    this.config = { ...this.config, apiKey: '' }
  }
}

/** Parse the model's text as JSON, tolerating code fences. Fail closed. */
export function extractJson(text: string): unknown {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidates = [trimmed]
  if (fenced?.[1]) candidates.push(fenced[1].trim())
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) candidates.push(trimmed.slice(start, end + 1))

  for (const candidate of candidates) {
    try {
      return JSON.parse(candidate)
    } catch {
      // next candidate
    }
  }
  throw new VariantProviderError('INVALID_RESPONSE', 'Provider returned non-JSON', 'provider-response', 'propose-variants', true)
}

export function createLlmAdapter(options: LlmAdapterOptions): LlmAdapter {
  return new LlmAdapter(options)
}
