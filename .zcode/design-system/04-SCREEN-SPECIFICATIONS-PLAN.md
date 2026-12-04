# Stage 4 — Screen Specifications Plan

**Stage:** 4 of 6 · **Status:** `APPROVED` (as a plan; reconciled to Deep Obsidian, IMP-001, 2026-12-04) · **Depends on:** Stages 1–3 · **Feeds:** Stages 5, 6
**Screen authority:** `design_plan (2).md` §5, `design-plan-report.md` §4 (screen table), `WORKSPACE_SPEC.md` §2. Current implementation verified in `src/router.tsx` (5 routes), `src/pages/` (Landing, Projects, Settings, Workspace), `src/app/intake-flow/`.

---

## 1. Objective

Specify every major Quil screen and workspace mode so each is implementable **without inventing hierarchy or behavior**. Screens are specified against the real routes and real components; each carries acceptance criteria and an existing-source mapping.

Screen registry: SCR-001 Landing `/` · SCR-002 Projects `/projects` · SCR-003 Discovery `/new` · SCR-004 Blueprint mode · SCR-005 Design mode · SCR-006 Review mode · SCR-007 Rules surface · SCR-008 Settings & Recovery `/settings` + recovery screens. (Blueprint/Design/Review/Rules are modes/surfaces inside `/p/:projectId` — SCR-004..007 share the Stage 3 shell; there are no new routes for them.)

## 2. SCR-001 — Landing `/`

- **Purpose:** communicate Quil's actual positioning — "Design a product that grows with you"; supporting copy "Build, refine and evolve your interface without losing its design intent" — and demonstrate the user-in-the-loop design process.
- **Layout:** slim 64px header (wordmark, Projects, Start designing); hero max-width 1120px — left 44% headline + short copy, right 56% authentic workspace demo (explicitly marked as a fixture — real rendered pages, never a fake browser frame screenshot); below: three golden-path steps and one shared-rule-change example. Mobile stacks (hero `--type-display` 36/42).
- **Components:** CMP-034 EmptyState-style steps, primitives; no store usage.
- **Visual hierarchy:** primary action = Start designing (`/new`, accent); secondary = Projects; supporting = steps + example.
- **Data/state:** static content; no loading/error states beyond image alt text. **Forbidden:** fabricated metrics, testimonials, customer counts, logos (verbatim authority rule).
- **Interactions:** header/nav links; hero CTA. Responsive: stacks <768.
- **Existing mapping:** `src/pages/Landing.tsx` (PAG-01) — replace copy/hero with positioning above; uses undefined `--space-8` (fix per Stage 1 §7.3); quiet-variant buttons resolved by new Button variants. **Deferred:** none.
- **Acceptance:** headline/supporting copy verbatim; fixture marked as such; no fabricated proof anywhere in DOM; stacks at 390×844 without horizontal overflow; accent used only on primary CTA (style V12 pattern not repeated).

## 3. SCR-002 — Projects `/projects`

- **Purpose:** create, find, and open projects.
- **Layout:** max-width 1120; title + "New project" (→ `/new`); search; compact list rows: name, updated date, open action.
- **Components:** CMP-046 ConfirmationDialog (delete per DEC-009 — `APPROVED`, 2026-12-04: deletion lives in the **project-row menu** with an explicit confirmation dialog that names the project and states whether deletion is permanent; no duplicate delete action in project settings), CMP-034 EmptyState, search input.
- **States:** loading skeleton; empty ("No projects yet" + CTA); populated; no-results; error/retry (`listProjects()` failure); confirmed delete only if repository delete shipped (`projectRepository.delete()` exists — UI does not; DEC-009 `APPROVED`: project-row menu + explicit naming confirmation, no duplicate delete in project settings).
- **Interactions:** search filters by name; row click / Open navigates to `/p/:projectId`; New project → `/new`.
- **Existing mapping:** `src/pages/Projects.tsx` (PAG-02) — repository-direct listing preserved; undefined `--space-8` fix; accent-coloured "Open" (style V12) corrected to neutral link.
- **Acceptance:** all five states reachable in tests; no project is created by visiting a missing URL (binding); rows keyboard-operable.

