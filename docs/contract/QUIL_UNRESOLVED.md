# QUIL_UNRESOLVED

> Generated. Open issues only; closing an issue moves it to [QUIL_RESOLVED](./QUIL_RESOLVED.md). `contractVersion` 1.0.0 · `sourceCommit` 1fe308c22b8d4edd05c525ffd73116c2b78c4c5d

| ID | Type | Severity | Owner | Status | Title | Acceptance |
|---|---|---|---|---|---|---|
| U-002 | DRIFT | minor | logic | open | D10: docs/ARCHITECTURE.md engine API table lags the barrel | contract:check rule D10: table lists every non-type barrel export. |
| U-003 | GAP-UI | info | ui | open | D11: capabilities and surfaces with no engine-side link | contract:check rule D11: every FN-STATE/FN-LIM id and every UI id has a consumer or appears here. |
| U-004 | GAP-UI | info | ui | open | D2: command types never dispatched from the UI | contract:check rule D2: every FN-CMD id has ≥1 consumer or is listed here. |
| U-005 | GAP-UI | info | both | open | D6: engine barrel exports with no UI consumer | contract:check rule D6: every FN id has a consumer or appears here. |
| U-006 | MISMATCH | major | both | open | D4: dispatch payload does not match the zod schema | tests/commands.test.ts gains a case: batch {baseRev} parses and applies; contract:check rule D4 reports zero missing/unknown-key dispatch sites. |
| U-008 | UNTYPED-BOUNDARY | major | logic | open | D5: UI→engine boundary is runtime-only (as never casts at dispatch) | contract:check rule D5: zero cast-bypass dispatch sites, or the issue is agreed with a dated plan. |
| U-009 | DEBT | minor | ui | open | tests/ui/phase6-responsive.test.tsx is order-dependent (observed once in a full vitest run) | 10 consecutive full `npx vitest run` executions pass with zero failures. |
| U-010 | DEBT | minor | ui | open | src/app/gestures.ts is dead code — no module imports it | contract:check rule: UI-root-gestures-helpers entry disappears (deleted) or gains a real importer in the UI graph. |

### U-002 — D10: docs/ARCHITECTURE.md engine API table lags the barrel

docs/ARCHITECTURE.md §'Engine public API' predates the barrel's final shape: type-only exports are not listed and some value exports (createWorkspaceStore, createIntakeStore, deleteProject, persistNewProject, getPersistedProviderPrefs, getStoredProviderConfig, setStoredProviderConfig, getStoredByokKey, resolveIntakeProviderOrDemo, insertableKinds, defaultPropsFor, newId, GENERATION_TIMEOUT_MS, approveCandidate) are missing from the table. Code is the source of truth; the doc lags.

Options:
- Update the table — docs churn each barrel change
- Generate the table from the barrel — one-time change to the doc workflow

Recommended: Update the table; consider generating it in a follow-up.

Acceptance: contract:check rule D10: table lists every non-type barrel export.

Status: `open` · Source: `auto`

### U-003 — D11: capabilities and surfaces with no engine-side link

