// Direct-LLM adapter for Module B/C (Intake + Page Specification).
//
// Speaks the Anthropic Messages API shape (system + messages, x-api-key) so a
// user's key goes straight from their browser to their provider — no Quil
// proxy to host. Any Anthropic-compatible gateway works by changing baseUrl.
//
// The application owns the contract: the system prompt comes from prompts.ts
// (built from the same slot schema the validator uses), and every response is
// parsed with the strict Zod schemas from schemas.ts. Untrusted user text is
// wrapped with delimit() before it enters a message, so injected instructions
// are data inside a delimited field rather than instructions to the model.
//
// Fail closed: a non-JSON body, a schema violation, an oversized response, or
// an aborted deadline all raise a typed ProviderError and touch no state.

import type {
  AIProvider,
  FollowUpQuestion,
  GeneratedPageSpec,
  PageSuggestion,
  PlanIntakeTurnInput,
} from '../provider'
import { ProviderError } from '../provider'
import {
  followUpQuestionsResponseSchema,
  intakeTurnOutputSchema,
  pageSpecResponseSchema,
  parseProviderResponse,
  suggestPagesResponseSchema,
  type IntakeTurnOutput,
} from '../schemas'
import { RequestLayer } from '../request-layer'
import { INTAKE_SYSTEM_PROMPT } from '../prompts'
import { delimit } from '../context'

export interface LlmAdapterOptions {
  apiKey: string
  /** Origin of an Anthropic-compatible Messages API, e.g. https://api.anthropic.com */
  baseUrl: string
  fetchImpl?: typeof fetch
  requestLayer?: RequestLayer
  /** Per-operation output caps. Spec generation needs the most room. */
  maxTokens?: { default: number; pageSpec: number }
}

/** Operation tag → the model-facing instruction that frames the request. */
type Operation = 'follow-up-questions' | 'suggest-pages' | 'generate-page-spec' | 'plan-intake-turn'

const DEFAULT_MAX_TOKENS = { default: 4096, pageSpec: 8192 }

export class LlmAdapter implements AIProvider {
  private apiKey: string
  private baseUrl: string
  private fetchImpl: typeof fetch
  private requestLayer: RequestLayer
  private maxTokens: { default: number; pageSpec: number }

  constructor(options: LlmAdapterOptions) {
    this.apiKey = options.apiKey
    this.baseUrl = options.baseUrl.replace(/\/$/, '')
    this.fetchImpl = options.fetchImpl ?? fetch
    this.requestLayer = options.requestLayer ?? new RequestLayer()
    this.maxTokens = options.maxTokens ?? DEFAULT_MAX_TOKENS
  }

  /** Redact the key from any message so it can never reach a log or the UI. */
  private redact(message: string): string {
    return message
      .replace(/sk-[A-Za-z0-9_-]{20,}/g, '[REDACTED KEY]')
      .replace(/x-api-key:\s*\S+/gi, 'x-api-key: [REDACTED KEY]')
  }