## 4. SCR-003 — Discovery `/new`

- **Purpose:** guided intake that produces a persisted project: describe product → useful questions → confirm → create.
- **Layout:** centred 680px conversation form; optional 300px brief summary aside on wide screens. Start: "What are you building?" multiline input + three example prompts (**not** auto-submitted). Subsequent turns: one useful question, 2–5 choices when the intake schema allows, custom answer, skip for optional, back/edit facts, progress = answered required fields (never fake percentages).
- **Components:** IntakeFlow engine (verified 4-stage: key→questions→stack→done), CMP-030 inputs, CMP-033 status badges, provider-error states.
- **Data/state:** confirmed facts vs inferred assumptions rendered **distinctly** (visual + text semantics); loading with cancel/retry; provider failure shown honestly with explicit demo/configuration option — never silently faked; draft text preserved across turns.
- **Interactions:** option buttons; free-text submit; skip; back/edit; finish → editable summary → "Create blueprint" → `confirm_intake` + pages + `writeSnapshot` **before** navigating to `/p/:projectId` (verified order in IntakeFlow).
- **Existing mapping:** `src/app/intake-flow/IntakeFlow.tsx` (INT-01, 475 ln) — reuse engine; fix undefined `--space-8`; max 12 suggested pages preserved (slice(0,12)); SpecFlow (535 ln) remains the /new continuation feeding Blueprint (pick-page → questions → spec → variants → done; approve chain `set_page_spec` → `approve_page_spec` → `instantiate_spec_skeleton` preserved).
- **Acceptance:** confirmed/inferred distinction testable in DOM; skip/back round-trip preserves data; provider-failure path never mutates state or fakes results; two different projects create two different persisted IDs.

## 5. SCR-004 — Blueprint mode (centre)

- **Purpose:** define and approve page structure; the page-spec surface.
- **Layout:** left page list (add/rename/delete/start-page via real commands); centre 720px document — page title, purpose, section rows (drag handle, role, purpose, disclosure, menu), element purpose + draft copy; right summary of requirements + unresolved assumptions.
- **Components:** CMP-026 (SpecPanel engine), CMP-033 StatusBadge (Draft/Approved from real `PageSpec.status`), CMP-038 ContextMenu, CMP-018 disclosures.
- **Visual hierarchy:** primary = per-page approve (separate from design approval); secondary = section/element editing; status indicators = spec version + FrameStatus.
- **Data/state:** empty (CTA to discovery), draft, editing, approved, invalid (field-level errors adjacent to inputs), error, stale (approved-spec changes surface revision + possibly stale candidates; never silently delete rendered nodes). Spec quality warnings (`assessSpecQuality`) rendered as advisory, not blocking.
- **Interactions:** inline edit with explicit save/cancel where needed; section move via drag **and** keyboard alternatives; `instantiate_spec_skeleton` via existing command with real coverage display; approve gated on `validatePageSpec` passing.
- **Existing mapping:** SpecPanel.tsx (INT-03) re-hosted — `dispatchOps`/baseSpecVersion guard preserved; FrameStatus machine (pending/generating/needs-approval/approved/spec-changed) surfaced verbatim; `BlueprintEditor.tsx` stays with SpecFlow (defer).
- **Acceptance:** draft/approved badge always visible; approve without valid spec impossible; spec-changed flip observable after editing an approved frame; stale candidates surfaced on approved-spec edit; keyboard-only section move possible.

## 6. SCR-005 — Design mode (centre)

