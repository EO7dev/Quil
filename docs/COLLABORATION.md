# Collaboration — logic vs UI/UX

Two owners, one contract. Roles, change classes and the per-feature workflow. Handles: both roles are currently **@EO7dev** (single-owner phase); split them here when the team grows.

## Roles

| | Logic owner (@EO7dev) | UI/UX owner (@EO7dev) |
|---|---|---|
| Owns | `core`, `modules`, `persistence`, `engine`, AI providers/prompts/guardrails, schemas, migrations, perf and security budgets, their tests | `ui`, `pages`, `app/**`, `design/`, tokens, copy, a11y, motion, responsive behaviour, token/contrast lint, `tests/ui`, `tests/app` |
| Decides | Command semantics, validation, error codes, data model, persistence format, engine API shape | Layout, visuals, interaction, microcopy, which error code gets which UX treatment |
| Delivers to the other | Stable engine API, typed errors with codes, fixtures and scripted test providers (in test files only) | Requirements as a feature contract, UX for every error code, a11y acceptance |
| Out of scope for both | Deferred items DEF-001…DEF-018 (`.zcode/design-system/DECISION-AND-RISK-REGISTER.md` §5) | same |

**Shared (both approve):** `engine/index.ts`, `core/commands.ts` (error codes), `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/COLLABORATION.md`, `docs/adr/`, `docs/templates/`, `eslint.config.js`, `package.json`, `tests/lint/`, `.github/`.

## Change classes

| Class | Example | Who merges |
|---|---|---|
| UI-only | copy, layout, token use | UI owner alone |
| Engine-internal | provider retry, persistence tuning, no API change | Logic owner alone |
| Contract change | new engine function, new command, new error code, changed return type | Both approve; contract PR first; regenerate `docs/contract/` and attach it |
| Data-affecting | schema or migration | Logic owner authors; UI owner reviews UX impact |

## Workflow per feature (vertical slice, contract first)

1. Fill [`docs/templates/FEATURE_CONTRACT.md`](./templates/FEATURE_CONTRACT.md). Land a **contract PR** (types, zod schemas, stub returning fixtures, the contract doc). Both approve. Record the demand side first: add the unmet need to `docs/contract/QUIL_UI_PROPS` (it shows up in `QUIL_UNRESOLVED` with an owner), then implement the capability and re-run `npm run contract:generate && npm run contract:check` so the need resolves.
2. In parallel: the logic owner implements behind the same signature (test-first); the UI owner builds against the stub and the in-test scripted fixture provider.
3. Integration PR swaps stub for implementation. **No UI diff is expected;** if there is one, the contract was wrong, so update it.
4. One end-to-end test in `tests/ui/` per feature (pattern: `tests/ui/phase12-golden-flow.test.tsx`). Cross-review: logic reviews how the UI calls `dispatch` and handles errors; UI reviews whether state and errors are renderable.

## Rules

- No reach-in across layers. If the UI needs something the engine doesn't expose, open a contract request — never import deeper (`modules/`, `persistence/`, deep `engine/*` paths are lint-banned for the UI).
- No engine imports from UI code. Engine never imports React or renders.
- Small vertical PRs. First review within 1 business day.
- Disagreements go to an ADR in `docs/adr/`. Product questions go to the product owner (currently @EO7dev).
- BYOK-only, honest failure (SCR-003 revised): the mock provider is erased from `src/`. Deterministic provider stand-ins are scripted fixture providers defined inside test files only. The app runs only when a full BYOK config (provider kind, key, model, endpoint) is stored for the session — unconfigured, every AI entry point shows Connect-a-model and the workspace route does not mount the Shell. Provider failures surface in the UI with Retry; there is no demo mode and no silent fallback.
