# Quil Workspace — Implementation Sequence for the Frontend Agent

**Date:** 2026-12-03 · **Authority:** `.zcode/workspace/WORKSPACE_SPEC.json` / `.md`
**Purpose:** the ordered plan for implementing the canonical workspace UI. It separates what already exists (reuse as-is), what exists but must adapt, what is genuinely new UI, what application capabilities are missing (backend/core work, not UI), and the dependency order between them.

**Hard rule carried over from the pre-UI contracts:** implement only against real commands and real state. A planned capability is either built end-to-end (model + command + apply + tests + UI) or labelled "planned" in the UI — never simulated.

---

## Phase 0 — Decisions required before any UI work

| # | Decision | Why it blocks |
| --- | --- | --- |
| 0.1 | **Theme approval** — Paper/Ink light (mandated by constitution + pre-UI contract) vs the shipped dark tokens (`tokens.css`, third palette). Product must pick. | Every surface is styled from tokens; no surface should be built twice. |
| 0.2 | **Decision-model extension scope** — add `deferred`/`modified`/`awaiting-review` statuses + rationale field now, or ship UI against the implemented lifecycle (`proposed/approved/rejected/stale` candidates; `approved/superseded/orphaned` decisions) first? | Determines whether the Decisions tab shows Defer actions in v1. |
| 0.3 | **Inert controls policy** — hide (ToolStrip frame/text/hand, Preview, Export) vs render-disabled. | Capability honesty; affects every toolbar. |

## Phase 1 — Reuse as-is (no behavioural change)

These already work and must be preserved untouched while the shell is re-composed:

1. **Store + command architecture** — `QuilStore` (`store.ts`), 25 typed commands (`core/commands.ts`), apply bus (`core/apply.ts`), undo/redo, bounds, idempotency.
2. **Persistence** — Dexie repository, op-log + checksummed snapshot, bounded retries, leader election, save status.
3. **Decision engine** — registry (`upsertDecision`, supersede), resolver (scope rank instance>page>global, memoized provenance), dependency index, contradiction detection + fixes.
4. **Spec engine** — PageSpec v4, `edit_page_spec`/`approve_page_spec`/`instantiate_spec_skeleton`, `validatePageSpec`, `assessSpecQuality`, FrameStatus machine.
5. **Generation engine** — targeted hero/button variant generation with constraint validation (contrast, numeric, dedupe), `variantOutputSchema` (1–3), stale-base discipline.
6. **Intake flow** — `IntakeFlow.tsx` / `SpecFlow.tsx` project creation and spec journey (unchanged; `BlueprintEditor` stays with SpecFlow).
7. **Existing tests** — persistence, decisions, generation, specs, commands, UI suites keep passing; the regression suite is the safety net for re-composition.

## Phase 2 — Shell re-composition (adapt existing, no new features)

Order within the phase matters:

1. **Left sidebar** — replace `AIRail` with a nav panel: Project header + **Pages** (from `ScreenTabs`, list form, dispatch `add_page` on "+" or remove it) + **Layers** (`LayersPanel` as-is) + **Rules** (new aggregation, Phase 4). Keep `react-resizable-panels` (240–360px).
2. **Right sidebar** — replace `DesignRail` with the tab container **Decisions / Page Spec / Inspect** (default Decisions, 280–400px). Tab 3 hosts `Inspector` as-is; tab 2 hosts the re-hosted `SpecPanel`; tab 1 hosts `DecisionList` re-parented.
3. **Centre column** — `CanvasCol` minus `ScreenTabs`; add the **workspace header** row (page name, viewport) — content from `TopBar` current fields.
4. **Header** — `TopBar` gains breadcrumb (project > page), inert Export, workspace menu; Preview stays inert.
5. **Selection consolidation** — GeneratePanel's `targetId` reads from Shell `selectedId` (nearest generatable ancestor fallback). One selection model.
6. **Dissolve** `AIRail.tsx` / `DesignRail.tsx` containers after their contents are re-hosted (keep files compiling until the last consumer moves; internal names may persist).

**Gate:** existing workspace UI tests (`tests/ui/*`) updated to the new composition and green.

## Phase 3 — New primary surfaces

1. **Generation Box** (centre bottom, persistent) — extract GeneratePanel's engine (target chips, instruction, scope, `record_candidate`/`apply_candidate`, 30s AbortController, stale warnings) into the box; add: draft preservation, in-flight submit guard, context chip row, cancellation affordance. Modes "Ask about design" / "Regenerate section" are **planned** — do not render.
2. **Generation Stage strip** (top of centre) — implement the honest derivation contract exactly as specified in `WORKSPACE_STATE_CONTRACT.md` §5.2 (one shared derivation function, `aria-live`, no percentages, no fake stages).
3. **Decisions tab v1** — DecisionList re-parented + unresolved-first ordering + pending count (proposed candidates + needs-approval frames) + contradiction cards as-is. Rationale/preview/defer only if Phase 0.2 approved the model extension.
4. **Page Spec tab** — re-host `intake-flow/SpecPanel.tsx` inside the tab (status + version always visible; inherited vs page-specific rendered from decision scope; validation warnings surfaced).

