# ADR 0001: introduce the `src/engine/` application layer

**Status:** Accepted — 2026-12-07 (ENG-EXTRACT-001)

## Context

Quil's bottom layers are clean and lint-enforced (`core` → `modules` / `persistence`), but `src/app/` mixed React components with application logic:

- Non-React logic lived in `src/app/`: `store.ts` (QuilStore), `command-id.ts`, `resolve.ts`, `element-ops.ts`, `llm-transport.ts`, `byok.ts`, `provider-config.ts`, `verified-models.ts`. None import React (F1, verified by search).
- UI files imported infrastructure directly: `IntakeFlow.tsx` and `SpecFlow.tsx` imported `modules/*` and `persistence`; `Projects.tsx` called the repository; `Shell.tsx` imported `PersistenceError` and constructed the store; `load-errors.ts` reached into storage; `Settings.tsx` imported BYOK/transport/verified models (F2).
- Use-case logic was written inside components: build-project-from-intake, intake turns (both scopes), provider-output→spec mapping, variant proposal/approval (F3).
- A second write path existed: `IntakeFlow` applied `applyCommand` on a locally built state, legitimate only pre-persistence, with no single named home (F4).
- ~50 test files imported the mixed modules; six `vi.mock` seams pinned behaviour (F5).

The goal was two engineers' worth of separation: one owns logic (`core`, `modules`, `persistence`, `engine`), one owns UI/UX (`ui`, `pages`, `app`), with a lint-enforced contract between them — behaviour-preserving.

## Decision

Create `src/engine/`, a framework-free application layer (no React, no router, no rendering; browser platform APIs allowed). All non-React application logic moves there (never copied — module singletons: command-id counter, projectRepository, BYOK session key). The UI consumes the engine **only** through the public barrel `src/engine/index.ts`. Use-case functions return typed discriminated unions; all user-facing strings stay in components; providers are injected at UI call sites so the six `vi.mock` seams keep working. Enforcement: `tests/lint/layers.test.ts` (dependency matrix, cycle check, ratcheted allowlist — now empty) + ESLint `no-restricted-imports` blocks proved by `tests/lint/eslint-boundaries.test.ts`.

## Consequences

**+** Clear ownership between logic and UI/UX; testable use cases without jsdom; a lintable seam; the two write paths collapsed into one named place (`buildProjectFromIntake`); UI is now lint-banned from `applyCommand`.

**−** One more layer to navigate; the barrel needs upkeep (exports are contract — changing it is a shared decision); API discipline required (no speculative exports).

## Alternatives rejected

- **Leave as is:** the mixing grows with every feature; test coupling blocks refactors.
- **npm workspaces / packages:** premature at this scope — violates the AGENTS scope boundary and adds tooling without adding a boundary the lint rules can't already enforce.
- **Full backend for AI/persistence:** not needed for the client-only MVP; Dexie + BYOK in-session memory is the current product decision (DEC-010).
