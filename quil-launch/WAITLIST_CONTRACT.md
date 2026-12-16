# Public waitlist — proposed frontend/backend contract

Status: PROPOSED, for EO7dev review. This is not an approved engine contract or an implemented server. It does not change the public engine barrel or generated contract files. The separate prelaunch entry uses same-origin HTTP only, not the workspace engine. The backend owner should confirm or revise this contract before enabling registration.

## GET /api/waitlist/config

200 JSON: `{ "enabled": false, "privacyUrl": "/privacy" }`

Both keys required; enabled is boolean, privacyUrl is a same-origin absolute path. Do not expose secrets, private contact data, or provider configuration. Set enabled true only after the endpoint, anti-abuse protection, privacy notice and email consent/confirmation flow have been verified. Missing/non-JSON/malformed responses leave the UI closed with Retry.

## POST /api/waitlist

Request JSON: `{ "email": "designer@example.test", "consent": true }`

Client trims the email and checks format, length <=254 and explicit opt-in. Server MUST independently validate all fields, enforce consent/version evidence, reject abusive or unauthorized cross-origin requests, prevent enumeration, use durable idempotency/deduplication and protect subscriber data. If a browser challenge is required, agree on a challenge token extension before enabling. Provider, storage and delivery are backend-owned.

202 JSON: `{ "status": "accepted" }` — generic acknowledgement for new or already-registered addresses, without exposing membership or guaranteeing delivery. For double opt-in, only confirmed addresses may receive launch marketing. Other statuses: 400/422 invalid, 429 rate-limited, 503 temporarily unavailable; any unexpected status or malformed success is treated as unavailable. No provider error text rendered. No automatic POST retry. No real subscriber test data in source or logs. Server handles suppression, unsubscribe, privacy/deletion and rate limiting. No backend credential belongs in Vite variables.

## Review checklist
- Logic owner approves endpoint/schema and privacy path or requests a revision.
- Test unconfigured, valid submission, missing consent, invalid email, concurrent/duplicate, network timeout, invalid response, 429 and provider failure.
- Before public launch: verify the actual server, anti-abuse controls, opt-in records, confirmation/unsubscribe, privacy/legal details and owner-only canary.
- Deploy only isolated quil-launch/dist, never repository root or existing app build. Review noindex removal, domain/canonical metadata and social artwork separately.
