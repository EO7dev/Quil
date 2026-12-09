# Feature contract: NVIDIA browser proxy

- **Feature:** NVIDIA OpenAI-compatible browser proxy
- **User outcome:** Quil users can use NVIDIA’s OpenAI-compatible API from the browser without NVIDIA’s CORS policy blocking the request.
- **Status:** approved
- **Owners:** logic/backend owner authors; UI owner reviews the transport behavior and user-visible error treatment.

## Commands added / changed

None. This feature preserves the existing provider configuration and command bus contracts.

## State slices the UI reads

None. The proxy is request-scoped and does not create application state, persistence records, or a second store.

## Error codes and proposed UX per code

No new error codes are introduced. The existing transport mapping remains authoritative:

| Code | When | UI treatment |
|---|---|---|
| `AUTH` | NVIDIA rejects the bearer key | Show the existing provider-auth error and ask the user to verify the key. |
| `NOT_FOUND` | NVIDIA does not recognize the model or endpoint | Show the existing model/endpoint remedy. |
| `RATE_LIMITED` | NVIDIA returns HTTP 429 | Show the existing retryable provider error. |
| `PROVIDER` | NVIDIA returns a 5xx response | Show the existing retryable provider error. |
| `NETWORK` | The proxy or upstream cannot be reached | Show the existing provider connectivity remedy. |
| `TIMEOUT` | The bounded upstream request expires | Show the existing retryable timeout remedy. |
| `INVALID_RESPONSE` | The upstream response is not usable JSON/content | Show the existing provider-response remedy. |

The proxy itself returns JSON error envelopes and never returns credentials, prompts, or upstream diagnostic bodies in its own failure messages.

## Engine API added

None. `complete(config, request)` keeps its existing signature. When `config.baseUrl` has the exact hostname `integrate.api.nvidia.com`, the implementation routes the request to the same-origin `/api/llm` function. All other provider hosts retain direct transport behavior.

## Backend endpoint contract

`POST /api/llm` is a same-origin, NVIDIA-only serverless function.

Request headers:

- `Authorization: Bearer <session-only provider key>`
- `Content-Type: application/json`

Request body:

```json
{
  "model": "nvidia/<provider-model>",
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ],
  "max_tokens": 8192
}
```

The function forwards only to the fixed upstream URL `https://integrate.api.nvidia.com/v1/chat/completions`. It must not accept a caller-supplied upstream URL or become a general-purpose proxy.

Bounds are mandatory: POST only, bearer authorization required, at most two messages, 200-character model limit, 20,000-character message limit, 200 KB request/response limit, 8,192 token limit, and a 30-second upstream timeout.

The function must not log or persist authorization headers, API keys, prompts, model responses, or request bodies. The key remains session-only in Quil’s browser storage model and is forwarded only for the active request.

## Fixtures / mock behaviour

The deterministic intake and variant mocks remain unchanged. Tests use a fake `fetch` to verify that the proxy forwards to the fixed NVIDIA URL and that malformed, unauthenticated, and non-POST requests do not reach the upstream.

## Budgets touched

- **Security:** Adds a constrained server-side request boundary. The allowlisted upstream prevents SSRF. Request and response caps prevent unbounded payloads. The proxy must remain stateless and must not log secrets or user content.
- **Network:** The browser-to-NVIDIA cross-origin request becomes browser-to-same-origin Quil, followed by one server-to-NVIDIA request.
- **Performance:** A 30-second hard upstream deadline is retained. No interaction-path state or persistence work is added.
- **Deployment:** The production target must support Vercel Node serverless functions. Local development must use a Vercel-compatible runtime when exercising `/api/llm`; plain Vite serves only the frontend.

## A11y notes

No new UI surface is introduced. Existing loading, retry, and provider-error announcements remain responsible for communicating request state.

## Test plan

### Logic/backend owner

- Verify NVIDIA host detection routes only NVIDIA to `/api/llm`.
- Verify the proxy forwards only to the fixed NVIDIA endpoint.
- Reject missing or malformed bearer authorization.
- Reject non-POST requests.
- Reject malformed, oversized, overlong, or over-token-limit bodies.
- Bound upstream time and response size.
- Preserve upstream status handling without exposing upstream credentials or diagnostic bodies.

### UI owner

- Confirm existing provider error states render the unchanged typed transport errors.
- Confirm the Settings endpoint guidance identifies the NVIDIA OpenAI-compatible base URL.
- Confirm a same-origin deployment can run the existing generation and intake flows without a browser CORS failure.

## Open questions

- The deployment owner must confirm that the Vercel project is configured to deploy `api/llm.js` and that the project’s production domain is the same origin used by the frontend.
- A future multi-provider proxy would require a separate contract. This feature must not be generalized into a caller-controlled upstream proxy.
