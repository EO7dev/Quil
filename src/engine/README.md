# src/engine — the application layer

Framework-free application logic: the command bus, command ids, element ops, AI transport + BYOK config, provider resolution, the persistence door, and the user-flow use cases. No React, no router, no DOM rendering. Browser platform APIs (`fetch`, `AbortController`, `globalThis.localStorage`, Web Locks) are allowed.

## The rules

1. **The barrel is the public API.** UI code (`src/app`, `src/pages`, `src/router.tsx`) imports only `src/engine/index.ts` — deep `engine/*` paths are lint-banned. `engine/index.ts` exports exactly what the UI needs; changing it is a shared decision (see `docs/COLLABORATION.md`).
2. **Framework-free.** `engine/**` must not import `react*`, `react-router*`, `app/`, `pages/`, or `ui/`. Enforced by ESLint and `tests/lint/layers.test.ts`.
3. **Siblings import directly, never via `./index`.** No import cycles (checked in the layers test).
4. **Typed errors, no thrown strings.** Use-case functions return discriminated unions (`{ ok: true, … } | { ok: false, error: { code, …, message } }`). Exhaustive switches with a `never` check on the UI side.
5. **User-facing strings stay in the UI.** The engine returns codes and raw causes; the component decides the copy.
6. **Providers are injected.** Use cases take the provider as an argument; the components call `resolveIntakeProvider` / `resolveVariantProvider` at their call sites (this keeps the `vi.mock` seams valid).
7. **Move, never copy.** Module singletons (`command-id` counter, `projectRepository`, BYOK session key) must exist exactly once.

## How to add a use case

1. **Signature first:** write the function signature returning a typed union. If the UI needs a new engine function, that is a contract change — fill `docs/templates/FEATURE_CONTRACT.md` and get both owners' approval.
2. **Test:** write the test against the signature (Node/jsdom, fake provider — no React). Adversarial and negative cases first.
3. **Implement:** extract the deterministic core from the component; the component keeps state, timers, navigation and all copy.
4. **Export:** add exactly the needed symbols to `engine/index.ts` and the API table in `docs/ARCHITECTURE.md`.
5. **Check the gates:** `npx tsc --noEmit`, `npm run lint` (no new warnings), `npm run lint:tokens`, `npm run lint:contrast`, full `npx vitest run`, and `npm run bench` if the hot path is touched.

## How to test

Use cases run in Node. For store-backed use cases use the real `QuilStore` (`createWorkspaceStore` / `createIntakeStore`); for provider use cases inject a fake object with vi.fn methods — see `tests/engine/intake-turn.test.ts` and `tests/engine/variants.test.ts`. Persistence-touching tests use the `fake-indexeddb` setup (`tests/setup-persistence.ts`). Characterization rule: pin the component's current behaviour before extracting, and keep the multiset of passing tests a superset of the Phase 0 baseline.

## Barrel policy

Export exactly what the UI imports today, plus contract-approved use cases — nothing speculative. The API table lives in `docs/ARCHITECTURE.md`; update it in the same commit as the barrel.
