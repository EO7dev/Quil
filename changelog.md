# Changelog — Phase 6: Targeted Generation

## CONTRACT-EXTRACT-001 — Cross-layer product contract (2026-12-08)

Added the machine-extracted contract kit in `docs/contract/` (`QUIL_FUNCTIONALITY`, `QUIL_UI_PROPS`, `QUIL_UNRESOLVED`, `QUIL_RESOLVED` + curated `annotations/`). Every command payload, error code, state slice, bound and engine-barrel export is documented with evidence anchors into the code, and every UI surface with its props, dispatch sites (statically checked against the zod schemas) and needs. Deterministic generator (`scripts/contract/`, `npm run contract:generate`) and validator (`npm run contract:check`, S1–S7 incl. closed-world reconciliation) wired into CI; adversarial tests in `tests/contract/`. No product code changed. Findings: the Inspector duplicate action is broken at runtime (`batch` payload carries `baseRev`, rejected by the strict schema — U-006), the UI→engine boundary is runtime-only by design (6 cast-bypass sites — U-008), and `src/app/gestures.ts` is dead code (U-010).

## ENG-EXTRACT-001 — Engine layer extraction (2026-12-07)

Behaviour-preserving refactor: created `src/engine/`, a framework-free application layer. Moved (never copied) the command bus (`store.ts`), command ids, resolve, element ops, and the AI stack (`llm-transport.ts`, `byok.ts`, `provider-config.ts`, `verified-models.ts`) out of `src/app/`; added the persistence door (`engine/projects.ts`) and use cases (`create-project`, `intake-turn`, `page-spec`, `variants`). The UI now imports the engine barrel only — never `modules/`, `persistence/`, dexie or `applyCommand` — enforced by `tests/lint/layers.test.ts` (allowlist now empty) and ESLint boundary rules. No UI string, visual, dependency or lower-layer change. Full map: `docs/ARCHITECTURE.md`.


This file records where the implemented Phase 6 differs from the original plan in
`Quil Coding-Agent Prompt Pack (1).md`, and why. Contracts in `AGENTS.md` were not
weakened: candidates remain untrusted input, approvals still go through
`apply_candidate` on the single command bus, and nothing is committed without a
decision.

## Deltas from the planned design

| Planned | Built | Why |
| --- | --- | --- |
| Streaming candidates, rendered as each one validates | Batch validation of a bounded candidate list, then render | No network provider exists yet; the mock provider returns all candidates synchronously. The validation loop is the same one a streaming transport would call per candidate. |
| Model evaluation harness (>= 20 prompts per target across registry models, cost/latency/blind-pick report) | Not built | There are no registry models or API keys in the MVP. `targetDefs` + `validateCandidate` are the deterministic seam the harness would report on. |
| Candidates as free-form patches constrained by a per-target property allowlist | Candidates are component **instances** validated against a `ComponentDef` (`targetDefs`: `hero`, `button`) with allowlisted props, required props, per-property validators and hard constraints | "Valid by design": the model cannot express a shape outside the definition, so no arbitrary patch surface exists. |
| Variant cards were scheduled for a later workspace phase (U3) | Cards shipped with Phase 6's generation panel: definition summary, per-candidate Valid/Invalid chip, live miniature, rationale, stale banner | The panel had no other way to review candidates; deferring cards would have meant an untestable approve path. |
| Preview overlay: highest precedence, ephemeral, never persisted or undone | Implemented as `PreviewOverlay` fed by the active candidate; it reads committed state and never dispatches | Matches the contract. `App` mounts it above the canvas; selecting a card changes the overlay only. |
| Approve re-validates at apply time and records the decision with the picked scope | `apply_candidate` carries `componentDefId`; `applyCandidateIn` re-checks the definition (exists, matches the target kind, required props, allowlists, value validators, contrast) before recording each patch as an **instance-scoped decision** (`upsertDecision`) | Approvals are untrusted input until the bus validates them. Apply-time validation covers the definition and the element's strict prop schema; base props are never patched. |
| Deduplicate near-identical candidates | `dedupeCandidates` keys on `componentDefId:targetId:props` (prop order independent) and runs on every generate | Duplicate cards would offer the user the same choice twice; the mock provider is deterministic but a real provider can repeat itself. |

## Fixes found while implementing Phase 6

- **Contrast checks were silently passing.** `culori` v4 exports `wcagContrast`,
  not `contrast`; the old lookup returned `undefined` and the `try/catch` turned
  every ratio into `1`. `src/core/generation.ts` and
  `src/app/contrast-badge.tsx` now import `wcagContrast`, so the
  "black on black" mock candidate and the contrast badge report real numbers.
- **`apply_candidate` patched base props.** It now records an instance decision
  through the same `upsertDecision` path as a scoped inspector edit. Base props
  stay untouched, the overlay/resolver picks the value up, and replaying the same
  `candidateId` is still a no-op.
