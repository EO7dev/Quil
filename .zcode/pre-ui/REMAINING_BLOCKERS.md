# Remaining Blockers — Quil pre-UI

Only issues that genuinely prevent, or materially threaten, the UI implementation are listed here. Everything else that was found and confirmed is fixed and covered by regression tests (see PRE_UI_AUDIT.md).

> **STATUS NOTE (2026-12-04, IMP-001 authority reconciliation):** every blocker below has had its product decision made and recorded in `.zcode/design-system/DECISION-AND-RISK-REGISTER.md`. The blockers are decision-resolved; their *implementation* remains UI-phase work (`NOT_STARTED`) and is tracked by the corresponding IMP-* tasks in `.zcode/design-system/json/implementation-backlog.json`. The former "dark → Paper/Ink light-first" framing in B2 is superseded: the migration target is now the **Deep Obsidian** dark token sheet (final direction, DEC-001 revised).

---

## B1. BYOK API key stored in plaintext localStorage — needs a product decision before the Settings UI — **RESOLVED: DEC-010 (2026-12-04)**

- **Why it matters:** AGENTS.md's security standard says BYOK keys "never appear in … plaintext storage". `src/app/byok.ts` stores `{ apiKey, baseUrl }` under localStorage key `quil.provider`. The upcoming Settings screen (design_plan §5) must present provider configuration; building it on the current storage without a decision would bake the conflict into the UI and force a migration later.
- **Affected files:** `src/app/byok.ts`, `src/pages/Settings.tsx`, `src/app/provider-config.ts`, `src/modules/intake/adapters/byok-adapter.ts`, `src/modules/variants/byok-adapter.ts`.
- **Decision or work needed:** ~~choose one~~ **Decided — option (a): session-only storage.** Provider API keys stay in memory only, never plaintext in localStorage, cleared at session end, re-entry required in a new session (DEC-010). Keys must still never reach logs, error reports, AI context, URLs, or project documents (that part is already honoured). Migration of the existing `quil.provider` key is part of the implementation task (IMP-022).
- **Scope:** blocked only the Settings screen's storage design; the decision blocker is lifted. Does not block Landing, Projects, Intake, Blueprint, Design mode, or canvas work (all of which fall back to the mock provider).

## B2. Design tokens migration (dark → light-first) — **RESOLVED & RETARGETED: DEC-001 revised / DEC-013 / DEC-018 (2026-12-04)**

- **Why it matters:** ~~`design_plan (2).md` §3 is canonical and specifies a light-first Paper/Ink system~~ *Superseded:* the canonical direction is now **Deep Obsidian** (dark-only launch; `data-theme="quil-dark"`; no light mode or switcher until one exists). `src/ui/tokens.css` still defines the old dark void-black theme and `src/ui/base.css` carries the mechanical pressed-state (`translateY(3px)`) the constitution forbids. Every UI component reads these tokens, so the migration touches every screen: it must be a deliberate, gated step, not an incidental edit.
- **Affected files:** `src/ui/tokens.css`, `src/ui/base.css`, all `src/ui/primitives/*`, workspace modules' inline styles.
- **Decision or work needed:** ~~confirm dark-mode shipping order~~ *Decided:* launch is dark-first Deep Obsidian (DEC-013, DEC-018 — sub-decision #1 closed). Execute the migration as the first UI milestone against the validated Deep Obsidian token table (`.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md` §5.1) — task IMP-002, behind a tokens-only commit.
- **Scope:** blocks all visual UI work until IMP-002 lands; does not block domain work, tests, or routing.

## B3. Non-leader tabs hold stale state after another tab writes — **RESOLVED: DEC-008 (2026-12-04)**

- **Why it matters:** the single-writer policy is now enforced (dispatch fails closed with `READ_ONLY`), but a read-only tab that received the `flush` BroadcastChannel message only gets save-status `unsaved` — its rendered project stays stale indefinitely. A user returning to a background tab sees outdated content with no prompt.
- **Affected files:** `src/persistence/indexeddb-repository.ts` (`setupBroadcastChannel`), future workspace controller.
- **Decision or work needed:** ~~auto-reload if product prefers~~ **Decided — stale-state banner + manual refresh** (DEC-008): detect the stale revision, display a clear warning, let the user refresh deliberately. Never silently overwrite unsaved changes and never auto-reload in a way that could destroy unsaved work; no silent merging of conflicting changes.
- **Scope:** blocks only the multi-tab UX of the Design mode; single-tab use is unaffected.

## B4. No project deletion UI although the repository supports it — **RESOLVED: DEC-009 (2026-12-04)**

- **Why it matters:** design_plan §5 requires a Projects list with "confirmed delete if repository supports it" — `projectRepository.delete()` exists and is tested, but no UI calls it. Shipping Projects without delete leaves users unable to clean up accidentally-created or test projects from the UI.
- **Affected files:** `src/pages/Projects.tsx`, `src/persistence/indexeddb-repository.ts` (capability already present).
- **Decision or work needed:** **Decided — project-row menu + explicit confirmation dialog** (DEC-009): delete lives in the project-row menu; the dialog names the project and states whether deletion is permanent; no duplicate delete action in project settings.
- **Scope:** blocks only the Projects screen completeness.

## B5. Progressive page generation does not exist — claims must stay off the UI — **RESOLVED: DEC-012 (2026-12-04)**

- **Why it matters:** design_plan §7 states the archive has targeted variant generation and spec-skeleton commands only; full progressive page generation is unimplemented. The right dock (Build) and Blueprint/Review screens must not expose a "generate page" flow that fabricates stages.
- **Affected files:** `src/app/workspace/GeneratePanel.tsx`, future Build dock, `src/core/generation.ts` (targetDefs/validateCandidate), `src/modules/variants/*`.
- **Decision or work needed:** ~~product decision #5 pending~~ **Decided — targeted generation only** (DEC-012): generation alternatives for selected elements/sections and targeted refinements, always with user review/approval before applying. The persistent multi-stage generation engine is deferred (DEF-004/005/007); page generation stays labelled unavailable (DEC-005 hidden-controls policy with EmptyState explanation).
- **Scope:** blocks only AI-generation surfaces; editing, spec, and governance surfaces are unaffected.

---

### Not blockers (checked, safe to proceed)

- Project loading lifecycle, persistence retries, leadership gating, init safety: fixed and regression-tested in this branch.
- Malformed plan JSON: repaired; all `.zcode/plans/*.json` parse.
- Committed secrets: none exist in the repository; `.gitignore` covers `.env*`; `.env.example` holds placeholders only.
- Bench "with validation" budget failure and the 745 kB bundle chunk: pre-existing performance work items; they do not gate UI implementation, but the UI phase must not add hot-path work without re-running `npm run bench`.
