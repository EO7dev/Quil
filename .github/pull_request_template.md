<!--
PR checklist (ENG-EXTRACT-001 collaboration contract).
-->

## What

<!-- One paragraph: user outcome, layers touched. -->

## Layers touched

- [ ] `src/core` (pure domain)
- [ ] `src/modules` (AI orchestration)
- [ ] `src/persistence`
- [ ] `src/engine` (application layer — barrel change is a shared decision)
- [ ] `src/app` / `src/pages` / `src/ui` (UI layer)
- [ ] `design/` tokens

## Contract

- [ ] Contract changed? Link the filled `docs/templates/FEATURE_CONTRACT.md` (contract PR first for engine API / commands / error codes).
- [ ] `npm run contract:generate && npm run contract:check` run; regenerated `docs/contract/` artifacts included (CI enforces this).
- [ ] `src/engine/index.ts` exports updated + API table in `docs/ARCHITECTURE.md`.

## Errors and UI

- [ ] New/changed error codes are handled in the UI (typed union + exhaustive switch, no swallowed `done`).

## Tests

- [ ] Adversarial/negative cases first (malformed, stale, duplicate, partial failure).
- [ ] Full suite green; test multiset is a superset of baseline (`tests/lint/layers.test.ts` allowlist unchanged or shrunk).

## Budgets

- [ ] Perf budget affected? Ran `npm run bench` (budgets in `docs/PERF.md`).
- [ ] Security: BYOK keys never in logs/errors/URLs; untrusted text renders as text only.

## A11y

- [ ] Keyboard operable, visible focus, no colour-only state, `aria-live` for async status, reduced motion respected.

## Screenshots

<!-- UI changes: 360px and 1280px. -->

## Docs

- [ ] `docs/ARCHITECTURE.md` / contract docs updated when a contract changed.
- [ ] No `modules/` / `persistence/` imports in UI (lint-enforced — keep it that way).
