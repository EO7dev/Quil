# Quil Workspace — Implementation Sequence for the Frontend Agent

**Date:** 2026-12-03 · **Reconciled 2026-12-04 (IMP-001):** the Phase 0 decisions are resolved by user approval (statuses recorded in the table below); the visual direction is Deep Obsidian, dark-only launch. · **Authority:** `.zcode/plans/design-plan-report.md` §7 (implementation phases and ownership), `.zcode/plans/design-constitution-report.md` §10 (implementation priority); conforming detail in `.zcode/workspace/WORKSPACE_SPEC.json` / `.md` and `WORKSPACE_STATE_CONTRACT.md`.
**Purpose:** the ordered plan for implementing the authoritative workspace UI. It separates what already exists (reuse as-is), what exists but must adapt, what is genuinely new UI, what application capabilities are missing (domain/core work, not UI), and the dependency order between them.

**Hard rule (design-plan-report §4 / constitution principle 5):** implement only against real commands and real state. A planned capability is either built end-to-end (model + command + apply + tests + UI) or labelled "planned"/"unavailable" in the UI — never simulated. No visible action may be a no-op.

---

## Phase 0 — Baseline and safety (authoritative Phase 0)

Preserve the working tree; record baseline typecheck, lint, tests, benchmark and screenshot availability. Record all pre-existing failures. (The behaviour-state JSON companion repair recorded in the pipeline is done; JSON-only orchestration is unblocked.)

### Phase 0 decisions — RESOLVED by user approval (IMP-001 mandate, 2026-12-04)

| # | Decision | Resolution (binding) |
| --- | --- | --- |
| 0.1 | ~~**Light-first launch confirmation**~~ — **SUPERSEDED/EXECUTED.** The former question presumed the (now superseded) Paper/Ink light-first direction. **Launch is dark-first Deep Obsidian** (DEC-013, DEC-018 approved; DEC-001 revised): the shipped dark `tokens.css` is the baseline to be replaced by the approved Deep Obsidian sheet in Stage 1 (IMP-002); its `prefers-color-scheme: light` block is removed; no light-mode switcher ships. | Theme direction settled; no confirmation pending. |
| 0.2 | **Decision-model extension scope** — **DECIDED (DEC-006 approved).** Ship Review and Rules against the **existing decision lifecycle** (`proposed/approved/rejected/stale` + `approved/superseded/orphaned`). **No v4→v5 schema migration before implementation**; rationale field, defer status, first-class modified, candidate-to-decision functionality are deferred (missing-capability 5.1 stays registered as deferred). Do not simulate unsupported domain behaviour in the UI. | Review shows no defer actions in v1. |
| 0.3 | **Inert controls policy** — **DECIDED (DEC-005 approved).** Unavailable controls are **hidden**, with an EmptyState explanation where context is needed. No fake, decorative, or misleading controls (ToolStrip frame/text/hand, Preview, ScreenTabs "+" if left unimplemented); the workspace must not read as a wall of disabled future features. | Capability honesty presentation settled. |
| 0.4 | **Activity strip contents** — **DECIDED (DEC-007 approved).** The 48px strip is a **contextual** strip: AI generation/processing status, relevant save/approval feedback, context-specific warnings and errors. It must NOT become a permanent event log or general-purpose notification feed, and must not shrink the canvas. | Implementation guidance settled. |
| 0.5 | **Stale-tab refresh** — **DECIDED (DEC-008 approved).** Stale-state banner + manual refresh: detect stale project revision, show a clear warning, let the user refresh deliberately. Never silently overwrite unsaved changes; never auto-reload in a way that could destroy unsaved work; no silent merging of conflicting changes. | Read-only contract obligation settled. |
| 0.6 | **Project deletion UX** — **DECIDED (DEC-009 approved).** Deletion lives in the **project-row menu** with an explicit confirmation dialog that names the project and states whether deletion is permanent. No duplicate delete action in project settings. | Projects screen requirement settled. |

## Phase 1 — Correctness and domain integration (authoritative Phase 1)

1. Load the requested project ID and construct the store from the loaded project state; show explicit not-found/recovery states; never silently create demo data on failed load. (Existing Shell/RecoveryScreen behaviour is the seed.)
2. Verify read-only leadership before state mutation (READ_ONLY fails closed).
3. Inject provider selection; label offline/demo paths honestly.
4. Test two-project isolation, retry, save failure, stale revision, tab ownership and route disposal.