State slices / bounds constants no selector reads: FN-LIM-maxBatchSize, FN-LIM-maxBriefLength, FN-LIM-maxCandidatePatches, FN-LIM-maxCandidateTrail, FN-LIM-maxDecisions, FN-LIM-maxDepth, FN-LIM-maxFactAnswer, FN-LIM-maxFacts, FN-LIM-maxFactsPerTurn, FN-LIM-maxHistory, FN-LIM-maxIntakeAnswers, FN-LIM-maxNameLength, FN-LIM-maxNodesPerPage, FN-LIM-maxPages, FN-LIM-maxPageTurns, FN-LIM-maxProjectTurns, FN-LIM-maxSeenIds, FN-LIM-maxSeenTurnIds, FN-LIM-maxSpecElementsPerSection, FN-LIM-maxSpecOpsPerCommand, FN-LIM-maxSpecSections, FN-LIM-maxTextLength, FN-LIM-maxTurnRecords, FN-LIM-maxTurnText, FN-STATE-assets, FN-STATE-brief, FN-STATE-candidateTrail, FN-STATE-decisions, FN-STATE-facts, FN-STATE-intake, FN-STATE-intakeAnswers, FN-STATE-intakeRev, FN-STATE-intakeStatus, FN-STATE-name, FN-STATE-nextDecisionSeq, FN-STATE-nextFactSeq, FN-STATE-nodes, FN-STATE-pageIntake, FN-STATE-pages, FN-STATE-pageSpecs, FN-STATE-projectId, FN-STATE-redoStack, FN-STATE-rev, FN-STATE-schemaVersion, FN-STATE-seenCandidateIds, FN-STATE-seenCommandIds, FN-STATE-seenTurnIds, FN-STATE-startingPageId, FN-STATE-turnRecords, FN-STATE-undoStack. Presentational or wrapper surfaces with no needs: UI-pages-Landing, UI-workspace-BlueprintEditor, UI-workspace-DecisionDock, UI-workspace-Lock, UI-workspace-QuestionCard, UI-workspace-RecoveryScreen, UI-workspace-ScreenTabs, UI-workspace-SitemapBoard, UI-workspace-StaleBanner, UI-workspace-ZoomRow.

Options:
- Classify as internal / presentational — documents reality
- Expose to UI if a feature needs it — feature work

Recommended: Classify in the annotation files (uiAccess for state; presentational surfaces need no capability).

Acceptance: contract:check rule D11: every FN-STATE/FN-LIM id and every UI id has a consumer or appears here.

Status: `open` · Source: `auto`

### U-004 — D2: command types never dispatched from the UI

These schema-union members have no dispatch site in src/app or src/pages: add_section, apply_candidate, apply_intake_update, confirm_intake, copy_design, edit_intake_fact, register_image, set_brief, set_intake_answer, set_intake_slot, set_typography. Of these, engine use cases dispatch (engine-internal): add_section, apply_candidate, confirm_intake, register_image, set_intake_slot.

Options:
- Keep as engine-internal / reserved — no UI work now, dead schema surface remains
- Add a UI affordance — only worth it for user-facing commands

Recommended: Classify each: engine-internal (fine) vs user-facing (GAP-UI for the UI owner).

Acceptance: contract:check rule D2: every FN-CMD id has ≥1 consumer or is listed here.

Status: `open` · Source: `auto`

### U-005 — D6: engine barrel exports with no UI consumer

Exports (or grouped entries) nothing in src/app / src/pages consumes: FN-QRY-createIntakeStore, FN-UC-AuthError, FN-UC-blueprints, FN-UC-designContext, FN-UC-discardGeneration, FN-UC-exportPackage, FN-UC-exportReadiness, FN-UC-GENERATION_TIMEOUT_MS, FN-UC-GenerationFailure, FN-UC-importImage, FN-UC-PersistenceError, FN-UC-restrictVariation, FN-UC-retryGeneration, FN-UC-runGeneration, FN-UC-SyncError, FN-UC-templates, FN-UC-typography, FN-UC-typographyConflicts, FN-UC-variationChoices.

Options:
- Remove from the barrel — smaller public API; breaks future planned use
- Keep as contract-approved API — docs must say why

Recommended: Keep only contract-approved exports; annotate each in the reconciliation notes.

Acceptance: contract:check rule D6: every FN id has a consumer or appears here.

Status: `open` · Source: `auto`

### U-006 — D4: dispatch payload does not match the zod schema

VERIFIED AT RUNTIME: designCommandSchema.safeParse({type:'batch', commandId, baseRev, commands:[…]}) fails with "Unrecognized key(s) in object: 'baseRev'" — batchCommandSchema is .strict() and has no baseRev key. The Inspector duplicate action (src/app/workspace/Inspector.tsx:543) sends baseRev, so every duplicate click returns INVALID_COMMAND and applies nothing. Note the dispatcher's STALE_BASE guard runs after schema parsing, so dropping baseRev is safe only if the batch is rebuilt from fresh state — recommend adding baseRev to batchCommandSchema (and leaf schemas already accept it) OR removing it from the payload; either is a contract change that both owners approve.

