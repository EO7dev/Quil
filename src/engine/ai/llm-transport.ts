// Shared LLM transport — the ONE place that talks to a real model provider.
//
// Lives in src/app/ (neutral ground): modules may not import each other, so
// both the intake and variant adapters receive this function INJECTED via
// their constructor options instead of importing anything from a sibling
// module. The transport speaks two shapes:
//
//   anthropic — POST {baseUrl}/v1/messages        (x-api-key, anthropic-version)
//   openai    — POST {baseUrl}/chat/completions   (Authorization: Bearer)
//
// Defensive standard (AGENTS.md): every call has a deadline and an
// AbortController, the response body is size-capped, and every failure is a
// typed TransportError with a message that has the API key redacted out —
// never a raw TypeError, never a leaked key. Callers (the module adapters)
// map TransportError onto their own typed ProviderError / VariantProviderError
// preserving `recoverable`.

/** UI-facing provider selection retained for backward compatibility. The
 * optional providerId carries the actual vendor identity independently from
 * the wire protocol. */
export type ProviderKind = 'anthropic' | 'openai'
export type ProviderIdentity = ProviderKind | 'nvidia' | 'openrouter' | 'custom' | (string & { readonly __providerIdentityBrand?: never })

export type LlmProtocol = 'anthropic' | 'openai-compatible'
export type TransportRoute = 'direct' | 'same-origin-proxy'

export type TokenLimitField = 'max_tokens' | 'max_completion_tokens' | 'host-sensitive'

export interface ProviderCapabilities {
  protocol: LlmProtocol
  route: TransportRoute
  tokenLimitField: TokenLimitField
}

export interface LlmConfig {
  provider: ProviderKind
  /** Optional vendor identity, independent from the wire protocol. */
  providerId?: ProviderIdentity
  /** Optional for backward compatibility; required for unknown identities. */
  protocol?: LlmProtocol
  /** Optional route override for a trusted same-origin proxy. */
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
  /** Connection probe only: asks NVIDIA reasoning models to skip thinking.
   *  Intake and generation requests never set it — the model keeps its
   *  normal reasoning behaviour where it actually helps the output. */
  disableThinking?: boolean
}

/** Injected into the module adapters: resolves to the model's plain text. */
export type CompleteFn = (config: LlmConfig, req: CompleteRequest) => Promise<string>

export const ANTHROPIC_DEFAULT_BASE_URL = 'https://api.anthropic.com'
export const OPENAI_DEFAULT_BASE_URL = 'https://api.openai.com/v1'
const NVIDIA_BROWSER_PROXY_HOST = 'integrate.api.nvidia.com'

const PROVIDER_CAPABILITIES: Record<string, Omit<ProviderCapabilities, 'route'>> = {
  anthropic: { protocol: 'anthropic', tokenLimitField: 'max_tokens' },
  openai: { protocol: 'openai-compatible', tokenLimitField: 'host-sensitive' },
  nvidia: { protocol: 'openai-compatible', tokenLimitField: 'max_tokens' },
  openrouter: { protocol: 'openai-compatible', tokenLimitField: 'max_tokens' },
}

export type TransportErrorCode =
  | 'CONFIG'
  | 'AUTH'
  | 'NOT_FOUND'
  | 'RATE_LIMITED'
  | 'PROVIDER'
  | 'NETWORK'
  | 'TIMEOUT'
  | 'CANCELLED'
  | 'INVALID_RESPONSE'
  | 'TOO_LARGE'

/** Typed transport failure. `recoverable` keeps the adapters' semantics:
 *  rate limits and provider hiccups may succeed on retry; a rejected key,
 *  a wrong model name or an oversized response will not. */
export class TransportError extends Error {
  readonly code: TransportErrorCode
  readonly recoverable: boolean
  constructor(code: TransportErrorCode, message: string, recoverable: boolean) {
    super(message)
    this.name = 'TransportError'
    this.code = code
    this.recoverable = recoverable
  }
}

export interface TransportOptions {
  fetchImpl?: typeof fetch
  /** Whole-request deadline in ms. Default 30000. */
  deadlineMs?: number
  /** Maximum response body bytes. Default 200000 (~200KB). */
  maxResponseBytes?: number
}

const DEFAULT_DEADLINE_MS = 30000
const DEFAULT_MAX_RESPONSE_BYTES = 200000

// BYOK keys must never appear in error messages, logs or reports (AGENTS.md).
// Beyond the shape-based patterns, the caller's literal key is stripped first:
// a short or unusual key still matches even when no regex would.
function redactKey(message: string, apiKey: string): string {
  let out = message
  if (apiKey) out = out.split(apiKey).join('[REDACTED KEY]')
  return out
    // sk-… and sk-ant-… (the sk- pattern covers both; length-guarded)
    .replace(/sk-[A-Za-z0-9_-]{20,}/g, '[REDACTED KEY]')
    // Bearer tokens and header echoes
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, 'Bearer [REDACTED KEY]')
    .replace(/(x-api-key|authorization)\s*:\s*\S+/gi, '$1: [REDACTED KEY]')
}

