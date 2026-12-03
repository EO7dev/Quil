// Direct-LLM adapter for the variant generator (Part 5.3).
//
// Speaks the Anthropic Messages API shape so a user's key goes straight from
// their browser to their provider — no Quil proxy to host. Any
// Anthropic-compatible gateway works by changing baseUrl.
//
// Self-contained by module rule (modules may not import each other): its own
// deadline, size caps and key redaction, mirroring byok-adapter. Every
// response is parsed with variantOutputSchema — unknown keys, over-cap
// candidate counts and non-JSON bodies fail closed with VariantProviderError.
//
// Untrusted text (the page context the app derived from user answers, and any
// instruction the user typed) is escaped before it enters the message so it
// cannot close the prompt's delimiters early.

import type { VariantContext, VariantOutput } from './schemas'
import type { VariantProvider } from './provider'
import { VariantProviderError } from './provider'
import { variantOutputSchema } from './schemas'
import { VARIANT_SYSTEM_PROMPT } from './prompts'

export interface LlmAdapterOptions {
  apiKey: string
  /** Origin of an Anthropic-compatible Messages API, e.g. https://api.anthropic.com */
  baseUrl: string
  fetchImpl?: typeof fetch
  deadlineMs?: number
  maxResponseBytes?: number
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
  private apiKey: string
  private baseUrl: string
  private fetchImpl: typeof fetch
  private deadlineMs: number
  private maxResponseBytes: number
  private maxTokens: number

  constructor(options: LlmAdapterOptions) {
    this.apiKey = options.apiKey
    this.baseUrl = options.baseUrl.replace(/\/$/, '')
    this.fetchImpl = options.fetchImpl ?? fetch
    this.deadlineMs = options.deadlineMs ?? 30000
    this.maxResponseBytes = options.maxResponseBytes ?? 200000
    this.maxTokens = options.maxTokens ?? 8192
  }

  /** Redact the key from any message so it can never reach a log or the UI. */
  private redact(message: string): string {
    return message
      .replace(/sk-[A-Za-z0-9_-]{20,}/g, '[REDACTED KEY]')
      .replace(/x-api-key:\s*\S+/gi, 'x-api-key: [REDACTED KEY]')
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

    const bodyStr = JSON.stringify({
      system: VARIANT_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
      max_tokens: this.maxTokens,
    })

    const controller = new AbortController()
    const deadline = setTimeout(() => controller.abort(), this.deadlineMs)

    const combined = new AbortController()
    input.signal?.addEventListener('abort', () => combined.abort(), { once: true })
    if (input.signal?.aborted) combined.abort()
    // The deadline aborts the same combined signal the caller's signal feeds.
    controller.signal.addEventListener('abort', () => combined.abort(), { once: true })

    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/messages`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: bodyStr,
        signal: combined.signal,
      })

      if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new VariantProviderError(
          'INVALID_RESPONSE',
          this.redact(`Provider returned ${res.status}: ${body.slice(0, 500)}`),
          'provider-response',
          'propose-variants',
          true
        )
      }

      const contentLength = Number(res.headers.get('content-length') ?? '0')
      if (contentLength > 0 && contentLength > this.maxResponseBytes) {
        throw new VariantProviderError('TOO_LARGE', `Response ${contentLength} bytes exceeds cap`, 'provider-response', 'propose-variants', false)
      }

      const text = await res.text()
      if (new TextEncoder().encode(text).length > this.maxResponseBytes) {
        throw new VariantProviderError('TOO_LARGE', 'Response body exceeds size cap', 'provider-response', 'propose-variants', false)
      }

      const json = JSON.parse(text) as { content?: Array<{ type?: string; text?: string }> }
      const modelText = (json.content ?? [])
        .filter((block) => block.type === 'text' || block.text !== undefined)
        .map((block) => block.text ?? '')
        .join('\n')
      if (!modelText.trim()) {
        throw new VariantProviderError('INVALID_RESPONSE', 'Model returned no text content', 'provider-response', 'propose-variants', true)
      }

      return variantOutputSchema.parse(extractJson(modelText))
    } catch (err) {
      if (err instanceof VariantProviderError) throw err
      if (err instanceof SyntaxError) {
        throw new VariantProviderError('INVALID_RESPONSE', 'Provider returned non-JSON', 'provider-response', 'propose-variants', true)
      }
      throw err
    } finally {
      clearTimeout(deadline)
    }
  }

  /** Clear the key from memory. */
  destroy(): void {
    this.apiKey = ''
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