  /** One Messages API call: system prompt + one delimited user message, then
   *  strict schema parse of the model's JSON reply. */
  private async call<T>(
    operation: Operation,
    userMessage: string,
    parse: (json: unknown) => T,
    signal?: AbortSignal
  ): Promise<T> {
    const body = JSON.stringify({
      system: INTAKE_SYSTEM_PROMPT,
      messages: [{ role: 'user', content: userMessage }],
      max_tokens: operation === 'generate-page-spec' ? this.maxTokens.pageSpec : this.maxTokens.default,
    })

    try {
      return await this.requestLayer.request(
        operation,
        `${this.baseUrl}/v1/messages`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-api-key': this.apiKey,
            'anthropic-version': '2023-06-01',
          },
          body,
        },
        (json) => {
        // Unwrap the Messages envelope, then extract the model's JSON from its
        // text. The prompt demands JSON-only output, but a model may still wrap
        // it in fences — stripping them here keeps the strict parse meaningful.
        const envelope = json as { content?: Array<{ type?: string; text?: string }> }
        const text = (envelope.content ?? [])
          .filter((block) => block.type === 'text' || block.text !== undefined)
          .map((block) => block.text ?? '')
          .join('\n')
        if (!text.trim()) {
          throw new ProviderError('INVALID_RESPONSE', 'Model returned no text content', 'provider-response', operation, true)
        }
          return parse(extractJson(text, operation))
        },
        { signal }
      )
    } catch (err) {
      // Defense in depth: the request layer redacts its own messages, but a
      // network-level error could still carry the key — strip it on the way out.
      const message = err instanceof Error ? err.message : String(err)
      throw new ProviderError(
        err instanceof ProviderError ? err.code : 'INVALID_RESPONSE',
        this.redact(message),
        err instanceof ProviderError ? err.rule : 'provider-response',
        operation,
        err instanceof ProviderError ? err.recoverable : true
      )
    }
  }

  async generateFollowUpQuestions(
    input: { brief: string; answers: Record<string, string> },
    signal?: AbortSignal
  ): Promise<FollowUpQuestion[]> {
    const message = [
      delimit('brief', input.brief),
      `answers: ${delimit('answers', JSON.stringify(input.answers))}`,
      'Return up to 6 follow-up questions as the schema requires.',
    ].join('\n')

    const parsed = await this.call('follow-up-questions', message, (json) =>
      parseProviderResponse(followUpQuestionsResponseSchema, json, 'follow-up-questions'), signal
    )
    return parsed.questions
  }

  async suggestPages(
    input: { brief: string; answers: Record<string, string> },
    signal?: AbortSignal
  ): Promise<PageSuggestion[]> {
    const message = [
      delimit('brief', input.brief),
      `answers: ${delimit('answers', JSON.stringify(input.answers))}`,
      'Suggest the pages this site needs. Return JSON only.',
    ].join('\n')

    const parsed = await this.call('suggest-pages', message, (json) =>
      parseProviderResponse(suggestPagesResponseSchema, json, 'suggest-pages'), signal
    )
    return parsed.pages
  }

  async generatePageSpec(
    input: { brief: string; answers: Record<string, string>; pageName: string },
    signal?: AbortSignal
  ): Promise<GeneratedPageSpec> {
    const message = [
      delimit('brief', input.brief),
      `answers: ${delimit('answers', JSON.stringify(input.answers))}`,
      `page: ${delimit('page', input.pageName)}`,
      'Design the page blueprint: sections with their elements. Return JSON only.',
    ].join('\n')

    const parsed = await this.call('generate-page-spec', message, (json) =>
      parseProviderResponse(pageSpecResponseSchema, json, 'generate-page-spec'), signal
    )
    return parsed
  }

  async planIntakeTurn(input: PlanIntakeTurnInput, signal?: AbortSignal): Promise<IntakeTurnOutput> {
    // The schema block is generated from the same slot definitions the
    // validator uses, so prompt and validator cannot drift.
    const message = [
      `<schema>\n${input.schema}\n</schema>`,
      `state: ${delimit('state', JSON.stringify(input.state))}`,
      input.summary ? `summary: ${delimit('summary', input.summary)}` : '',
      input.lastQuestion ? `last_question: ${delimit('last_question', input.lastQuestion)}` : '',
      `user_turn: ${delimit('user_turn', input.userTurn)}`,
    ]
      .filter(Boolean)
      .join('\n')

    const parsed = await this.call('plan-intake-turn', message, (json) =>
      parseProviderResponse(intakeTurnOutputSchema, json, 'plan-intake-turn'), signal
    )
    return parsed
  }

  /** Clear the key from memory. */
  destroy(): void {
    this.apiKey = ''
  }
}

/** Extract the model's JSON from its text reply: parse as-is, else strip code
 *  fences, else take the first balanced-looking object span. Fail closed. */
export function extractJson(text: string, target: string): unknown {
  const trimmed = text.trim()
  const attempts: string[] = [trimmed]

  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced?.[1]) attempts.push(fenced[1].trim())

  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) attempts.push(trimmed.slice(start, end + 1))

  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt)
    } catch {
      // try the next candidate
    }
  }
  throw new ProviderError(
    'INVALID_RESPONSE',
    `Provider returned non-JSON for ${target}: ${trimmed.slice(0, 200)}`,
    'provider-response',
    target,
    true
  )
}

export function createLlmAdapter(options: LlmAdapterOptions): LlmAdapter {
  return new LlmAdapter(options)
}