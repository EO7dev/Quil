# Feature contract: BYOK provider identity and transport capabilities

- **Feature:** BYOK provider identity, wire protocol, and transport capabilities
- **User outcome:** Quil can route BYOK requests for native and OpenAI-compatible providers without coupling provider identity to HTTP wire format.
- **Status:** approved

## Commands added / changed

None. This is an engine transport and configuration contract change. Existing `complete` and provider-resolution signatures remain in place.

## State slices the UI reads

No new state slices. Existing provider, endpoint, and model preferences remain the only persisted non-secret fields. API keys remain session-only memory.

## Error codes and proposed UX per code

No new error codes. Existing `TransportErrorCode` values and recoverability semantics remain unchanged.

| Code | When | UI treatment |
|---|---|---|
| `CONFIG` | Provider identity, protocol, endpoint, key, or model cannot be resolved safely. | Existing provider-configuration error treatment. |
| `NETWORK`, `TIMEOUT`, `CANCELLED`, `AUTH`, `NOT_FOUND`, `RATE_LIMITED`, `PROVIDER`, `INVALID_RESPONSE`, `TOO_LARGE` | Existing transport failure cases. | Existing error treatment. |

## Engine API added

No new public function is required. The existing exported `ProviderKind` and `LlmConfig` types gain capability-oriented semantics:

```ts
export type ProviderKind = 'anthropic' | 'openai'
export type ProviderIdentity = ProviderKind | 'nvidia' | 'openrouter' | 'custom' | (string & { readonly __providerIdentityBrand?: never })
export type LlmProtocol = 'anthropic' | 'openai-compatible'
export type TransportRoute = 'direct' | 'same-origin-proxy'

export interface LlmConfig {
  provider: ProviderKind
  providerId?: ProviderIdentity
  protocol?: LlmProtocol
  route?: TransportRoute
  baseUrl: string
  model: string
  apiKey: string
}
```

`protocol` and `route` are optional for backward compatibility. Known provider identities receive defaults. Unknown identities must provide a supported protocol. Endpoint capability matching may refine routing and token-field behavior without changing provider identity.

## Fixtures / mock behaviour

No deterministic mock changes. Existing module mocks remain unchanged. Transport tests use fake fetch and assert exact URL, headers, request body, response parsing, and failure mapping.

## Budgets touched

- **Security:** API keys remain in memory only. They must not enter localStorage, URLs, request bodies, logs, or error messages except the intended authorization header. Redaction and response limits remain active.
- **Network:** Existing 30-second deadline, caller cancellation, and response-size cap remain unchanged.
- **Performance:** Capability resolution is a bounded in-memory lookup and does not change the request hot path materially. No benchmark change is expected.

## A11y notes

No UI changes. Existing UI behavior and accessibility contract remain unchanged.

## Test plan (split by owner)

- **Logic owner:** reject malformed provider identities and unsupported protocols; accept known native and compatible identities; route NVIDIA by endpoint capability; preserve OpenAI token-field behavior; preserve key redaction, timeout, cancellation, response caps, and existing error mapping.
- **UI owner:** no changes in this logic-only slice. Existing UI tests must continue to compile and pass.

## Open questions

- Additional native protocols require a separate capability contract and adapter before they are accepted.
- Provider-specific UI labels and model catalogs are intentionally deferred to a UI-owned follow-up.