- **Optional props failed their own constraints.** `radius` and `fontWeight` are
  optional in `targetDefs`, but the finite-number checks treated a missing value
  as invalid. They now only run when the prop is present.

## Tooling

- `npm run lint` runs ESLint with module-boundary rules: `core/` cannot import
  `app/`, `modules/`, `persistence/`, React or storage; `modules/` cannot import
  `persistence/` or sibling modules; `persistence/` imports `core/` only.
  Unused-variable warnings are reported but do not fail the run.

## Generalization (post-Phase 6)

The hotel-specific demo was removed: `emptyProject()` is the start state,
`referenceProject()` is site-agnostic, and the former `Rooms` page is now `About`.
Hotel-only canvas/nav/global-change files were deleted in favour of the generic
`Canvas`, `App` page tabs and `ScopePicker`.

## Verification

- `npx tsc --noEmit` — clean.
- `npm run lint` — 0 errors, 60 unused-variable warnings.
- `npx vitest run --no-file-parallelism` — 23 files, 156 tests passing.
- `npx tsx scripts/bench2.ts` — incremental resolve p95 0.234–0.380 ms
  (budget < 10 ms); full cold resolve p95 3.3–19.1 ms depending on run
  (first run pays JIT warm-up).

---

# Stabilization pass (Nov 28, 2026)

Post-snapshot pass after the mid-rebuild state. The domain layer was left
byte-identical (verified with `git diff 752265e -- src/core src/modules
src/persistence`: empty); every change is UI-layer wiring plus tests.

## Fixes (all found and fixed in this pass, each with a test)

- **`src/app/index.tsx` rendered `<Shell/>` directly instead of the Router.**
  In the browser only the workspace existed — `/`, `/new`, `/projects`,
  `/settings` were unreachable, and Shell mounted with no project id. Now
  renders `<Router/>`; 5 routing tests cover every route plus the unknown-path
  fallback.
- **undo/redo were dead commands.** The `undo`/`redo` schemas are `strict()`
  with no `baseRev` field, so both call sites failed `INVALID_COMMAND` on every
  click. Removed `baseRev`; regression test asserts undo/redo round-trip, that
  the strict schema rejects a `baseRev`, and that a replayed command id is a
  no-op.
- **`Date.now()` ids collided in-process.** Two commands in the same
  millisecond produced equal ids, and the dedupe guard silently dropped the
  second (double-click lost). Replaced with `newCommandId`/`newId`, the helper
  that exists for exactly this (see `tests/app/command-id.test.ts`).
- **Token drift.** Components referenced tokens that do not exist
  (`--accent-ink`, `--text-70`, `--text-100`, `--text-xs`, `--surface-hover`,
  `--space-24`, `--space-10`, `--type-base`, `--type-sm`, `--shadow-2`,
  `--space-0-5`), so those styles silently no-op'd. All mapped to real tokens;
  `--border-1`, `--border-3`, `--shadow-1`, `--shadow-2`, `--popover-min`
  added to `src/ui/tokens.css`. Lint went from 11 errors to 0.
- **`Inspector` rendered a literal `<span …>` string as text** (a JSX typo in
  the (from decisions) label) — now real JSX.
- **`Env`: `localStorage` is not guaranteed.** `IntakeFlow` read it unguarded
  and `SpecFlow` did too; both crash in private-browsing and test environments.
  Centralized in `src/app/byok.ts`; the app now falls back to the mock provider.

## Wiring (the product loop, per the approved flow)

- `IntakeFlow` (`/new`): BYOK gate → round-1 questions through the intake
  orchestrator (`step`, with the app-side evidence/substring validation) →
  suggested page stack with add/edit/reorder/approve → project persisted via
  `add_page` + `confirm_intake` through the command bus → route to `/p/:id`.
- `SpecFlow` (AI rail): page picker → round-2 **page-scoped** questions →
  editable spec via `BlueprintEditor` → `set_page_spec` → `approve_page_spec`
  → `instantiate_spec_skeleton` (idempotent reconcile) → variants dock with
  the variant module's 3-candidate cap → `apply_candidate` records a scoped
  decision.
- Canvas renders the document through the resolver (no hardcoded demo
  screens); empty pages show a skeleton state.
- Keyboard shortcuts (V/H/Z/Shift+Z, `/` inserts); TopBar shows the real
  persistence status from `store.onSaveStatus()`; Projects lists real
  `listProjects()` data; zoom drives the artboard scale.

## Verification (this pass)

- `npm run typecheck` — clean.
- `npm run lint` — 0 errors (35 unused-variable warnings remain in orphaned
  UI components; warnings do not fail the run).
- `npm test` — 33 files, 352 tests passing (339 at baseline + 13 new UI smoke
  tests in `tests/ui/workspace.test.tsx`).