**Reusable as-is:** `QuilStore` (`store.ts`), 25 typed commands (`core/commands.ts`), apply bus (`core/apply.ts`), undo/redo, bounds, idempotency; persistence (Dexie repository, op-log + checksummed snapshot, bounded retries, leader election, save status); decision engine (registry, resolver with deterministic precedence, dependency index, contradiction fixes); spec engine (PageSpec v4, `edit_page_spec`/`approve_page_spec`/`instantiate_spec_skeleton`, `validatePageSpec`, `assessSpecQuality`, FrameStatus machine); generation engine (targeted hero/button variants with constraint validation, `variantOutputSchema` 1–3, stale-base discipline); intake flow (`IntakeFlow`/`SpecFlow`); existing tests are the regression safety net.

## Phase 2 — Tokens, primitives, shell and controller (authoritative Phase 2)

1. Implement Deep Obsidian tokens, type and spacing scales (DEC-001/002/003/004 approved; token table per `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md` §5.1 — the shipped dark tokens.css is the baseline replaced in Stage 1, IMP-002; resolve the four undefined tokens: `--space-0-5`, `--accent-ink`, `--type-base`, `--space-8`; replace the mechanical pressed-state in `base.css`; retire Button quiet/ghost variants).
2. Map installed Radix primitives to the visual system; do not add dependencies without approval.
3. Build the responsive shell and **single workspace controller** (`activePageId, selectedId, mode, dock visibility, zoom, tool, candidate preview, request state`): header (project menu, mode switch, save state, undo/redo, Preview), 48px activity strip, left nav (Pages/Layers/Rules), central mode region (Blueprint | Design | Review), right contextual dock (Build | Inspect). Layout numbers per WORKSPACE_SPEC §2 (52/48/272/788/332; separators; 40px breathing; `minmax(0,1fr)`; `min-height:0`; `100dvh`; collapse inspector at 1280; one dock overlay below 1100; sheets below 768; focus mode hides docks + strip, Escape restores; preferences persisted separately from project state).
4. Reuse the current editor renderer, gestures, zoom, selection and undo/redo — never fork a second editor.
5. Fix overlay focus, keyboard, tooltip, reduced-motion and touch behavior.
6. Narrow the 12 full-ProjectState subscriptions (behaviour-state §22) — constitution invariant, not optional.

## Phase 3 — Landing, Projects, Discovery and Blueprint (authoritative Phase 3)

Connect real routes/data/provider lifecycle; implement all loading, empty, error, retry, draft, approved and stale states.

- **Landing `/`** and **Projects `/projects`** per screen table (delete only if supported).
- **Discovery `/new`** — IntakeFlow journey with confirmed vs inferred facts; save the correct project before navigating.
- **Blueprint mode** — re-host `SpecPanel` as the central 720px document; left page list with add/rename/delete/start page (real commands); right summary of requirements and unresolved assumptions; Draft/Approved from actual spec status; approve page spec separately from design approval; approved-spec changes show revision and possible stale candidates; instantiate skeleton only through the existing command with real coverage; empty CTA, retry, invalid-field errors adjacent to inputs.

## Phase 4 — Build, Inspect, Review and Rules (authoritative Phase 4)

Implement targeted proposals, supported inspector properties, preview-only candidate selection, deterministic impact, explicit scope approval, inheritance and conflicts. **Do not invent commands.**

- **Build tab** — GeneratePanel engine re-hosted: target breadcrumb, stage list from actual capabilities, active constraints collapsed with count + expandable source, composer 3–6 lines, variant count 1–3, per-target draft, running/cancel/error/empty states, request ID + revision internally; "Generate alternatives" label; page generation marked unavailable.
- **Inspect tab** — Inspector re-hosted: Content/Layout/Appearance/Rules groups, inherited source under value, "Change shared rule" vs "Override here", honest mixed/unavailable values, no-selection state with page properties/coverage + next step.
- **Review mode** — candidate comparison with baseline (side-by-side when readable, else horizontal strip), shared zoom/viewport, rationale + constraint validation result, preview-only selection, scope sheet (element / page / project), deterministic impact diff from the resolver, stale disables approval (rebase/regenerate), reject/dismiss never mutates canonical state, commit feedback with undo only when supported.
- **Rules** — searchable property/value/scope/source/impact table with precedence and override detail; edit only through supported commands; if removal/revocation is absent, design a tested domain command or omit; empty state explains shared-choice reuse.

## Phase 5 — Visual, accessibility and performance hardening (authoritative Phase 5)

Capture and review 1440×900, 1280×800, 1920×1080, 390×844. Run keyboard-only, reduced-motion, contrast, integration, typecheck, lint, full tests, and benchmark checks. Profile large fixture, pointer interactions, and resolver. Visual review scored 0–2 on the ten dimensions; target ≥18/20 with no zero (review heuristic, not proof).

## Missing application capabilities (domain/core work — each needs model + command + apply + tests + UI)

Registered as future work in priority order; none may be presented as existing:

