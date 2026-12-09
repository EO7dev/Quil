# Quil

Guided design workspace: every approved design decision is stored as a scoped
constraint and applied deterministically.

## Repository layout

| Directory | What it is |
| --- | --- |
| `src/core` | Pure domain: commands, apply, state, decisions, specs, intake schema, validation. No React, DOM, network or AI-provider imports. |
| `src/modules` | AI orchestration (`intake/`, `variants/`): providers, adapters, schemas. Import core only. |
| `src/persistence` | Dexie repository, migration, serialize, save-status. Write-behind, off the interaction path. |
| `src/engine` | Framework-free application layer (public barrel `src/engine/index.ts`): the command bus (`QuilStore`), command ids, element ops, AI transport + BYOK config, the persistence door, and the user-flow use cases. See `docs/ARCHITECTURE.md`. |
| `src/ui` | Token-styled primitives (Button, Card, …). |
| `src/app` | UI composition: workspace, intake flow, settings, gestures. |
| `src/pages` | Route components (Landing, Projects, Workspace, Settings). |
| `tests/` | Unit, integration and lint-boundary tests (`tests/lint/layers.test.ts` enforces the dependency matrix). |

The UI imports the engine barrel only — never `modules/`, `persistence/` or deep engine paths (lint-enforced). Ownership model: `docs/COLLABORATION.md`.

## Run locally

1. Install dependencies:

   npm i

2. Copy the example env file and enable the labelled demo identity:

   cp .env.example .env.local

   Authentication is mandatory before workspace access. `VITE_TEST_FAKE_AUTH=true`
   signs you in against a deterministic, explicitly-labelled fake provider (no
   network). For real authentication set `VITE_SUPABASE_URL` and
   `VITE_SUPABASE_ANON_KEY` (anon key only — never a service-role key).

3. Start the dev server:

   npm run dev

   Open http://localhost:5173

4. Checks:

   npm run typecheck   # tsc --noEmit
   npm run lint        # eslint
   npm test            # vitest run --no-file-parallelism