function normalizeBaseUrl(baseUrl: string, fallback: string): string {
  const trimmed = baseUrl.trim()
  return (trimmed || fallback).replace(/\/+$/, '')
}

function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

function endpointCapabilities(baseUrl: string): Pick<ProviderCapabilities, 'route'> | null {
  try {
    return new URL(baseUrl).hostname === NVIDIA_BROWSER_PROXY_HOST ? { route: 'same-origin-proxy' } : null
  } catch {
    return null
  }
}

/** Resolve wire behavior without making the transport depend on provider-name
 * branches. The endpoint matcher handles legacy NVIDIA configurations and
 * keeps its CORS workaround tied to the endpoint capability itself. */
export function resolveProviderCapabilities(config: Pick<LlmConfig, 'provider' | 'providerId' | 'protocol' | 'route' | 'baseUrl'>): ProviderCapabilities | null {
  const identity = config.providerId ?? config.provider
  const registered = PROVIDER_CAPABILITIES[identity]
  const protocol = config.protocol ?? registered?.protocol
  if (!protocol) return null

  const endpoint = endpointCapabilities(config.baseUrl)
  const route = config.route ?? endpoint?.route ?? 'direct'
  const tokenLimitField = registered?.tokenLimitField ?? 'max_tokens'
  return { protocol, route, tokenLimitField }
}

function joinBlocks(blocks: Array<{ type?: string; text?: string } | undefined>): string {
  return (blocks ?? [])
    .filter((block) => block !== undefined && (block.type === 'text' || block.text !== undefined))
    .map((block) => block?.text ?? '')
    .join('\n')
}