| # | Capability | What's missing | Where it lands |
| --- | --- | --- | --- |
| 5.1 | Decision-model extension | rationale field; defer status; first-class modified; candidate→decision link; authorship (user-authored vs AI-derived) | new decision statuses + `defer_decision`; fields on DesignDecision/CandidateRecord; schema migration v4→v5. **Deferred per DEC-006 (approved): ship Review/Rules against the existing lifecycle; no migration before implementation.** |
| 5.2 | Page management | duplicate page, reorder pages | `duplicate_page`, `reorder_pages` commands → Blueprint page list |
| 5.3 | Layer management | rename layer, visibility, lock | element `name`/`hidden`/`locked` fields + commands → Layers |
| 5.4 | Generation stage engine | global stage machine, queue, pause/resume, cancellation of queued work, persisted run records | stage state model + orchestrator; feeds activity strip/Build from real engine state (replaces the honest derivation, not vice versa) |
| 5.5 | Progressive generation stages | structure/skeleton, layout, component appearance, refinement — each must map to runtime schema + command + validator + renderer before enabling | Build stage list grows only as each lands |
| 5.6 | More generatable targets | only hero/button today (`targetDefs`) | extend targetDefs with constraints → Build |
| 5.7 | Full-page generation | does not exist; skeleton fill is deterministic | new engine + validation; never claim before it ships |
| 5.8 | Device presets / responsive preview | viewport previews only; renderer cannot yet support responsive correctness claims | canvas top bar presets as viewport previews; no responsive-correctness claims |
| 5.9 | Generation history UI | trail/turnRecords exist; no run model, no UI | run-record model + surface (tertiary) |
| 5.10 | Version history | no snapshot model/restore | snapshot model + compare/restore (tertiary) |
| 5.11 | Project rename/settings depth | no `rename_project`; connection test only if implemented | settings model (tertiary) |
| 5.12 | Export | nothing | exporter + format decisions (tertiary; no export action until then) |
| 5.13 | Integrations | nothing (BYOK only) | out of scope until product demand (tertiary) |
| 5.14 | Notifications model | toasts absent (token exists, no component) | lightweight notification model (tertiary; never replaces activity-strip status) |

## Agent ownership (authoritative)

Per design-plan-report §7: architecture-guardian (read-only core/store/persistence/routes/provider audit), design-director (read-only screenshot review), shell-engineer (tokens, primitives, shell, controller contract, responsive layout), discovery-engineer (Landing, Projects, discovery, Settings, route links), blueprint-engineer (Blueprint UI and spec command adapters), canvas-engineer (renderer, selection, gestures, layers, inspector, toolbar), ai-engineer (provider injection, prompts, generation and proposal lifecycle), governance-engineer (Rules, scope preview, review/approval, deterministic impact), performance-engineer (profiling), qa-engineer (integration/e2e/screenshot/a11y/regression). Limit active implementation agents to 2–3; explicit file ownership, dependencies, forbidden paths, acceptance tests and screenshot requirements; reviewers read-only.

## Dependency graph (abbreviated)

```
Phase 0 (baseline + decisions 0.1–0.6) ──► Phase 1 (correctness/domain) ──► Phase 2 (tokens/shell/controller)
        ──► Phase 3 (Landing/Projects/Discovery/Blueprint) ──► Phase 4 (Build/Inspect/Review/Rules)
        ──► Phase 5 (hardening)

Missing capabilities: 5.1 is deferred by decision (DEC-006 approved); 5.4 gates any richer stage display; 5.5/5.6/5.7 gate the Build
stage list and any page-generation claim; everything else is independent of the phase order above.
```

- Phase 2 token work follows the executed 0.1 resolution (dark-first Deep Obsidian, DEC-013 + DEC-018 approved); no theme confirmation remains pending.
- Phase 3 Blueprint depends on the spec engine (exists) + Phase 2 shell/controller.
- Phase 4 Review depends on Phase 4 Build (candidates must exist to review) and on the resolver (exists).
- The activity strip ships in Phase 2 with honest derivation; a future stage engine (5.4) replaces the derivation with engine state, not the other way round.

## Verification after each phase

1. Golden flow (design-plan-report §8): create project A, edit/approve blueprint, instantiate supported skeleton, generate a supported candidate, preview without revision change, approve scope, create page B and verify inheritance/exception, undo/redo, reload A, open B as a separate project, reject stale candidate, test provider failure/cancel and read-only tab.
2. `npm run typecheck`, `npm run lint`, `npm test`, `npm run bench` — record results; no fabricated numbers; no regressions in existing passing tests.
3. No new store, no second persistence, no direct state writes; every visible control maps to a real command.
4. Composition audit: Blueprint/Design/Review remain distinct central modes; Build/Inspect remain right-dock; Pages/Layers/Rules remain left-nav; no v1 surface names reappear.
