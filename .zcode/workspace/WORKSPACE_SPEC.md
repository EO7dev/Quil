# Quil Workspace Specification — Canonical

**Schema:** `quil-workspace-spec/v1` · **Status:** canonical · **Date:** 2026-12-03
**Machine-readable twin:** `.zcode/workspace/WORKSPACE_SPEC.json` — this document and the JSON must agree; the JSON is the parseable source of record.

---

## 0. Authority rule

This document is the **single authoritative workspace specification** for Quil. Where any other document describes workspace composition, surface naming, tab ordering, or the position of generation controls, **this document wins**. Useful architectural and visual principles from earlier documents are explicitly retained (listed below); everything else in them about workspace arrangement is superseded.

### Documents superseded by this specification

| Document | Superseded claim | What is retained |
| --- | --- | --- |
| `quil-workspace-functionality (1).json` | AI-left / canvas-centre / inspector-right three-column model; rail tabs Generate/Spec/Decisions on the left | Decision registry discipline, scope semantics (instance/screen/global), stale-base handling, candidate preview-then-approve flow |
| `workspace redesign.md` | AI rail left + DesignRail right; third stage vocabulary (project-intake / pick-start-page / page-intake / spec-review / design) | Tokens-only styling rule, intake-inside-workspace principle |
| `design_plan (2).md` | Right dock tabs Build\|Inspect; centre modes Blueprint/Design/Review; AI composer in the right dock | Visual-direction candidate (Paper/Ink), capability honesty, approval scoping, "never silently approve an AI proposal" |
| `.zcode/plans/design-plan.json` | Same composition as design_plan (2).md | Controller contract, screen plans, implementation gated on real command support |
| `.zcode/plans/design-plan-report.md` | Same composition | Same retainments |
| `.zcode/plans/design-constitution-report.md` | §4 layout constitution (Build/Inspect right dock, centre modes) | Product principles, visual tokens, motion, accessibility — binding until the theme decision is resolved |
| `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md` | §1–3 surface composition (Build/Inspect tabs, centre modes) — the contract itself is updated in this change-set to match | Token, accessibility, motion, and architecture rules |

## 1. Product direction

Quil is an AI-assisted design environment where users **guide, inspect, approve, and enforce** design decisions during interface generation.

**Core differentiation:** AI proposes. Users decide. Approved decisions become durable, enforceable design constraints.

The workspace prioritizes transparency and user control over AI generation. It must **not** become a conventional chat interface with a canvas attached. Users must always understand:

1. What the AI is currently doing.
2. Which design decisions the AI has proposed.
3. Which decisions require their approval.
4. What the current page specification requires.
5. How the generated output relates to approved decisions.
6. What stage of generation is currently running.
7. How they can direct or refine generation.

**Non-goal / architectural invariant:** the AI never mutates the document directly. Only explicit user approval does — enforced by the existing separation of `record_candidate` (proposal only) and `apply_candidate` (approval).

## 2. Information hierarchy

### 2.1 Primary — core design workflow

**A. Decision Review ("Decisions")** — Right sidebar, tab 1, **default tab**. Quil's most important differentiating feature.

- **Categories:** Layout, Color, Typography, Spacing, Component selection, Visual hierarchy, Interaction, Responsive behavior, Content structure.
- **Each decision shows:** proposed value, explanation or rationale, affected elements, visual preview where applicable, decision status, and the actions Approve / Modify / Reject / Defer.
- **Target states:** Proposed, Awaiting review, Approved, Modified, Rejected, Deferred, Superseded.
- **Implemented today (honest accounting):** candidates carry outcomes `proposed | approved | rejected | stale`; the decision registry carries `approved | superseded | orphaned`. Proposed / Awaiting review / Modified / Deferred as first-class decision states do **not** exist yet — they are a future model extension (see §7 and `IMPLEMENTATION_SEQUENCE.md`).
- **Requirements:** unresolved decisions displayed prominently; pending decision counts; decisions linked to affected canvas elements (computed via the resolver/dependency index today); decision history preserved (superseded decisions retained, never deleted); AI suggestions distinguished from user-approved constraints; **no silent conversion** of proposals into approved rules; users can inspect approved decisions and their resulting rules.

**B. Page Specification ("Page Spec")** — Right sidebar, tab 2, one interaction away from the canvas.

