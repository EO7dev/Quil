# Remaining Blockers — Quil pre-UI

Only issues that genuinely prevent, or materially threaten, the UI implementation are listed here. Everything else that was found and confirmed is fixed and covered by regression tests (see PRE_UI_AUDIT.md).

---

## B1. BYOK API key stored in plaintext localStorage — needs a product decision before the Settings UI

- **Why it matters:** AGENTS.md's security standard says BYOK keys "never appear in … plaintext storage". `src/app/byok.ts` stores `{ apiKey, baseUrl }` under localStorage key `quil.provider`. The upcoming Settings screen (design_plan §5) must present provider configuration; building it on the current storage without a decision would bake the conflict into the UI and force a migration later.
- **Affected files:** `src/app/byok.ts`, `src/pages/Settings.tsx`, `src/app/provider-config.ts`, `src/modules/intake/adapters/byok-adapter.ts`, `src/modules/variants/byok-adapter.ts`.
- **Decision or work needed:** choose one — (a) session-only storage (key lost on reload; document it), (b) keep plaintext with an explicit, documented acceptance and a UI warning, or (c) an OS/browser-backed secret mechanism. Keys must still never reach logs, error reports, AI context, URLs, or project documents (that part is already honoured).
- **Scope:** blocks only the Settings screen's storage design. Does not block Landing, Projects, Intake, Blueprint, Design mode, or canvas work (all of which fall back to the mock provider).

## B2. Design tokens migration (dark → Paper/Ink light-first) — approved decision exists; execution is UI-phase work with one open sub-decision

- **Why it matters:** `design_plan (2).md` §3 is canonical and specifies a light-first Paper/Ink system; `src/ui/tokens.css` still defines the dark void-black theme and `src/ui/base.css` carries the mechanical pressed-state (`translateY(3px)`) the new constitution forbids. Every UI component reads these tokens, so the migration touches every screen: it must be a deliberate, gated step, not an incidental edit.
- **Affected files:** `src/ui/tokens.css`, `src/ui/base.css`, all `src/ui/primitives/*`, workspace modules' inline styles.
- **Decision or work needed:** execute §2 of DESIGN_IMPLEMENTATION_CONTRACT.md as the first UI milestone (phase 2 of design_plan §9), behind a tokens-only commit; confirm dark-mode shipping order (sub-decision #1 in the contract).
- **Scope:** blocks all visual UI work; does not block domain work, tests, or routing.

## B3. Non-leader tabs hold stale state after another tab writes

- **Why it matters:** the single-writer policy is now enforced (dispatch fails closed with `READ_ONLY`), but a read-only tab that received the `flush` BroadcastChannel message only gets save-status `unsaved` — its rendered project stays stale indefinitely. A user returning to a background tab sees outdated content with no prompt.
- **Affected files:** `src/persistence/indexeddb-repository.ts` (`setupBroadcastChannel`), future workspace controller.
- **Decision or work needed:** implement a "project changed in another tab — Reload" prompt (or auto-reload if product prefers) in the workspace shell; the broadcast payload already carries project id + timestamp.
- **Scope:** blocks only the multi-tab UX of the Design mode; single-tab use is unaffected.

## B4. No project deletion UI although the repository supports it

- **Why it matters:** design_plan §5 requires a Projects list with "confirmed delete if repository supports it" — `projectRepository.delete()` exists and is tested, but no UI calls it. Shipping Projects without delete leaves users unable to clean up accidentally-created or test projects from the UI.
- **Affected files:** `src/pages/Projects.tsx`, `src/persistence/indexeddb-repository.ts` (capability already present).
- **Decision or work needed:** confirmed-delete interaction in the Projects list (explicit confirmation step; destroy all snapshots/ops via the repository transaction).
- **Scope:** blocks only the Projects screen completeness.

## B5. Progressive page generation does not exist — claims must stay off the UI

- **Why it matters:** design_plan §7 states the archive has targeted variant generation and spec-skeleton commands only; full progressive page generation is unimplemented. The right dock (Build) and Blueprint/Review screens must not expose a "generate page" flow that fabricates stages.
- **Affected files:** `src/app/workspace/GeneratePanel.tsx`, future Build dock, `src/core/generation.ts` (targetDefs/validateCandidate), `src/modules/variants/*`.
- **Decision or work needed:** product decision #5 in DESIGN_IMPLEMENTATION_CONTRACT.md — ship "Generate alternatives" only and label page generation unavailable, or first implement the missing stage contracts as explicit domain work with tests.
- **Scope:** blocks only AI-generation surfaces; editing, spec, and governance surfaces are unaffected.

---

### Not blockers (checked, safe to proceed)

- Project loading lifecycle, persistence retries, leadership gating, init safety: fixed and regression-tested in this branch.
- Malformed plan JSON: repaired; all `.zcode/plans/*.json` parse.
- Committed secrets: none exist in the repository; `.gitignore` covers `.env*`; `.env.example` holds placeholders only.
- Bench "with validation" budget failure and the 745 kB bundle chunk: pre-existing performance work items; they do not gate UI implementation, but the UI phase must not add hot-path work without re-running `npm run bench`.
