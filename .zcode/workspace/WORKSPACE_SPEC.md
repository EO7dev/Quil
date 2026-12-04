# Quil Workspace Specification — corrected to conform to the seven-agent compiled design

**Schema:** `quil-workspace-spec/v2` · **Status:** canonical-conforming · **Date:** 2026-12-03 · **Visual direction reconciled 2026-12-04 (IMP-001): Deep Obsidian, dark-only launch**
**Machine-readable twin:** `.zcode/workspace/WORKSPACE_SPEC.json` — this document and the JSON must agree; the JSON is the parseable source of record.

---

## 0. Authority

The **seven-agent compiled reports are the sole authoritative source** for Quil's UI architecture and design implementation. This document conforms to them and adds no new architectural requirements. Implementation details recorded here are evidence from the stage reports or actual source — never inventions.

| Rank | Document | Authority |
|---|---|---|
| 1 | `.zcode/plans/design-plan-report.md` | Workspace architecture, screen responsibilities, layout, implementation phases |
| 2 | `.zcode/plans/design-constitution-report.md` | Design principles, visual system, interaction rules, responsive behaviour, architectural invariants |
| 3 | `.zcode/plans/ui-surface-graph.md` | UI surface inventory and dependency relationships |
| 4 | `.zcode/plans/behaviour-state-report.md` | Existing behaviour, state transitions, component responsibilities |
| 5 | `.zcode/plans/style-layout-report.md` | Styling and layout implementation evidence |
| 6 | `.zcode/plans/repo-cartography-report.md` | Repository and module-boundary evidence |
| 7 | `.zcode/plans/PIPELINE.md` + compiled outputs | The seven-agent pipeline and its compiled outputs |

Conforming (must not contradict the above): this document set (`.zcode/workspace/*`), `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md`, `.zcode/pre-ui/ARCHITECTURE_CONTRACT.md`. Archived (non-authoritative, in `.zcode/archive/`): `quil-workspace-functionality (1).json`, `workspace redesign.md`.

**Correction note:** v2 corrects the v1 consolidation merged as PR #1. The v1 hierarchy (right tabs Decisions / Page Spec / Inspect with Decisions default; centre workspace-header / Generation Stage / Design Canvas / Generation Box) is **withdrawn**. Those surfaces map into the authoritative modes and dock as documented in §3 (migrated surfaces). If two primary documents conflict, the conflict is recorded, inspected against the supporting reports, and resolved using the documented product principles and implementation evidence — never silently.

## 1. Product direction

**Positioning:** "Design a product that grows with you." **Supporting promise:** "Build, refine and evolve your interface without losing its design intent."

Quil serves founders and product builders starting a web product. It produces a coherent multi-page design and preserves approved design intent as pages are added and shared rules change. Not a production full-stack app builder; not a universal code importer (no existing-code import in this release); governance is experienced through ordinary editing, not mandatory bureaucracy.

**Golden path:** describe product → answer useful discovery questions → review blueprint → generate first page → compare alternatives → explicitly approve → add a second page inheriting decisions → change a shared rule and inspect affected pages.

**Product principles (constitution §2, binding):**
1. **Design intent persists** — approved choices carry across generation, page creation, and later edits; shared rules have explicit scope and inheritance.
2. **Human approval is explicit** — AI output is a proposal; preview is not approval; rejection does not mutate canonical state; approval is an explicit, validated command.
3. **Quil is a design workspace**, not an app builder.
4. **The artwork is primary** — the rendered page is the visual center; chrome is restrained and functional.
5. **Capability honesty** — every visible action maps to a real command, renderer capability, or provider lifecycle.

## 2. Workspace architecture (authoritative)

**Left region — navigation:** **Pages, Layers, Rules** (272px at 1440×900, resizable 240–360px).