- `npm run bench` — set_property on the 2,000-element fixture, 500 iterations:
  no-validation p50 1.199 ms / p95 3.700 ms; with-validation p50 34.0 ms /
  p95 62.5 ms. ~3x PERF.md's recorded 1.161 ms; core is unchanged, so this is
  machine variance — **not verified as PASS on this machine.**
- `npx vite build` — builds in ~15 s (680 kB / 207 kB gzipped).
- Dev server boots; every route serves.

## Known gaps carried forward

- SpecReview / DiffCard / command palette: not built (MVP_distill_plan defers
  the palette; SpecReview/DiffCard were listed in the ledger but not built).
- Project rename has no command (`rename_page` exists; no project rename), so
  TopBar shows the name read-only. Adding one is a core schema change →
  stop-and-ask per AGENTS.md.
- IntakeQ round-2 per-page sessions live in component state, not the store;
  answers do commit via the page-scoped command.
- Multi-tab read-only banner: `isLeader()` exists in the store but no UI reads
  it yet.
- Tests do not cover the AI rail's BYOK path (no real provider available).

---

# Stabilization pass 2 (Dec 1–2, 2026): the three remaining logic gaps

The workspace UI, the variant trail and contradiction detection were completed
and wired; three gaps still touched logic rather than presentation. All three
are fixed and covered by adversarial tests.

## 1. `remove-rule` had no command to dispatch

A rule could be superseded only implicitly, by approving a different value for
the same property. There was no way to *remove* a rule — the contradiction
detector offered a "Remove this rule" fix with nothing to dispatch it.

- New command `supersede_decision` (`src/core/commands.ts`), reducer
  `applySupersedeDecisionIn` (`src/core/apply.ts`): the rule stops applying and
  the elements it governed fall back to the next scope down, decided by the
  resolver. History is never deleted — the record stays with status
  `superseded`. Idempotent.
- `DecisionList` now renders each contradiction's fix as an actionable button:
  `remove-rule` → `supersede_decision`; `make-exception` → the losing rule's
  value pinned to the element; `adopt-rule` → the element's own value aligned
  with the governing rule; `review` → the Spec tab.

## 2. Frame status could not be persisted

`storedSpecSectionSchema` had the five statuses, but no command could set them
and `sectionPatchSchema` had no `status` field — so `generating`,
`needs-approval` and `spec-changed` could never appear.

- `status` added to the section patch; the spec-edit reducer now flips an
  **approved** frame to `spec-changed` when its content is edited (the old
  frame stays until a replacement is approved), while an explicit status patch
  is honoured as-is.
- The generation flow sets the frame's status: `generating` while the provider
  is working, `needs-approval` when candidates are waiting, `approved` when one
  is accepted.
- New frames default to `pending` (the provider shape has no status, so the
  op sets it).

## 3. Snapshot provenance — the checksum was not FNV-1a

`checksum()` multiplied with `hash * 0x01000193` — a float multiply that loses
32-bit precision — instead of `Math.imul(...)`. Every writer that implemented
the documented FNV-1a computed a different value, so **every record written by
another tool was rejected as "corrupt"**, including hand-written fixtures and
backup restores. (This was the long-standing "externally-written snapshots fail
to load" issue: the data was never wrong, the two sides simply hashed
differently.)

- The canonical FNV-1a is now used; snapshots written by older builds are still
  accepted (both forms verify), so no existing project becomes unreadable.
- The serializer emitted live objects (`intakeStatus` and the `pageIntake`
  values hold Maps), so JSON turned them into `{}` — the checksum was computed
  over a string no other writer could reproduce, and the record did not
  round-trip. The serializer is now canonical and JSON-safe, and the
  deserializer rebuilds maps from entries, objects, or Maps.
- `serializeProjectState` / `deserializeProjectState` are exported so a backup
  or import tool can write a record the loader accepts.
- The "corrupt snapshot" error now carries its cause instead of being opaque.

## Also found and fixed

- `record_candidate` had **no reducer case**: an earlier patch aborted before
  writing, so the variant trail was never recorded and every trail write would
  have failed with `INVALID_COMMAND`. Both trail and supersede reducers are now
  present and exercised.
- A new frame created through `add_section` had no status at all (the stored
  schema's default never ran, because the push bypasses it).

## Verification (real exit codes)

- `npm run typecheck` — exit 0, 0 errors.
- `npm run lint` — exit 0, 0 errors.
- `npm test` — exit 0, **403 tests across 42 files** (up from 387/38).
- New adversarial tests: `tests/decisions/supersede.test.ts`,
  `tests/decisions/contradiction-fixes.test.ts`, `tests/specs/frame-status.test.ts`,
  `tests/spec-ops-frames.test.ts`, `tests/persistence/provenance.test.ts`.