- **Sections:** page identity and purpose, target audience, page structure, section hierarchy and ordering, layout requirements, design requirements, interaction requirements, responsive behavior, approved constraints, inherited project rules, page-specific rules, prohibited patterns.
- **Requirements:** accessible throughout generation; shows specification status and version (`PageSpec` carries `version` + `status: draft|approved`); distinguishes inherited rules from page-specific rules; links requirements to generated canvas elements (spec elements carry `elementId` links today); highlights missing or conflicting requirements (`validatePageSpec` + `assessSpecQuality` exist); allows editing and regeneration of sections (`edit_page_spec` ops + `instantiate_spec_skeleton`).
- **Reality note:** a complete spec editing UI already exists (`src/app/intake-flow/SpecPanel.tsx`, rendered today inside the left AI rail's Spec tab). It **moves** to this tab; it is not rebuilt.

**C. Generation Stage** — Top of the central workspace, clearly visible.

- **Stages (product target):** 1 Understanding · 2 Planning · 3 Design Decisions · 4 Page Specification · 5 Generating · 6 Validation · 7 Review · 8 Completed.
- **States:** Idle, Queued, Running, Waiting for user, Paused, Failed, Completed, Cancelled.
- **Requirements:** show current and completed stages; explain what the AI is doing; show when user intervention is required; distinguish waiting from active generation; display recoverable errors; **never fabricate progress percentages**; **derive stage information from real application execution state only**.
- **Reality note:** there is **no global generation stage machine** in the code. What exists: per-spec-section `FrameStatus` (`pending | generating | needs-approval | approved | spec-changed`), candidate outcomes, in-flight provider requests (AbortController), store lifecycle, and save status. Until a real stage engine exists, the surface presents a **derived status strip** — the exhaustive honest mapping is in the JSON (`components.generationStage.honestDerivation`): Idle (no in-flight request, no generating frames), Running/Design Decisions (variant request in flight), Running/Generating (frames in `generating`), Waiting for user/Review (`needs-approval` frames or `proposed` candidates), Waiting for user/Page Specification (draft spec), Failed (request error or save status `error`), Completed (all frames approved, no unresolved candidates). Simulated stage numbers and percentage progress are forbidden.

**D. Design Canvas** — Central workspace.

- **Capabilities:** render the current page; select and inspect elements; show decision highlights; show specification relationships; preview responsive layouts; zoom and pan; navigate between pages; show generation changes; highlight specification mismatches.
- **Requirements:** structured project state remains the source of truth — the canvas is a **projection** of project state (the existing `resolveElement` render path already works this way); all mutations go through the typed command architecture; decisions and spec items link to relevant canvas elements; **never create a second canvas or editor**.
- **Existing:** `CanvasCard` (projection of 9 element kinds through the decision resolver), `CanvasCol` (ScreenTabs + ZoomRow + CanvasCard + ToolStrip), pan/gesture/resize modules.

**E. Generation Box** — Persistent bottom region of the central workspace.

- **Input modes:** Generate, Refine, Modify selection, Regenerate section, Ask about design.
- **Context inputs:** current project, current page, selected element, page specification, approved decisions, pending decisions, active generation stage.
- **Requirements:** persistent visibility regardless of right-sidebar tab; draft input preserved; active context shown; follow-up instructions supported; duplicate submissions prevented; submission feedback shown; cancellation supported when available; errors surfaced clearly; **not an ordinary chat window** — generation actions are first-class, no chat transcript as primary content.
- **Reality note:** `GeneratePanel.tsx` already implements the hard parts (target resolution, instruction input, scope selection, `record_candidate`/`apply_candidate`, 30s AbortController timeout, stale warnings, error display). Its logic seeds the Generation Box; the surface **moves** from the left rail to the bottom of the centre column. Draft persistence, "Ask about design", and "Regenerate section" as distinct modes do not exist yet.

### 2.2 Secondary — workspace organization and refinement

**A. Pages** — Left sidebar. List / create / rename / duplicate / delete / reorder / switch pages; display page name, generation status, pending-decision indicator, specification status. *Today:* `add_page` / `remove_page` / `rename_page` / `set_starting_page` commands exist; `ScreenTabs` shows pages with coverage dots but sits in the canvas column and its "+" is unhandled. Duplicate and reorder commands do not exist.

**B. Layers** — Left sidebar. Element hierarchy; select, rename, reorder, visibility toggle, lock. *Today:* `LayersPanel` provides outline, select, and reorder (`move_element`). Rename, visibility, and locking do not exist.

**C. Rules** — Left sidebar. Global project rules, page-level rules, component rules, approved decisions, prohibited patterns; show rule source, scope, status, inheritance, conflicts, related decisions; distinguish user-authored rules from AI-generated suggestions. *Today:* rules **are** approved decisions (`scope: page | global`); registry, scope ranking (instance > page > global), and contradiction detection with fix actions exist; there is **no** Rules surface, no authorship field, no prohibited-patterns model.

**D. Inspector ("Inspect")** — Right sidebar, tab 3, secondary tab responding to canvas selection. Layout, spacing, typography, color, appearance, interactions, responsive behavior; show inherited vs overridden values and link properties to rules. *Today:* `Inspector.tsx` is a full property editor (grouped fields, Zod-validated `set_property`, duplicate/delete, `applicableDecisions` count); inherited provenance is computed by the resolver but not rendered; interactions/responsive fields have no data model.

**E. Responsive Preview** — Canvas toolbar. Presets: Mobile, Tablet, Desktop, Custom. *Does not exist today.*

**F. Canvas Controls** — Canvas toolbar. Zoom, fit to screen, undo, redo, preview mode, selection mode. *Today:* `ZoomRow` (25–200% + fit) and `ToolStrip` exist; undo/redo live in the header; Preview is inert; only the insert tool has real behavior.

### 2.3 Tertiary — project utilities

Accessible via the workspace menu; must not consume the main workspace.

- **Generation History** — previous runs, inputs, outputs, decision changes, timestamps, restore/compare. *Data-only today:* `candidateTrail` (cap 200) and `turnRecords` exist; no run-records model, no UI.
- **Version History** — snapshots, compare, restore. *Does not exist:* persistence keeps snapshot + op-log with checksums, but there is no user-facing snapshot/restore; undo/redo (max 200 entries) is the only rollback.
- **Project Settings** — general, metadata, generation preferences, export preferences, permissions. *Minimal:* TopBar settings link; project name is display-only (no `rename_project` command).
- **Integrations** — GitHub, development environments, deployment platforms. *Does not exist.* BYOK AI-provider key storage (`src/app/byok.ts`) is the only external integration today.
- **Export** — project source, design tokens, page specifications, assets. *Does not exist.* The header Export control ships **inert/disabled** until a real capability exists.
- **Keyboard Shortcuts** — reference surface. *Partial:* `v`/`h` clear selection, `/` add element, `z`/`Shift+z` undo/redo.
- **Notifications** — toast layer; must not replace generation stage information or hide pending decisions. *Partial:* saving/error toasts exist.

## 3. Workspace layout

**Left sidebar — navigation and organization:** 1. Project header, 2. Pages, 3. Layers, 4. Rules. Compact and resizable (240–360px), sections collapsible.

**Central workspace — visual design and generation:** 1. Workspace header, 2. Generation Stage, 3. Design Canvas, 4. Persistent Generation Box. The canvas receives the largest uninterrupted area. The Generation Box remains accessible regardless of the selected right-sidebar tab.

**Right sidebar — AI decision transparency and contextual inspection.** Tabs in this exact order: **1. Decisions, 2. Page Spec, 3. Inspect.** Default tab: **Decisions**. Unresolved decisions display prominently. Page Spec stays one interaction away from the canvas. Inspect responds to the current selection and is never the default experience.

**Header:** project breadcrumb (project > page), current page, save status (from `store.getSaveStatus()` — never UI-tracked), undo/redo, Preview, Export, workspace menu. Do not overload the header with controls available elsewhere.

**Responsive behavior:**
- **Desktop:** three-region layout, persistent sidebars, fluid canvas.
- **Tablet:** collapsible left navigation; right sidebar becomes a contextual panel; Generation Stage and Generation Box preserved.
- **Mobile:** canvas-first; left navigation becomes a drawer; right sidebar becomes a separate drawer or panel; Decision review and Page Spec remain accessible; the Generation Box remains reachable; never compress the three-column desktop layout into narrow columns.
- **Small-screen priority order:** 1. Generation Stage, 2. Canvas, 3. Decision Review, 4. Page Specification, 5. Generation Box.

## 4. Naming standard

User-facing surfaces use exactly these terms: **Decisions, Page Spec, Inspect, Pages, Layers, Rules, Generation Stage, Generation Box, Design Canvas.**

Competing labels — **AI Rail, Design Rail, Blueprint, Review, Build, Generate (as a tab name)** — are not retained as names for primary workspace surfaces. Internal code names (e.g. `DesignRail.tsx`, `AIRail.tsx`) may remain where renaming introduces unnecessary risk; see `COMPONENT_MAPPING.md`.

## 5. Interaction and state contracts

### Decision flow

AI proposes decision → decision becomes visible → user reviews proposal → user approves, modifies, rejects, or defers → approved decision becomes a structured constraint where applicable → constraint is traceable to the originating decision → relevant canvas output reflects the constraint.

| Step | Mechanism | Status |
| --- | --- | --- |
| Propose | Provider returns candidates; `record_candidate` stores outcome `proposed`; document **not** mutated | exists |
| Visibility | Candidate in DecisionDock tray; pending decisions in Decisions tab | exists (prominence/counts weak) |
| Review | Canvas overlay preview (no revision change); explanation inspectable | exists |
| Approve | `apply_candidate` with explicit scope (instance/page/global) creates an approved decision; matching earlier decisions superseded | exists |
| Modify | Today: `set_property` edits; earlier decision superseded. First-class "Modified" status is future work | partial |
| Reject | `record_candidate` outcome `rejected`; feeds generation context; never mutates canonical state | exists |
| Defer | **Not implemented anywhere**; requires a new status. Future work; must not be simulated | missing |
| Constraint | Approved decisions consumed by `core/decisions/resolver` (scope rank instance > page > global); every canvas render projects them | exists |
| Traceability | `candidateTrail` keeps explanation/outcome/baseRev; decisions keep id/scope/status/seq; superseded retained | partial (no explicit decisionId-on-candidate link) |

**Staleness:** candidates carry `baseRev`; `baseRev !== node.rev` marks the candidate STALE — rebase or regenerate, never apply silently.
**Invariants:** no silent approval — `record_candidate` never touches the document; rejection and preview never mutate canonical state; superseded decisions stay in history; deleting elements marks dependent decisions orphaned.

### Specification flow

Page requirements (intake brief + facts) → Page specification (`PageSpec` v4: version, status, 15 section roles, per-section FrameStatus, element links) → user review (`validatePageSpec` + `assessSpecQuality`) → approval (`approve_page_spec`) → generation uses specification (`instantiate_spec_skeleton` deterministic fill; targeted hero/button variants refine sections) → validation checks generated output against specification (per-constraint candidate validation: WCAG AA contrast 4.5:1, finite/positive numbers, dedupe). Editing an approved frame's content auto-flips it to `spec-changed`.

### Generation flow

User submits instruction → Understanding → Planning → Design decisions → Specification → Generation → Validation → Review → Completion. **Honesty note: there is NO full-page AI generation and NO multi-stage pipeline in the code.** The only generation capabilities are targeted hero/button variant generation and deterministic `instantiate_spec_skeleton` fill; the 8-stage pipeline is the product target. Implementation **must support** waiting for user input, failure, cancellation, and retry, and **must not assume a strictly linear path**:

- **Waiting for user** exists naturally — `needs-approval` frames and `proposed` candidates are explicit approval pauses.
- **Failure** — provider requests have AbortController timeouts (30s) and error display; persistence has bounded retries; the store has an error lifecycle state.
- **Cancellation** — in-flight provider requests are cancellable; there is no persisted queue to cancel.
- **Retry** — regenerate is available per candidate; persistence flush retries with backoff exist.
- **Legitimate branching** — approval pauses branch to Review and return; validation failure returns to proposal (regenerate); spec edits during review flip frames to `spec-changed` and re-enter generation. **Parallel per-section generation** is a future capability once a stage engine exists — documented as such, not simulated.

### Context flow (Generation Box)

The Generation Box resolves context from the single store and shell selection state; it never keeps a duplicate copy of project state.

| Context input | Source |
| --- | --- |
| Project context | store state root (`projectId`, `name`, brief via `renderBrief`) |
| Page context | Shell `activePageId` (React state) + `state.pages.get(activePageId)` |
| Selection context | Shell `selectedId`; GeneratePanel's separate `targetId` consolidates into selection-driven targeting |
| Specification context | `state.pageSpecs.get(activePageId)` (status, version, section roles) |
| Approved decisions | `state.decisions` filtered by scope page\|global + `applicableDecisions(selectedId)` |
| Pending decisions | `candidateTrail` outcome `proposed` + frames in `needs-approval` |
| Active stage | honest derivation (see §2.1 C) |

**Subscription rule:** read via `store.subscribeSlice` with referentially stable selectors (a fresh-allocation selector caused an infinite re-render — PRE_UI_AUDIT C1). Roots may use `useSyncExternalStore` on whole state.

## 6. Visual direction — UNRESOLVED, explicit product decision required

Three palettes coexist in the repository:

1. **Dark "porcelain-on-espresso"** (`#15100d` / `#f5f0f0`) — described in `quil-workspace-functionality (1).json` and `workspace redesign.md`.
2. **Light "Paper/Ink"** (`#F7F7F5` shell, `#2457D6` accent, Inter + IBM Plex Mono) — mandated by `design_plan (2).md`, the design constitution, and the pre-UI contract.
3. **The actually implemented dark near-black palette** in `src/ui/tokens.css` (`#010007` background, `#06282F` accent) — matches **neither** authority.

**Rules:** do not silently switch between dark and light themes; do not implement a new theme as part of the workspace-spec task. The theme must be **confirmed by product** before workspace UI implementation begins. (Recommendation on record: adopt Paper/Ink light per the two binding contracts, treating `tokens.css` as scheduled for rewrite — but this is an approval gate, not a decision.)

**Invariants regardless of theme:** accent reserved for approved decisions, selection, and focus — never decoration; no second accent; all chrome via semantic tokens, no inline hex; generated page content never inherits chrome styles. Typography: Inter + IBM Plex Mono, 13/20 app text, 24/32 page title. Spacing 4/8/12/16/20/24/32/48; radii 6/8/4; 1px borders; shadows only for floating menus/dialogs and the artboard. Lucide icons only, 1.75–2 stroke.

## 7. Accessibility and motion

**Accessibility (WCAG 2.2 AA, non-negotiable):** 2px accent focus ring; `aria-live` for stage changes and errors; focus traps in dialogs/drawers; keyboard reachability for all tabs, sidebar sections, the Generation Box, and canvas tools; keyboard-resizable panels (left 240–360px, right 280–400px); `prefers-reduced-motion` honoured.

**Motion — "motion communicates state, not decoration":** dock 160ms ease-out, popover 120ms, selection 100ms; tokenized durations only; one coalesced command per gesture (`gestureId` on `set_property`).

## 8. Implementation constraints (binding)

1. **Single store** — one `QuilStore` per workspace owning `ProjectState`; never a second project store or a copy of document state in component state.
2. **Typed command architecture** — every mutation is a Zod-validated `DesignCommand` via `store.dispatch(command)` with `commandId` + `baseRev`; handle `ApplyResult` errors (`READ_ONLY`, `BLOCKED`, `STALE_BASE`/`STALE_SPEC`, `CONFLICT_NEEDS_CONFIRMATION`, `PROPERTY_INVALID`, `BOUNDS_EXCEEDED`, `INVARIANT_VIOLATION`).
3. **Lifecycle gating** — `uninitialized | initializing | ready | not-found | error` gates rendering; project identity from route `/p/:projectId` validated by `projectIdSchema`; the UI never creates a project by visiting a URL; no demo fallback on failed loads.
4. **Single writer** — Web Locks (`quil-<projectId>`); non-leader tabs read-only (`READ_ONLY` fail-closed before state change); stale-tab reload prompt is a UI obligation.
5. **Persistence** — write-behind only (300ms debounce, atomic snapshot+op-log with checksums, 5 bounded retries 0.5s→8s); never on the interaction path; no localStorage mirrors of project state; delete requires confirmed-delete UX.
6. **AI boundary** — provider output schema-validated; `record_candidate` never touches the document; only `apply_candidate` creates decisions at explicit scope; stale candidates marked and not applied.
7. **Decision rules are structured decision records** (registry + resolver), not prompt context. Do not weaken this.
8. **No second editor** — the canvas is a projection, not a parallel source of truth.
9. **Subscriptions** — `useSyncExternalStore` for roots; `subscribeSlice` selectors must return referentially/primitively stable values.
10. **Cleanup** — unsubscribe everything in effect cleanup; `store.dispose()` on unmount; timeouts + AbortController on every boundary-crossing await.
11. **Capability honesty** — every visible control maps to a real command; planned functionality is labelled as planned, never presented as implemented.

## 9. Companion documents

- `.zcode/workspace/COMPONENT_MAPPING.md` — existing components mapped to this hierarchy (keep / move / consolidate / replace / defer).
- `.zcode/workspace/WORKSPACE_STATE_CONTRACT.md` — state ownership, decision lifecycle, specification lifecycle, generation stages, context resolution, command flow.
- `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md` — implementation order for the frontend agent: reuse, adapt, new surfaces, missing capabilities, dependencies.