- **Purpose:** canvas editing of the actual rendered page.
- **Layout:** canvas top bar (page name, viewport, zoom fit/100%, preview) + artboard + floating bottom toolbar (Select, Hand, Insert). Canvas is prioritized: 40px breathing, chrome recessive.
- **Components:** CMP-020/021/022/023, CMP-024.
- **Visual hierarchy:** the page is the hero; selection outline accent 1px; handles only for supported resize axes (**none today** — no decorative handles).
- **Data/state:** empty (skeleton + explicit "Generate from blueprint" only when backed), populated, selected, editing (double-click text → existing text editor), preview (overlays disabled, governance not), error, read-only banner.
- **Interactions:** click select / background deselect; Escape cancels edit then clears selection; zoom/pan with shared coordinate transform between canvas and overlays; device presets = viewport previews only, **no responsive-correctness claims**.
- **Existing mapping:** CanvasCard.tsx (WSL-03, renderer + selection preserved; heading-level render bug fixed as part of IMP tasks), CanvasCol.tsx (WSL-02 re-composed; ScreenTabs out), gestures.ts/pan.ts/resize.ts (reuse — never fork a second editor). Keyboard-operable canvas elements added (a11y A9).
- **Acceptance:** selection overlay is coordinate-consistent at 25% and 200% zoom (test); keyboard selection + activation possible; generated page styling isolated from chrome tokens (grep test); no placeholder when data exists.

## 7. SCR-006 — Review mode (centre)

- **Purpose:** evaluate generated candidates against baseline; explicit scoped approval.
- **Layout:** centre comparison — side-by-side when each candidate is readable, else horizontal strip or single candidate with thumbnail strip; shared zoom + viewport; candidate name + concise rationale + constraint-validation result.
- **Components:** CMP-043 (DecisionList evidence), CMP-042 CandidateTray, CMP-040 ScopeSheet, CMP-041 ImpactDiff.
- **Data/state:** no-candidates (empty state), comparison, scope (sheet open), stale (approval disabled; rebase/regenerate offered), approved (commit feedback; undo only where supported), rejected (no canonical mutation).
- **Interactions:** candidate selection **previews only** (never mutates revision); Approve opens scope sheet (element / page / project from actual scope schema) showing affected nodes (resolver), future inheritance, existing overrides, deterministic diff; stale candidates cannot be approved silently.
- **Existing mapping:** DecisionDock.tsx (WSP-05) reused; DecisionList.tsx (WSP-04) feeds evidence — all four contradiction fix actions preserved (`supersede_decision`, scoped `set_property` ×2, review); registry/resolver untouched.
- **Acceptance:** preview without revision change (test F-13); stale → approve disabled + rebase path; scope sheet shows resolver-computed affected count that matches `apply_candidate` result; reject leaves project rev unchanged.

## 8. SCR-007 — Rules surface

- **Purpose:** make approved constraints' scope, source, precedence, and impact understandable; searchable and inspectable.
- **Layout:** searchable central table (property, value, scope, source, affected count) or left list + detail; filters: page, scope, conflict.
- **Components:** CMP-016, CMP-038, detail disclosures.
- **Data/state:** empty ("Approve a shared design choice to reuse it on future pages"), list, filtered, detail (effective precedence: instance(3) > page(2) > global(1), ties seq desc then id asc — rendered, not merged), conflict (contradictions with fix actions), preview (isolated state before atomic approve).
- **Interactions:** edit only through supported commands; rule removal/revocation has **no command** — a tested domain command is designed (DEF-001 gating) or the control is hidden with an EmptyState explanation (DEC-005 `APPROVED`, 2026-12-04: unavailable controls are hidden, no fake or misleading controls); exceptions preserved unless explicitly changed; IDs shown in detail only, jargon-free defaults.
- **Existing mapping:** contradictions.ts + registry (data) exist; DecisionList fix actions reused; the entire surface is new UI (verified data-only).
- **Acceptance:** precedence chain rendered for a sampled rule matches resolver output; contradiction fix actions dispatch real commands; empty state copy present; search filters deterministically.

## 9. SCR-008 — Settings and recovery `/settings` + recovery screens