/** Build a `complete` function (injectable, testable with a fake fetch). */
export function createComplete(options: TransportOptions = {}): CompleteFn {
  const fetchImpl = options.fetchImpl ?? fetch
  const deadlineMs = options.deadlineMs ?? DEFAULT_DEADLINE_MS
  const maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES

  return async (config: LlmConfig, req: CompleteRequest): Promise<string> => {
    if (!config.apiKey.trim()) throw new TransportError('CONFIG', 'API key is missing', false)
    if (!config.model.trim()) throw new TransportError('CONFIG', 'Model name is missing', false)

    if (!Number.isSafeInteger(req.maxTokens) || req.maxTokens < 1) {
      throw new TransportError('CONFIG', 'Output token limit must be a positive integer', false)
    }
    const baseUrl = normalizeBaseUrl(config.baseUrl, config.provider === 'anthropic' ? ANTHROPIC_DEFAULT_BASE_URL : OPENAI_DEFAULT_BASE_URL)
    if (!isHttpUrl(baseUrl)) {
      throw new TransportError('CONFIG', 'Provider endpoint must be an absolute http(s) URL', false)
    }

    const capabilities = resolveProviderCapabilities({ ...config, baseUrl })
    if (!capabilities) throw new TransportError('CONFIG', 'Provider protocol is not configured', false)

    const host = new URL(baseUrl).hostname
    const useCompletionTokens = capabilities.protocol === 'openai-compatible' &&
      (capabilities.tokenLimitField === 'max_completion_tokens' ||
        (capabilities.tokenLimitField === 'host-sensitive' && host === 'api.openai.com'))
    const limitField = useCompletionTokens ? 'max_completion_tokens' : 'max_tokens'
    const key = config.apiKey
    let url: string
    let headers: Record<string, string>
    let body: Record<string, unknown>

    if (capabilities.protocol === 'anthropic') {
      url = `${baseUrl}/v1/messages`
      headers = {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        // Browser → Anthropic CORS requires this opt-in header, or the
        // preflight fails and fetch reports an opaque network error.
        'anthropic-dangerous-direct-browser-access': 'true',
      }
      body = {
        model: config.model,
        [limitField]: req.maxTokens,
        system: req.system,
        messages: [{ role: 'user', content: req.user }],
      }
    } else if (capabilities.protocol === 'openai-compatible') {
      // A same-origin route is an explicit transport capability. The BYOK key
      // remains in memory and is sent only in the intended authorization header.
      url = capabilities.route === 'same-origin-proxy' ? '/api/llm' : `${baseUrl}/chat/completions`
      headers = {
        'content-type': 'application/json',
        Authorization: `Bearer ${key}`,
      }
      // Nemotron-family reasoning models spend completion tokens on internal
      // reasoning before writing `content`; with a small budget `content`
      // comes back empty (finish_reason=length). NVIDIA hosts accept this
      // flag to turn thinking off — other servers never see it. Gated on
      // disableThinking so only the connection probe uses it; real intake
      // and generation calls keep the model's normal reasoning behaviour.
      const nvidiaThinking =
        host === NVIDIA_BROWSER_PROXY_HOST && req.disableThinking ? { chat_template_kwargs: { thinking: false } } : {}
      body = {
        model: config.model,
        messages: [
          { role: 'system', content: req.system },
          { role: 'user', content: req.user },
        ],
        [limitField]: req.maxTokens,
        ...nvidiaThinking,
      }
    } else {
      throw new TransportError('CONFIG', 'Provider protocol is not configured', false)
    }

    // Deadline + caller signal combined into one controller. An already-
    // aborted caller signal rejects immediately — no request is sent.
    if (req.signal?.aborted) {
      throw new TransportError('CANCELLED', 'Request cancelled', true)
    }
    const wire = JSON.stringify(body)
    if (new TextEncoder().encode(wire).length > 65536) throw new TransportError('TOO_LARGE','Shorten the model request.',false)
    const combined = new AbortController()
    const abort = () => { combined.abort() }
    const deadline = setTimeout(abort,deadlineMs)
    req.signal?.addEventListener('abort',abort)
    const stopped = new Promise<never>((_,reject)=>{
      combined.signal.addEventListener('abort',() => { reject(new Error('Stopped')) },{once:true})
    })
    let text = ''
    try {
      const res = await Promise.race([fetchImpl(url, {
        method:'POST',headers,body:wire,signal:combined.signal,
      }),stopped])
      const reader = res.body?.getReader()
      try {
        if (Number(res.headers.get('content-length')) > maxResponseBytes) {
          throw new TransportError('TOO_LARGE','Response exceeds size cap',false)
        }
        if (reader) {
          const decoder = new TextDecoder('utf-8',{fatal:true})
          let bytes = 0
          for (;;) {
            const chunk = await Promise.race([reader.read(),stopped])
            if (chunk.done) break
            bytes += chunk.value.byteLength
            if (bytes > maxResponseBytes) throw new TransportError('TOO_LARGE','Response body exceeds size cap',false)
            text += decoder.decode(chunk.value,{stream:true})
          }
          text += decoder.decode()
        }
      } finally {
        void reader?.cancel().catch(()=>undefined)
      }
      if (!res.ok) {
        const detail = redactKey(text,key) !== text ? '[REDACTED KEY]' : ''
        if (res.status === 401 || res.status === 403) {
          throw new TransportError('AUTH', `API key rejected by the provider (${res.status})${detail ? `: ${detail}` : ''}`, false)
        }
        if (res.status === 404) {
          throw new TransportError('NOT_FOUND', `Model or endpoint not found: check the model name (${res.status})${detail ? `: ${detail}` : ''}`, false)
        }
        if (res.status === 429) {
          throw new TransportError('RATE_LIMITED', `Provider rate limited the request (${res.status})${detail ? `: ${detail}` : ''}`, true)
        }
        if (res.status >= 500 && res.status < 600) {
          throw new TransportError('PROVIDER', `Provider error (${res.status})${detail ? `: ${detail}` : ''}`, true)
        }
        throw new TransportError('INVALID_RESPONSE', `Provider returned ${res.status}${detail ? `: ${detail}` : ''}`, true)
      }

    } catch (error) {
      if (combined.signal.aborted) {
        throw req.signal?.aborted ? new TransportError('CANCELLED','Request cancelled',true)
          : new TransportError('TIMEOUT','Model request timed out',true)
      }
      if (error instanceof TransportError) throw error
      throw new TransportError('NETWORK','Could not reach the provider. Check the connection and endpoint.',true)
    } finally {
      clearTimeout(deadline)
      req.signal?.removeEventListener('abort',abort)
    }
    let json: unknown
    try {
      json = JSON.parse(text)
    } catch {
      throw new TransportError('INVALID_RESPONSE', 'Provider returned non-JSON', true)
    }

    if (capabilities.protocol === 'anthropic') {
      const envelope = json as { content?: Array<{ type?: string; text?: string }> }
      const out = joinBlocks(envelope.content ?? [])
      if (!out.trim()) throw new TransportError('INVALID_RESPONSE', 'Model returned no text content', true)
      return out
    }

    const completion = json as {
      choices?: Array<{ message?: { content?: unknown; reasoning_content?: unknown } }>
    }
    const message = completion.choices?.[0]?.message
    // Type-guard both fields: a malformed envelope must stay a typed
    // INVALID_RESPONSE, never an uncaught TypeError on .trim().
    const out = typeof message?.content === 'string' ? message.content : ''
    if (!out.trim()) {
      // A reasoning model that ran out of tokens mid-think answers with an
      // empty `content` but a full `reasoning_content` — name that cause
      // instead of the generic "no text" so BYOK users can fix the config.
      const reasoning = typeof message?.reasoning_content === 'string' ? message.reasoning_content : ''
      if (reasoning.trim()) {
        throw new TransportError(
          'INVALID_RESPONSE',
          'Model spent the whole token budget on reasoning — raise max tokens or disable thinking',
          true
        )
      }
      throw new TransportError('INVALID_RESPONSE', 'Model returned no text content', true)
    }
    return out
  }
}

/** The transport the app injects into the adapters. */
export const complete: CompleteFn = createComplete()