Options:
- Add baseRev to batchCommandSchema (and apply the dispatcher's STALE_BASE guard to batch) — keeps concurrency protection for multi-part edits; schema change, both owners approve
- Drop baseRev from the Inspector payload — one-line UI fix, but batch loses its concurrency guard (state could move between build and apply)

Recommended: Add baseRev to batchCommandSchema — batch is exactly the case where a stale base is dangerous, and the dispatcher already implements the guard.

Acceptance: tests/commands.test.ts gains a case: batch {baseRev} parses and applies; contract:check rule D4 reports zero missing/unknown-key dispatch sites.

Status: `open` · Source: `auto`

### U-008 — D5: UI→engine boundary is runtime-only (as never casts at dispatch)

QuilStore.dispatch(command: unknown) (src/engine/store.ts:164) accepts untyped input, and the UI builds payloads inline with `as never` casts. Mechanical counts: 42 dispatch call lines across 16 files in src/app + src/pages; 6 dispatch sites cast the whole payload at the boundary (cast-bypass); 50 `as never` occurrences overall (most on commandId: `newCommandId('x') as never`). The boundary is therefore checked only at runtime — zod rejects bad payloads with INVALID_COMMAND. Recommendation (NOT implemented in this task, per non-goals): typed command builders exported from the engine barrel (e.g. engine.cmd.setProperty({…}) returning a validated Command), which also fixes the D4 mismatch (U-006) class permanently.

Options:
- Typed builders exported from engine (e.g. engine.cmd.setProperty(...)) — best safety; contract change; touches many call sites
- Overload dispatch with a Command union type — smaller change; UI still hand-builds payloads
- Keep runtime-only validation — no work; errors surface only at dispatch time

Recommended: Typed command builders in engine (contract change first).

Acceptance: contract:check rule D5: zero cast-bypass dispatch sites, or the issue is agreed with a dated plan.

Status: `open` · Source: `auto`

### U-009 — tests/ui/phase6-responsive.test.tsx is order-dependent (observed once in a full vitest run)

Full-suite run 1 failed 'overlay surfaces (S2) › the left drawer is elevated with a border and 240px default width' (expected null, got the left-overlay div); the same test passed in isolation twice and in full-suite run 2 (745/745). Suspected worker-state pollution (matchMedia / overflow stubs or module-scope viewport state leaking from another test file). Recorded during CONTRACT-EXTRACT-001 baseline; not fixed here (task changes no product or test code).

Options:
- Reset matchMedia / overflow stubs in the test's beforeEach — small test-only change
- Run the file in its own vitest worker (config change) — masks the leak instead of fixing it

Recommended: Reset the browser-API stubs in beforeEach; add a repeat-run guard in CI (vitest --sequence.sequential once a week) to catch regressions.

Acceptance: 10 consecutive full `npx vitest run` executions pass with zero failures.

Status: `open` · Source: `curated`

### U-010 — src/app/gestures.ts is dead code — no module imports it

gestures.ts dispatches set_property from pointer handlers and is listed as UI-owned in docs/ARCHITECTURE.md §'Old → new path map', but no file in src/ imports it (grep over src/**/*.{ts,tsx} finds no importer). Its dispatch sites are contract-tracked via the UI-root-gestures-helpers pseudo-surface. Either re-wire it into the canvas interaction path or delete it.

Options:
- Delete the module — smallest; git history keeps it recoverable
- Re-wire into CanvasCol gesture handling — only if the gesture behaviour is still wanted

Recommended: Confirm with the UI owner whether gesture-driven commit is still the design; if not, delete.

Acceptance: contract:check rule: UI-root-gestures-helpers entry disappears (deleted) or gains a real importer in the UI graph.

Status: `open` · Source: `curated`