**Gate:** all five primary surfaces exist; empty/error/not-found states handled; keyboard reachable; WCAG 2.2 AA focus ring + aria-live.

## Phase 4 — Secondary surfaces

1. **Rules section** (left sidebar) — aggregate decisions by scope (`global` = project rules, `page` = page rules) + contradiction list; show source (candidate trail link where traceable), scope, status, conflicts. Authorship distinction (user-authored vs AI-derived) requires Phase 5 model work — until then label honestly ("AI-derived unless edited", or omit the claim).
2. **Canvas toolbar consolidation** — ZoomRow + ToolStrip + undo/redo + Preview/selection modes in one toolbar; inert tools hidden or disabled per Phase 0.3.
3. **Inspector upgrades** — render inherited-vs-overridden provenance (resolver already computes it); link properties to the decisions that produce them.

## Phase 5 — Missing application capabilities (core/model work — each needs command + apply + tests + UI)

Priority order; each is a feature, not a styling task:

| # | Capability | What's missing | New commands / model |
| --- | --- | --- | --- |
| 5.1 | Decision model extension | defer status; first-class modified; awaiting-review; rationale; candidate→decision link; authorship | new decision statuses + `defer_decision` command; fields on DesignDecision/CandidateRecord; schema migration v4→v5 |
| 5.2 | Page management | duplicate page, reorder pages | `duplicate_page`, `reorder_pages` commands |
| 5.3 | Layer management | rename layer, visibility, lock | element `name`/`hidden`/`locked` fields + commands |
| 5.4 | Generation stage engine | global stage machine, queue, pause/resume, cancellation of queued work, persisted run records | stage state model + orchestrator; feeds the strip from real engine state |
| 5.5 | Generation Box advanced modes | "Ask about design", "Regenerate section" | Q&A provider path; section-scoped regeneration |
| 5.6 | More generatable targets | only hero/button today | extend `targetDefs` (navigation, card, form…) with constraints |
| 5.7 | Full-page generation | does not exist; skeleton fill is deterministic | new engine + validation; the Generation Box must not claim it before this ships |
| 5.8 | Responsive preview | no width-override support | canvas width override + presets (Mobile/Tablet/Desktop/Custom) |
| 5.9 | Generation history UI | trail/turnRecords exist; no run model, no UI | run-record model + surface (tertiary) |
| 5.10 | Version history | no snapshot model/restore | snapshot model + compare/restore (tertiary) |
| 5.11 | Project settings | no rename/metadata/preferences | `rename_project` + settings model (tertiary) |
| 5.12 | Export | nothing | exporter + format decisions (tertiary; header control stays inert until then) |
| 5.13 | Integrations | nothing (BYOK only) | out of scope until product demand (tertiary) |
| 5.14 | Notifications model | toasts only | lightweight notification model (tertiary; must not replace stage strip) |

## Phase 6 — Responsive behaviour and polish

1. Tablet: collapsible left nav; right sidebar as contextual panel; stage strip + Generation Box preserved.
2. Mobile: canvas-first; left nav drawer; right sidebar drawer; small-screen priority order = Generation Stage → Canvas → Decision Review → Page Spec → Generation Box. Never compress the desktop three-column layout into narrow columns.
3. Keyboard shortcuts reference surface + shortcut additions (tab switching, generation submit).
4. Motion tokens applied (160/120/100ms, prefers-reduced-motion); final WCAG 2.2 AA audit.

## Dependency graph (abbreviated)

```
Phase 0 (theme, model scope) ──► Phase 2 (shell re-composition) ──► Phase 3 (primary surfaces)
                                                        │
                     Phase 4 (secondary) ◄──────────────┘
                                                        │
        Phase 5 (capabilities: 5.1 before Decisions-tab defer; 5.4 before any richer
                 stage display; 5.7 before any full-page claims) ──► Phase 6
```

- Phase 2 does not depend on Phase 1 work (it *is* Phase 1 + re-composition) but depends on Phase 0.1.
- Phase 3.2 (stage strip) can ship before 5.4 using the honest derivation; 5.4 replaces the derivation with engine state, not the other way round.
- Phase 5 items are independent of each other except: 5.1 blocks Decisions-tab defer/rationale UI; 5.4 blocks queue/pause UI; 5.7 blocks any full-page generation claim.
- The Generation Box (3.1) must ship with targeted generation only; it gains modes as 5.5/5.6/5.7 land.

## Verification after each phase

1. `npm test` — full suite green (regression suite covers store lifecycle, single-writer, retries, decisions, specs, generation).
2. No new store, no second persistence, no direct state writes (grep for `setState` on document shapes).
3. Every visible control maps to a real command (manual audit per surface).
4. `WORKSPACE_SPEC.json` remains the only authoritative layout doc — no surface reintroduces superseded naming.
