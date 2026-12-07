# SDD ledger — plan: UIUX-REDESIGN.md (user brief)

Execution mode: inline (executing-plans). Spec = UIUX-REDESIGN.md brief.

## Rulings
- UIUX-REDESIGN.md supersedes AGENTS.md / PRODUCT.md UI contract.
- `quil-workspace-functionality.json` is the reference spec.
- `design/archive/DESIGN.md` (light theme, archived under `design/archive/`) and `design/archive/tokens.css` are superseded by UIUX-REDESIGN.md (Ink/Paper palette).
- `src/ui/tokens.css` uses Ink (#121110 bg) / Paper (#EFEBE2 bg) palette with `--quil-*` tokens.
- `--quil-font-grotesk` = Bricolage Grotesque, `--quil-font-mono` = Martian Mono.
- Accent = #FF6A3D (used ONLY for approved decisions, selection, focus — never decoration).
- Tokens-only rule: no raw hex/font-size/shadow in components.
- `src/core/`, `src/persistence/`, `src/modules/intake/`, `src/modules/variants/`, `src/config/`, `src/types/`, `src/culori.d.ts` = domain layer (untouched).
- `src/app/{store,resolve,colour,command-id,element-ops,overlay-box,pan,resize,gestures}.ts` = pure domain helpers (untouched).
- All UI lives in `src/app/workspace/`, `src/ui/tokens.css`, `src/ui/base.css`, `src/ui/globals.css`, `src/ui/primitives/`.
- `src/pages/{Landing,Projects,Settings,IntakeWizard,Workspace}.tsx` — page components.

## Tasks
- Step 0 (clean slate): complete — UI cleared, tsc clean.
- Step 1 Foundation: complete — tokens.css, base.css, primitives (Button, Card, Chip, Input, Textarea, ToggleGroup, Select, Tabs, ScrollArea, Separator, Collapsible, Popover, Tooltip, FeatherPen), Shell with PanelGroup (AI rail + Canvas + Design rail), pages (Landing, Projects, Settings, Workspace), router. TypeScript clean.
- Step 2 Questions and Stack: complete — QuestionCard now wired to the intake orchestrator; IntakeFlow collects round-1 slots and derives the suggested page stack.
- Step 3 Blueprint: complete — BlueprintEditor wired to SpecFlow; specs persist via set_page_spec / approve_page_spec / instantiate_spec_skeleton.
- Step 4 Build and decide: complete — canvas renders the document through the resolver; variants surface in the AI rail via DecisionDock (max 3, provider-capped) and apply through apply_candidate.
- Step 5 Scope and inheritance: complete — apply_candidate carries the decision scope; instance/page/global precedence comes from the core resolver.
- Step 6 empty/error/stale + shortcuts: complete — invalid project id fails closed with a typed screen; provider errors and empty pages have explicit states; V/H//(insert)/Z/Shift+Z shortcuts dispatch through the store; BYOK key storage degrades to the mock provider when localStorage is unavailable.
- Step 7 perf pass + logic gaps closed (Dec 1–2): `supersede_decision` added so the `remove-rule` contradiction fix has a command to dispatch; frame status (`generating`/`needs-approval`/`spec-changed`) is now persistable and set by the generation flow; the snapshot checksum is real FNV-1a again (it used a float multiply, so every externally-written record was rejected as corrupt) and the serializer is canonical and JSON-safe, with `serializeProjectState`/`deserializeProjectState` exported for restore/import. The `record_candidate` reducer was missing entirely (an earlier patch aborted before writing) and is now present and tested. Gates: typecheck 0 errors, lint 0 errors, 403 tests / 42 files passing.
- Step 7 perf pass: measured on this machine (core arithmetic, unchanged since baseline: set_property on the 2,000-element fixture, 500 iterations, no-validation p50 1.199 ms / p95 3.700 ms; with-validation p50 34.0 ms / p95 62.5 ms). 3x above PERF.md's recorded 1.161 ms — src/core/ is byte-identical to baseline, so the delta is machine variance, not a regression. SpecReview / DiffCard / command palette remain out of scope (MVP_distill_plan defers the palette).

## Stabilization fixes (same session)
- index.tsx rendered `<Shell/>` directly, so only the workspace existed in the browser and every other route was unreachable — now mounts the Router (5 routing tests added).
- undo/redo dispatched a strict-schema-violating `baseRev`, so every undo/redo click failed INVALID_COMMAND — fixed, with a regression test.
- `Date.now()` command/element ids collided within one millisecond and silently dropped the second command — replaced with branded ids (`newCommandId`/`newId`).
- Token drift (`--accent-ink`, `--text-70`, `--text-100`, `--text-xs`, `--surface-hover`, `--space-24`, `--type-base`, `--shadow-2` unresolved) — all mapped to real tokens; missing tokens added.
- Variants: `VariantProvider` and intake `AIProvider` are separate interfaces; SpecFlow now wires each correctly (variants cap at 3 by schema).

## Dev server
- `npm run dev` (default port) — boots, every route serves (/, /new, /projects, /settings, /p/:projectId). Note: the ledger's earlier localhost:5174 reference is stale.