**Centre region — three modes:** **Blueprint, Design canvas, Review** (788px flexible canvas at 1440×900). These are three distinct central working modes, **not** tabs of one generic workspace view:
- **Blueprint** — full central working mode for defining and approving page structure: page list, purpose/section/element editing, assumptions, draft/approved status, per-page approval. Page-spec editing lives here.
- **Design** — the central canvas editing mode: real renderer, page/layer navigation, coordinate-consistent selection, zoom/pan, with Build/Inspect docked right.
- **Review** — full central working mode for evaluating generated candidates and their impact: comparison with baseline, preview-only selection, validation, explicit scope sheet, deterministic impact and stale handling.

**Right region — contextual dock (332px at 1440×900, resizable 280–400px):**
- **Build** — contextual right-rail activity: target breadcrumb (page/section/element), explicit target selector, stage list from actual supported capabilities, active constraints collapsed with count and expandable source, prompt composer 3–6 lines, optional variant count 1–3, Generate primary button. **The AI composer lives here.**
- **Inspect** — contextual editing of the selected element: groups Content, Layout, Appearance, Rules; property rows label left, control right, inherited source under value; edit via validated command.

**Header:** project menu (Projects, rename if supported, settings), **mode switch (Blueprint | Design | Review)**, actual save state (from the repository, never UI-tracked), undo/redo, Preview. Header is not fixed over content. No export action until supported.

**Layout at 1440×900:** 52px header + 48px activity strip + 272px left + 788px flexible canvas + 332px right (sum 1440). Regions meet at separators, not gutters; 40px canvas inner breathing room; independent scrolling; grid `minmax(0,1fr)`, `min-height:0`, `100dvh`; no horizontal chrome overflow; header not fixed over content. At 1280px collapse the inspector by default; below 1100px show one dock at a time as an overlay; below 768px use sheets for editing, supporting browsing, blueprint, and review without claiming precision desktop editing. Left resizable 240–360px, right 280–400px, keyboard-operable handles; layout preferences (panel widths, collapsed states, workspace layout) persist in browser localStorage under the namespaced key `quil.layout`, kept separate from project data; never store API keys or secrets there (DEC-011). Focus mode hides both docks and the activity strip; Escape restores. Do not invent fixed canvas widths or shrink the canvas to accommodate additional permanent panels.

**Screen responsibilities (design-plan-report §4):**

| Screen | Required behavior | Required states |
|---|---|---|
| Landing `/` | Slim header, 44/56 hero split, authentic workspace fixture, three steps, shared-rule example; no fabricated proof | desktop, mobile |
| Projects `/projects` | Search, create, compact real project list, open action; delete only if supported | loading, empty, populated, no-results, error/retry |
| Discovery `/new` | One useful question per turn, schema-bound choices, custom answer, skip optional, back/edit, confirmed vs inferred facts | initial, question, loading, error, cancelled, complete |
| Blueprint | Page list, purpose/section/element editing, assumptions, draft/approved status, per-page approval | empty, draft, editing, approved, invalid, error, stale |
| Design | Real renderer, page/layer navigation, coordinate-consistent selection, zoom/pan, Build/Inspect, supported inspector properties | empty, populated, selected, editing, preview, error, read-only |
| Review | Compare with baseline, preview-only selection, validation, explicit scope sheet, deterministic impact and stale handling | no-candidates, comparison, scope, stale, approved, rejected |
| Rules | Searchable property/value/scope/source/impact table; effective precedence and overrides | empty, list, filtered, detail, conflict, preview |
| Settings/recovery | Real provider config, honest connection status, save/recovery state, read-only banner | default, provider-error, save-error, recovering, read-only |

**No visible action may be a no-op.** Unsupported export, rename, delete, rule revocation, page generation, or provider test must not be represented as working until a real implementation exists.

## 3. Migrated surfaces (where the v1 proposal's surfaces now live)