- **Purpose:** display actual provider configuration and persistence status; honest capabilities.
- **Layout:** provider config (key + endpoint, URL validation hint), model selection from actual config, storage explanation, keyboard preferences; theme preferences are omitted at launch (DEC-018 `APPROVED`, 2026-12-04: dark-only launch under `data-theme="quil-dark"` — no theme switcher is exposed until light mode exists), recovery screen content for `not-found`/`error` (error mapping of `PersistenceError` codes FUTURE_SCHEMA/CORRUPT_SNAPSHOT/STALE_BASE) with retry that actually reruns load, safe export **if available or omitted with explanation**.
- **Components:** CMP-030 inputs, CMP-046 confirmations, read-only banner pattern.
- **Data/state:** default, provider-error, save-error, recovering, read-only.
- **Interactions:** BYOK keys are **session-only** per DEC-010 (`APPROVED`, 2026-12-04): memory only, never plaintext in `localStorage`, cleared at session end, re-entry required each session; the UI must not present storage as persistent or "secure"; connection test only if implemented (it is not — omit, do not fake); read-only/unsaved-error persistent banner blocks mutation controls + dispatch, **not navigation**.
- **Existing mapping:** `src/pages/Settings.tsx` (PAG-03) — real form + `aria-live` status preserved; undefined `--space-8` fix; RecoveryScreen from Shell preserved (F-02).
- **Acceptance:** keys never appear in logs/screenshots/prompts (grep test); no control presented as functional when unimplemented (audit checklist per control); recovery retry actually re-runs load.

## 10. Screen-to-component matrix (summary)

| Screen | Components |
|---|---|
| SCR-001 | primitives, CMP-034 |
| SCR-002 | CMP-034, CMP-046, search input (CMP-030) |
| SCR-003 | IntakeFlow engine, SpecFlow, CMP-030, CMP-033 |
| SCR-004 | CMP-026, CMP-033, CMP-038, CMP-018 |
| SCR-005 | CMP-020, CMP-021, CMP-022, CMP-023, CMP-024 |
| SCR-006 | CMP-042, CMP-043, CMP-040, CMP-041 |
| SCR-007 | CMP-016, CMP-038 |
| SCR-008 | CMP-030, CMP-046, RecoveryScreen |

## 11. Navigation and transition map

```
/ ──► /new (Discovery) ──► /p/:projectId (Blueprint|Design|Review modes in place)
  └─► /projects ──► /p/:projectId
/p/:projectId ──► /settings (via header project menu) ──► back
RecoveryScreen (not-found/error) ──► /projects (explicit action only)
```

Mode transitions (Blueprint↔Design↔Review) preserve active page + valid selection; no route change; focus returns to the mode switch after transition (a11y). No transitions require fabricated progress.

## 12. Screen state matrix (required states per authority table — all implemented or explicitly DEFERRED)

| Screen | Required states (authority) | Deferred states |
|---|---|---|
| SCR-001 | desktop, mobile | – |
| SCR-002 | loading, empty, populated, no-results, error/retry | delete flow (DEC-009) |
| SCR-003 | initial, question, loading, error, cancelled, complete | – |
| SCR-004 | empty, draft, editing, approved, invalid, error, stale | – |
| SCR-005 | empty, populated, selected, editing, preview, error, read-only | responsive-correctness preview (DEF-008) |
| SCR-006 | no-candidates, comparison, scope, stale, approved, rejected | defer action (DEF-001) |
| SCR-007 | empty, list, filtered, detail, conflict, preview | rule revocation (DEF-001) |
| SCR-008 | default, provider-error, save-error, recovering, read-only | connection test (DEF-011), export (DEF-012) |

## 13. Acceptance criteria (Stage 4 gate)

1. Each SCR-* section above names purpose, layout, components, hierarchy, data/state, interactions, responsive behaviour, existing mapping, acceptance criteria — no field blank.
2. Every state in §12 has an implementation location and a test (TST-* in Stage 6) or a registered DEF-*/DEC-* blocker.
3. Screen-to-component matrix agrees with `json/component-inventory.json` and Stage 2 dispositions.
4. Capability-honesty audit per screen: every visible control maps to a real command or is labelled planned/unavailable (manual audit checklist appended to `PLAN-VALIDATION-REPORT.md`).

**Failure conditions / debugging:** a screen spec contradicts `WORKSPACE_SPEC.md` §2 responsibilities → the spec wins; register CNF and fix. A screen state cannot be produced by real data → mark DEFERRED with DEF-id; do not simulate. An agent cannot determine hierarchy from this document alone → the document is defective; fix the spec, not the implementation.

**Stage 4 completion status: planning `APPROVED` · implementation `NOT_STARTED`.**