| v1 surface (withdrawn) | Authoritative home |
|---|---|
| Decisions tab (right sidebar, default) | **Review mode** (centre) for candidate evaluation and scoped approval; decision history/contradictions surface via **Rules** |
| Page Spec tab (right sidebar) | **Blueprint mode** (centre) — page structure definition and per-page approval |
| Generation Box (persistent centre bottom) | **Build tab** (right dock contextual composer) — same engine, re-hosted per `design_plan (2).md` §5 Build specification |
| Generation Stage strip (top of centre) | **Activity strip** (48px) AI status + Build tab running/cancel/error states. The honest-derivation contract (real state only, no fabricated progress) is retained as an implementation decision; the activity strip's exact contents are an implementation decision where the reports are silent |
| Inspect tab | Unchanged as a concept — Inspect tab of the right dock |

The 48px activity strip's contents beyond AI status are **not specified** in the reports — recorded as an implementation decision, not an architectural requirement.

## 4. Component inventory (existing implementation mapped)

Importance: **primary** = Blueprint, Design, Review, Build, Inspect; **secondary** = Pages, Layers, Rules, canvas top bar, floating toolbar; **tertiary** = generation history, version history, settings, export, keyboard shortcuts, notifications, integrations.

- **Blueprint** — *mostly exists.* Spec editing engine complete: `src/app/intake-flow/SpecPanel.tsx` (edit_page_spec/approve_page_spec/set_page_spec, validatePageSpec, assessSpecQuality), `SpecFlow.tsx` (/new journey), `BlueprintEditor.tsx` (SpecFlow's list editor), `src/core/specs.ts` and `src/core/spec-ops.ts`. Gaps: central 720px document layout with requirements/assumptions summary is new UI; in-mode page list is new UI (commands exist); stale-candidate surfacing on approved-spec changes is new UI.
- **Design** — *mostly exists.* `CanvasCol`/`CanvasCard` (projection through `resolveElement`, 9 element kinds), `ZoomRow`, `ToolStrip`, pan/gesture/resize modules. Gaps: ScreenTabs moves to left-nav Pages; canvas top bar composition is new UI.
- **Review** — *partial.* `DecisionDock` (candidate tray: preview/approve/reject/rebase/regenerate, STALE badge, approve only when active), `DecisionList` (decisions, contradictions with four fix actions, scope chips, affected counts), registry/resolver (deterministic impact, scope rank instance > page > global). Gaps: central comparison layout, scope sheet, impact diff are new UI; decision model lacks rationale/defer/modified (implementation decision pending).
- **Build** — *engine complete.* `GeneratePanel.tsx` (target resolution hero/button via targetDefs, instruction ≤280 chars, scope selection, record_candidate/apply_candidate, 30s AbortController, stale warnings, errors). Only hero and button are generatable today. Gaps: right-dock composition (breadcrumb, constraint list), per-target draft, cancellation affordance are new UI; additional targets are future domain work.
- **Inspect** — *mostly exists.* `Inspector.tsx` (fieldSpecs groups, Zod-validated set_property, duplicate/delete, applicableDecisions count); resolver computes inherited provenance. Gaps: provenance rendering and per-property rule links are new UI; interactions/responsive fields have no data model — omit, do not stub.
- **Pages** — *partial.* `add_page`/`remove_page`/`rename_page`/`set_starting_page` commands exist; `ScreenTabs` shows coverage dots but lives in the canvas column; its "+" is unhandled (fix or remove). Page duplicate/reorder have no commands — future domain work, not claimed.
- **Layers** — *partial.* `LayersPanel` (depth-flattened outline, select, move_element reorder). Rename/visibility/lock have no commands — do not surface.
- **Rules** — *data-only.* Rules ARE approved decisions (scope page|global); deterministic precedence (instance(3) > page(2) > global(1), ties by seq desc then id asc); contradiction detection with fix kinds (remove-rule / make-exception / adopt-rule / review). Entire Rules surface is new UI; rule revocation has no command — design a tested domain command or omit.
- **Canvas top bar** — page name, viewport, zoom fit/100%, preview (`ZoomRow` provides −/+/Fit 25–200% step 25). Composition is new UI.
- **Floating bottom toolbar** — Select, Hand, Insert (optionally Text if functional). `ToolStrip`: only insert dispatches (`add_element` via `insertParent`/`defaultPropsFor`); wire actual tools or omit unsupported ones.
- **Tertiary:** generation history (data-only: candidateTrail cap 200, turnRecords; no run model/UI); version history (absent; snapshot+op-log exist but no restore; undo/redo max 200 is the only rollback); settings (`/settings` route exists; project rename has no command; connection test only if implemented); export (absent; omit until supported); keyboard shortcuts (v/V select, h/H hand, `/` insert text, z/shift+z undo/redo; ignored in editable fields; Cmd/Ctrl+K palette, Space pan, Escape cancel, Delete-with-safeguards are targets); notifications (no Toast component despite `--toast-bg` token); integrations (BYOK AI-provider key storage is the only external integration; keys are session-only per DEC-010 — memory only, never plaintext in localStorage, cleared at session end).

## 5. Interaction and state contracts

### Decision flow

AI proposes → candidate visible (Build/Review) → user reviews (Review mode comparison) → approve (explicit scope sheet: element / page / project) or reject → approved decision becomes a structured constraint → deterministic impact via resolver → canvas reflects the constraint.

| Step | Mechanism | Status |
|---|---|---|
| Propose | Provider returns 1–3 candidates; `record_candidate` stores outcome `proposed`; document NOT mutated | exists |
| Review | Candidate selection previews only; preview must not change project revision | exists |
| Approve | `apply_candidate` with explicit scope (instance/page/global); registry upsert; matching earlier decisions superseded; atomic | exists |
| Reject | `record_candidate` outcome `rejected`; feeds generation context; never mutates canonical state | exists |
| Stale | Candidates carry `baseRev`; stale candidates cannot be approved without explicit rebase/regeneration | exists |
| Constraint | Structured decision records consumed by the resolver (instance(3) > page(2) > global(1), ties seq desc then id asc) | exists |
| Impact | Deterministic resolver / dependency index — never an AI estimate | exists |

**Implemented vs target states (honest accounting):** candidates carry `proposed | approved | rejected | stale`; the decision registry carries `approved | superseded | orphaned`. A rationale field, defer status, and first-class modified status do **not** exist — recorded implementation decisions, never presented as existing.

**Invariants:** never silently approve an AI proposal (`record_candidate` never touches the document); preview and rejection never mutate canonical state; superseded and orphaned decisions are retained for history; decisions are structured records, not prompt context.

### Specification flow

Requirements (intake) → Blueprint editing → per-page approval → generation uses specification → validation. `PageSpec` (version, status draft|approved, 15 section roles, per-section FrameStatus, element links) via `set_page_spec`/`edit_page_spec` (≤20 ops, `baseSpecVersion` guard, `STALE_SPEC`); `validatePageSpec` + `assessSpecQuality`; `approve_page_spec` per page, separately from design approval; changes to approved specs show revision and possible stale candidates, never silently delete rendered nodes; `instantiate_spec_skeleton` deterministically fills the page (idempotent, only creates missing nodes); targeted variant generation refines sections through FrameStatus pending → generating → needs-approval → approved, with approved-frame content edits flipping to spec-changed; `validateCandidate` per-constraint checks (contrast WCAG AA 4.5:1, finite/positive numbers, dedupe).

### Generation flow

**Honesty rule (binding):** current source evidence supports targeted variant generation (hero/button) and spec skeleton commands. **Do not claim general progressive page generation exists.** Potential stages (structure/skeleton, layout, component appearance, refinement) may be enabled only after each maps to runtime schema, command, validator, and renderer. If only element variants exist, label the action **"Generate alternatives"** and mark page generation unavailable.

AI output is untrusted proposal data: validate against exact runtime schemas; never execute arbitrary HTML/CSS/JS; track target and base revision; bound input/output/retries; cancel where supported; ignore late responses. No fake streaming or invented progress. Preview must not change project revision.

The implementation must support waiting for user input, failure, cancellation, and retry, and must not assume a strictly linear path: approval pauses branch to Review and return; validation failure returns to proposal; spec edits during review flip frames to spec-changed and re-enter generation. Parallel per-section generation is possible only after a stage engine exists — an implementation decision, not a current capability.

### Context flow (Build tab)

Context is resolved from the single store and the workspace controller; no duplicate copies of project state:

| Context input | Source |
|---|---|
| Target breadcrumb | controller `selectedId` (page/section/element) with explicit target selector; nearest generatable ancestor fallback |
| Project context | store state root (`projectId`, `name`, brief via `renderBrief`) |
| Page context | controller `activePageId` + `state.pages.get(activePageId)` |
| Specification context | `state.pageSpecs.get(activePageId)`: status, version, section roles |
| Approved decisions (active constraints) | `state.decisions` by scope + `applicableDecisions(selectedId)`; collapsed with count, expandable source |
| Pending decisions | `candidateTrail` outcome `proposed` + frames in `needs-approval` |
| Request state | controller request state: request ID and revision tracked internally; running/cancel/error/empty states |

**Subscription rule:** narrowest slice subscriptions; 12 components currently read full ProjectState (behaviour-state §22) — narrowing is a priority per the constitution's invariants, not an optional improvement.

## 6. Visual direction — Deep Obsidian (authoritative, not ambiguous)

Dark-first professional workspace (DEC-001 revised, DEC-013, DEC-018 approved, IMP-001, 2026-12-04): near-black shell, restrained slate surfaces, one quiet periwinkle accent; the light artboard (`--canvas-paper`) is the one light surface and the visual hero. **Launch is dark-only**; a light-mode reserve structure is documented but not implemented, and no light-mode switcher is exposed until light mode exists. History, marked superseded: §6 originally specified Paper / Ink light-first ("dark mode deferred"); Dark Technical Studio (2026-12-03 planning direction — SUPERSEDED) followed; **Deep Obsidian** is final and binding.

- Palette anchors (immutable, DEC-002): shell `#090B0F`, surface `#141820`, elevated `#202733`, accent `#8BA7FF`. The full derived semantic token table (TOK-001 … TOK-021, contrast-validated WCAG 2.2 AA) is the single source of truth in `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md` §5.1 — not duplicated here. Anchors are not permission to invent extra colours; the accent is `#8BA7FF`, never violet or another blue.
- Theme architecture (DEC-018): CSS custom properties as the authoritative token source; semantic token names everywhere; root theme attribute `data-theme="quil-dark"`; components consume semantic tokens; no complex theme engine.
- Typography (DEC-003): Inter for interface text, headings, labels, controls; IBM Plex Mono only for IDs, dimensions, code, and technical labels. App text 13/20; secondary 12/18; headings 14/20 medium; page title 24/32 semibold; landing headline 52/56 desktop, 36/42 mobile; tabular numerals.
- Spacing/geometry (DEC-004): 4px-based compact rhythm — 4/8/12/16/20/24/32/48; panel padding 16; standard input/control height 32; primary action buttons and panel headers 36; compact toolbar icons 28×28; standard icon buttons 32×32; desktop minimum hit area 28×28; touch targets 44×44 (44px survives only as the touch-target rule). Radii 6/8/4. Borders 1px. Shadows only for floating menus/dialogs and artboard.
- Motion (DEC-014): dock transitions 160ms ease-out; popovers 120ms; selection feedback 100ms; dialog 200ms; `prefers-reduced-motion` respected.
- Icons (FND-ICON): Lucide only, consistent stroke weights and sizing; components on shadcn/ui customized to Deep Obsidian (FND-COMP), never default shadcn appearance. No gradients, glass, neon, ornamental cards, emoji icons, giant headings, gratuitous shadows, mixed Unicode glyph iconography, fake-browser-frame screenshots.
- Token rules: semantic CSS variables as the single source of truth; accent reserved for decisions/selection/focus — never decoration; no second accent; generated page styles never inherit Quil chrome. Undefined tokens found in source (`--space-0-5`, `--accent-ink`, `--type-base`, `--space-8`) are removed or defined only where the canonical design needs them — no speculative aliases.
- **Migration note:** the shipped dark `tokens.css` is the **baseline**, not a violation of the direction: the approved Deep Obsidian token sheet replaces it in Stage 1 (IMP-002), including removal of the `prefers-color-scheme: light` block (launch is dark-only). The theme direction is **not** ambiguous: Deep Obsidian was approved by the user on 2026-12-04.

## 7. Accessibility and motion

**Accessibility (WCAG 2.2 AA, non-negotiable):** keyboard operation; visible focus; no colour-only state (CoverageDot and the AIRail key-status dot are recorded violations); focus trap/restore for dialogs; keyboard menus; Escape closes/cancels; tooltip keyboard activation and `aria-describedby`; keyboard-operable canvas elements; 44px touch targets where applicable; polite async announcements; assertive critical errors; keyboard-operable resize handles (left 240–360, right 280–400).

**Motion:** dock transitions 160ms ease-out; popovers 120ms; selection feedback 100ms; durations/easing tokenized; `prefers-reduced-motion` respected; no pointer-following decoration or layout animation on every canvas node; coalesce gesture changes into one document command on release (`gestureId` on `set_property`).

## 8. Implementation constraints (binding)

1. Preserve `core/`, `modules/`, `persistence/`, `app/`, `ui/` boundaries; `core/` stays pure (verified: zero cross-boundary imports).
2. Single store: one `QuilStore` per workspace owning `ProjectState` (schemaVersion 4); no second project store; no document state in component state.
3. Typed command bus: every mutation is a Zod-validated `DesignCommand` via `store.dispatch` with `commandId` + `baseRev`; handle the 23 `ApplyResult` error codes; preserve IDs, base revision, command ID, validation, atomic batches, undo/redo, deterministic resolution.
4. No component writes document state directly (verified). Never mutate Maps directly.
5. Reuse the tested editor behaviour; never maintain two editors. The renderer resolves effective properties; preview must not persist.
6. Lifecycle gating: `uninitialized | initializing | ready | not-found | error`; project identity from route `/p/:projectId` validated by `projectIdSchema`; never create demo data as a fallback for failed user data.
7. Single writer via Web Locks (`quil-<projectId>`); non-leader tabs read-only; `READ_ONLY` fails closed before state change; save status derives from the actual repository.
8. Persistence: write-behind only (300ms debounce flush, atomic snapshot+op-log with FNV-1a checksums, snapshot every 50 ops, bounded retries, ops re-queued on failure); never on the interaction path; allowed repository calls: `listProjects / load / writeSnapshot (creation only) / delete / flush / subscribe`.
9. AI boundary: provider output schema-validated; `record_candidate` never touches the document; only `apply_candidate` creates decisions at explicit scope; stale candidates marked and not applied; provider secrets never enter project documents, logs, screenshots, or prompts.
10. UI chrome must not trigger canvas-wide re-renders; narrow subscriptions/selectors are a priority (12 full-state subscriptions recorded).
11. No schema expansion without migration and adversarial tests.
12. Capability honesty: every visible control maps to a real command; planned functionality is labelled as such.

## 9. Companion documents

- `.zcode/workspace/COMPONENT_MAPPING.md` — existing components mapped to the authoritative architecture (reuse / reorganize / merge / retire).
- `.zcode/workspace/WORKSPACE_STATE_CONTRACT.md` — state ownership, decision lifecycle, specification lifecycle, generation stages, context resolution, command flow.
- `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md` — implementation order aligned to the authoritative phases.
- `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md` — the reconciliation record: conflicts found, corrections made, documents archived, validation results.
