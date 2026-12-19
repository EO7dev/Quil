# QUIL_FUNCTIONALITY

> Generated from code. Do not hand-edit: change the code or the annotation, then `npm run contract:generate`. `contractVersion` 1.0.0 · `sourceCommit` 88402c14e0c606f6547d607ed03e8e37aa687c0e · `engineApiHash` e85a8c740370…

## If you are the UI engineer, start here

This is what the engine can do, how to call it, and what states and errors you must render.

- Pick your surface in [QUIL_UI_PROPS](./QUIL_UI_PROPS.md) and follow its `needs[]` to the entries here.
- `status: planned` items live in their own block at the bottom — they do **not** exist yet.
- Found a gap? Add it to `annotations/reconciliation.json` (see [README](./README.md)).

## Open GAP-UI issues (3)

| Issue | Severity | Title |
|---|---|---|
| U-003 | info | D11: capabilities and surfaces with no engine-side link |
| U-004 | info | D2: command types never dispatched from the UI |
| U-005 | info | D6: engine barrel exports with no UI consumer |

## decisions-and-scope

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-CMD-apply_candidate | command | Dispatch the apply_candidate command | implemented | — | Promote an AI-proposed variant into approved decisions at an explicit scope (instance/page/global) — the only proposal-to-constraint path. | src/core/commands.ts:131-153 |
| FN-CMD-record_candidate | command | Dispatch the record_candidate command | implemented | UI-intake-flow-SpecFlow, UI-workspace-GeneratePanel, UI-workspace-ReviewBoard | Record an AI proposal on the candidate trail without touching the document (preview/reject). | src/core/commands.ts:154-170 |
| FN-CMD-supersede_decision | command | Dispatch the supersede_decision command | implemented | UI-workspace-DecisionList, UI-workspace-RulesSurface | Explicitly retire an approved rule, keeping history. | src/core/commands.ts:171-179 |

## document-editing

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-CMD-add_element | command | Dispatch the add_element command | implemented | — | Insert a new element into an existing container. | src/core/commands.ts:88-99 |
| FN-CMD-add_section | command | Dispatch the add_section command | implemented | — | Insert a new section (a top-level container on a page). | src/core/commands.ts:100-110 |
| FN-CMD-batch | command | Dispatch the batch command | implemented | UI-intake-flow-SpecFlow, UI-workspace-CopyTools | Apply several leaf commands as one atomic, undoable step (multi-part edits like duplicate). | src/core/commands.ts:435-442 |
| FN-CMD-copy_design | command | Dispatch the copy_design command | implemented | UI-workspace-PageCopy | Duplicate a page or section with independent nodes and scoped exceptions. | src/core/commands.ts:394-399 |
| FN-CMD-move_element | command | Dispatch the move_element command | implemented | UI-workspace-LayersPanel | Reparent or reorder an element within its page (drag in Layers). | src/core/commands.ts:120-130 |
| FN-CMD-register_image | command | Dispatch the register_image command | implemented | — | Reference verified image bytes in this project. | src/core/commands.ts:400-406 |
| FN-CMD-remove_element | command | Dispatch the remove_element command | implemented | UI-workspace-Inspector | Delete an element; dependent decisions become orphaned but stay in history. | src/core/commands.ts:111-119 |
| FN-CMD-set_property | command | Dispatch the set_property command | implemented | UI-workspace-DecisionList, UI-workspace-InlineEdit, UI-workspace-Inspector, UI-workspace-RulesSurface | Change one property of one element — the most common edit (inspector fields, canvas gestures, approved AI values all end here). | src/core/commands.ts:75-87 |
| FN-CMD-set_typography | command | Dispatch the set_typography command | implemented | — | Style selected text or clear an override while retaining broader rules. | src/core/commands.ts:386-393 |
| FN-QRY-defaultPropsFor | query | engine.defaultPropsFor | implemented | UI-workspace-ToolStrip | Default props for an element kind; insert flows pre-fill them. | src/engine/index.ts:18-18 |
| FN-QRY-insertableKinds | query | engine.insertableKinds | implemented | UI-intake-flow-SpecPanel, UI-workspace-ToolStrip | Which element kinds may be inserted; insert affordances enable and disable from this. | src/engine/index.ts:18-18 |
| FN-QRY-insertParent | query | engine.insertParent | implemented | UI-workspace-ToolStrip | Compute the insert-parent target for a new element (typed factory for tree edits). | src/engine/index.ts:18-18 |

## errors

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-ERR-BATCH_FAILED | error-catalog | CommandErrorCode BATCH_FAILED | implemented | — | A multi-part change failed, so none of its parts were applied. | src/core/commands.ts:36-64 |
| FN-ERR-BLOCKED | error-catalog | CommandErrorCode BLOCKED | implemented | — | This project is not in an editable state right now. | src/core/commands.ts:36-64 |
| FN-ERR-BOUNDS_EXCEEDED | error-catalog | CommandErrorCode BOUNDS_EXCEEDED | implemented | — | A project limit was reached (pages, history depth or spec size). | src/core/commands.ts:36-64 |
| FN-ERR-CANDIDATE_INVALID | error-catalog | CommandErrorCode CANDIDATE_INVALID | implemented | — | This proposal is incomplete and cannot be applied. | src/core/commands.ts:36-64 |
| FN-ERR-CONFLICT_NEEDS_CONFIRMATION | error-catalog | CommandErrorCode CONFLICT_NEEDS_CONFIRMATION | implemented | — | Applying this would orphan approved decisions on removed elements. | src/core/commands.ts:36-64 |
| FN-ERR-CROSS_PAGE_MOVE | error-catalog | CommandErrorCode CROSS_PAGE_MOVE | implemented | — | Layers can only be reordered within their own page. | src/core/commands.ts:36-64 |
| FN-ERR-CYCLE | error-catalog | CommandErrorCode CYCLE | implemented | — | That move would place an element inside itself. | src/core/commands.ts:36-64 |
| FN-ERR-DECISION_CONFLICT | error-catalog | CommandErrorCode DECISION_CONFLICT | implemented | — | This conflicts with an approved rule at the same scope. | src/core/commands.ts:36-64 |
| FN-ERR-DECISION_DUPLICATE | error-catalog | CommandErrorCode DECISION_DUPLICATE | implemented | — | An approved rule with exactly these settings already exists. | src/core/commands.ts:36-64 |
| FN-ERR-DECISION_TARGET_UNKNOWN | error-catalog | CommandErrorCode DECISION_TARGET_UNKNOWN | implemented | — | The rule points at an element that no longer exists. | src/core/commands.ts:36-64 |
| FN-ERR-DECISION_ZERO_MATCH | error-catalog | CommandErrorCode DECISION_ZERO_MATCH | implemented | — | The rule matched no elements on this page. | src/core/commands.ts:36-64 |
| FN-ERR-DUPLICATE_ID | error-catalog | CommandErrorCode DUPLICATE_ID | implemented | — | That element id already exists in the project. | src/core/commands.ts:36-64 |
| FN-ERR-EMPTY_HISTORY | error-catalog | CommandErrorCode EMPTY_HISTORY | implemented | — | There is nothing to undo yet. | src/core/commands.ts:36-64 |
| FN-ERR-EMPTY_REDO | error-catalog | CommandErrorCode EMPTY_REDO | implemented | — | There is nothing to redo. | src/core/commands.ts:36-64 |
| FN-ERR-INVALID_COMMAND | error-catalog | CommandErrorCode INVALID_COMMAND | implemented | — | That action was built with an invalid request. | src/core/commands.ts:36-64 |
| FN-ERR-INVARIANT_VIOLATION | error-catalog | CommandErrorCode INVARIANT_VIOLATION | implemented | — | The change would break a structural rule of the document. | src/core/commands.ts:36-64 |
| FN-ERR-PARENT_LEAF | error-catalog | CommandErrorCode PARENT_LEAF | implemented | — | Elements cannot be nested inside that kind of element. | src/core/commands.ts:36-64 |
| FN-ERR-PARENT_MISSING | error-catalog | CommandErrorCode PARENT_MISSING | implemented | — | The container this element was added to no longer exists. | src/core/commands.ts:36-64 |
| FN-ERR-PROPERTY_INVALID | error-catalog | CommandErrorCode PROPERTY_INVALID | implemented | — | The value entered is not valid for this property. | src/core/commands.ts:36-64 |
| FN-ERR-PROPERTY_UNKNOWN | error-catalog | CommandErrorCode PROPERTY_UNKNOWN | implemented | — | That property is not part of this element type. | src/core/commands.ts:36-64 |
| FN-ERR-READ_ONLY | error-catalog | CommandErrorCode READ_ONLY | implemented | — | Another tab is editing this project, so this view is read-only. | src/core/commands.ts:36-64 |
| FN-ERR-SPEC_OP_FAILED | error-catalog | CommandErrorCode SPEC_OP_FAILED | implemented | — | The blueprint edit breaks a structural rule (header first, footer last, unique sections). | src/core/commands.ts:36-64 |
| FN-ERR-STALE_BASE | error-catalog | CommandErrorCode STALE_BASE | implemented | — | The change was built against a version that is no longer current. | src/core/commands.ts:36-64 |
| FN-ERR-STALE_SPEC | error-catalog | CommandErrorCode STALE_SPEC | implemented | — | The blueprint changed while this edit was being made. | src/core/commands.ts:36-64 |
| FN-ERR-TARGET_MISSING | error-catalog | CommandErrorCode TARGET_MISSING | implemented | — | The element this action pointed at no longer exists. | src/core/commands.ts:36-64 |
| FN-EVT-apply-error-surface | event | Apply-result error surfacing (apply-messages table + controller.commandError) | implemented | UI-intake-flow-IntakeFlow, UI-intake-flow-SpecFlow, UI-intake-flow-SpecPanel, UI-workspace-ActivityStrip, UI-workspace-EMPTY_PREVIEW, UI-workspace-GeneratePanel, UI-workspace-IDLE_REQUEST, UI-workspace-Inspector, UI-workspace-ReviewBoard, UI-workspace-RulesSurface, UI-workspace-ScopeSheet, UI-workspace-WorkspaceControllerProvider | Every command failure surfaces as a specific, visible message (never silent, never a raw internal string). | src/app/workspace/apply-messages.ts:1-174 |

## history

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-CMD-redo | command | Dispatch the redo command | implemented | UI-workspace-Shell | Re-apply the most recently undone command. | src/core/commands.ts:187-193 |
| FN-CMD-undo | command | Dispatch the undo command | implemented | UI-workspace-Shell | Step back one committed command. | src/core/commands.ts:180-186 |

## intake

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-CMD-apply_intake_update | command | Dispatch the apply_intake_update command | implemented | — | Apply the answers/slots/facts from one intake turn as a batch. | src/core/commands.ts:213-269 |
| FN-CMD-confirm_intake | command | Dispatch the confirm_intake command | implemented | — | Confirm the extracted intake for a project or page scope, locking it for generation. | src/core/commands.ts:292-300 |
| FN-CMD-edit_intake_fact | command | Dispatch the edit_intake_fact command | implemented | UI-workspace-TypeTools | Correct one extracted intake fact, keeping version history (v4). | src/core/commands.ts:281-291 |
| FN-CMD-set_brief | command | Dispatch the set_brief command | implemented | — | Set the project brief that feeds generation context. | src/core/commands.ts:194-202 |
| FN-CMD-set_intake_answer | command | Dispatch the set_intake_answer command | implemented | — | Answer one intake question (legacy v3 flat answers store). | src/core/commands.ts:203-212 |
| FN-CMD-set_intake_slot | command | Dispatch the set_intake_slot command | implemented | — | Set one page-intake slot value (v4). | src/core/commands.ts:270-280 |

## limits

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-LIM-maxBatchSize | limit | bounds.maxBatchSize | implemented | — | Hard cap the UI honours in validation and counters: maxBatchSize = 100. | src/core/state.ts:162-187 |
| FN-LIM-maxBriefLength | limit | bounds.maxBriefLength | implemented | — | Hard cap the UI honours in validation and counters: maxBriefLength = 5000. | src/core/state.ts:162-187 |
| FN-LIM-maxCandidatePatches | limit | bounds.maxCandidatePatches | implemented | — | Hard cap the UI honours in validation and counters: maxCandidatePatches = 20. | src/core/state.ts:162-187 |
| FN-LIM-maxCandidateTrail | limit | bounds.maxCandidateTrail | implemented | — | Hard cap the UI honours in validation and counters: maxCandidateTrail = 200. | src/core/state.ts:162-187 |
| FN-LIM-maxDecisions | limit | bounds.maxDecisions | implemented | — | Hard cap the UI honours in validation and counters: maxDecisions = 10000. | src/core/state.ts:162-187 |
| FN-LIM-maxDepth | limit | bounds.maxDepth | implemented | — | Hard cap the UI honours in validation and counters: maxDepth = 32. | src/core/state.ts:162-187 |
| FN-LIM-maxFactAnswer | limit | bounds.maxFactAnswer | implemented | — | Hard cap the UI honours in validation and counters: maxFactAnswer = 500. | src/core/state.ts:162-187 |
| FN-LIM-maxFacts | limit | bounds.maxFacts | implemented | — | Hard cap the UI honours in validation and counters: maxFacts = 40. | src/core/state.ts:162-187 |
| FN-LIM-maxFactsPerTurn | limit | bounds.maxFactsPerTurn | implemented | — | Hard cap the UI honours in validation and counters: maxFactsPerTurn = 6. | src/core/state.ts:162-187 |
| FN-LIM-maxHistory | limit | bounds.maxHistory | implemented | — | Hard cap the UI honours in validation and counters: maxHistory = 200. | src/core/state.ts:162-187 |
| FN-LIM-maxIntakeAnswers | limit | bounds.maxIntakeAnswers | implemented | — | Hard cap the UI honours in validation and counters: maxIntakeAnswers = 50. | src/core/state.ts:162-187 |
| FN-LIM-maxNameLength | limit | bounds.maxNameLength | implemented | — | Hard cap the UI honours in validation and counters: maxNameLength = 100. | src/core/state.ts:162-187 |
| FN-LIM-maxNodesPerPage | limit | bounds.maxNodesPerPage | implemented | — | Hard cap the UI honours in validation and counters: maxNodesPerPage = 5000. | src/core/state.ts:162-187 |
| FN-LIM-maxPages | limit | bounds.maxPages | implemented | — | Hard cap the UI honours in validation and counters: maxPages = 50. | src/core/state.ts:162-187 |
| FN-LIM-maxPageTurns | limit | bounds.maxPageTurns | implemented | — | Hard cap the UI honours in validation and counters: maxPageTurns = 8. | src/core/state.ts:162-187 |
| FN-LIM-maxProjectTurns | limit | bounds.maxProjectTurns | implemented | — | Hard cap the UI honours in validation and counters: maxProjectTurns = 15. | src/core/state.ts:162-187 |
| FN-LIM-maxSeenIds | limit | bounds.maxSeenIds | implemented | — | Hard cap the UI honours in validation and counters: maxSeenIds = 1024. | src/core/state.ts:162-187 |
| FN-LIM-maxSeenTurnIds | limit | bounds.maxSeenTurnIds | implemented | — | Hard cap the UI honours in validation and counters: maxSeenTurnIds = 1024. | src/core/state.ts:162-187 |
| FN-LIM-maxSpecElementsPerSection | limit | bounds.maxSpecElementsPerSection | implemented | — | Hard cap the UI honours in validation and counters: maxSpecElementsPerSection = 20. | src/core/state.ts:162-187 |
| FN-LIM-maxSpecOpsPerCommand | limit | bounds.maxSpecOpsPerCommand | implemented | — | Hard cap the UI honours in validation and counters: maxSpecOpsPerCommand = 20. | src/core/state.ts:162-187 |
| FN-LIM-maxSpecSections | limit | bounds.maxSpecSections | implemented | — | Hard cap the UI honours in validation and counters: maxSpecSections = 20. | src/core/state.ts:162-187 |
| FN-LIM-maxTextLength | limit | bounds.maxTextLength | implemented | — | Hard cap the UI honours in validation and counters: maxTextLength = 10000. | src/core/state.ts:162-187 |
| FN-LIM-maxTurnRecords | limit | bounds.maxTurnRecords | implemented | — | Hard cap the UI honours in validation and counters: maxTurnRecords = 50. | src/core/state.ts:162-187 |
| FN-LIM-maxTurnText | limit | bounds.maxTurnText | implemented | — | Hard cap the UI honours in validation and counters: maxTurnText = 2000. | src/core/state.ts:162-187 |

## page-specs

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-CMD-add_page | command | Dispatch the add_page command | implemented | UI-workspace-LeftNav | Create a new page in the project. | src/core/commands.ts:323-332 |
| FN-CMD-approve_page_spec | command | Dispatch the approve_page_spec command | implemented | UI-intake-flow-SpecPanel | Approve a page-spec revision, enabling skeleton instantiation. | src/core/commands.ts:313-322 |
| FN-CMD-edit_page_spec | command | Dispatch the edit_page_spec command | implemented | UI-intake-flow-SpecPanel | Apply a bounded op list to an existing page spec (at most 20 ops, baseSpecVersion guard, explicit orphan confirmation). | src/core/commands.ts:301-312 |
| FN-CMD-instantiate_spec_skeleton | command | Dispatch the instantiate_spec_skeleton command | implemented | UI-intake-flow-SpecPanel, UI-workspace-CanvasCol | Create the document skeleton (sections/frames) demanded by an approved page spec. | src/core/commands.ts:371-380 |
| FN-CMD-remove_page | command | Dispatch the remove_page command | implemented | UI-workspace-LeftNav | Delete a page; orphaned approved decisions require explicit confirmation. | src/core/commands.ts:333-341 |
| FN-CMD-rename_page | command | Dispatch the rename_page command | implemented | UI-workspace-LeftNav | Rename a page. | src/core/commands.ts:342-351 |
| FN-CMD-set_page_spec | command | Dispatch the set_page_spec command | implemented | UI-intake-flow-SpecPanel | Replace the page spec (what a page must contain) for one page. | src/core/commands.ts:361-370 |
| FN-CMD-set_starting_page | command | Dispatch the set_starting_page command | implemented | UI-workspace-LeftNav | Choose which page the project opens on. | src/core/commands.ts:352-360 |

## projects-and-persistence

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-QRY-createIntakeStore | query | engine.createIntakeStore | implemented | — | Create a store backing an intake session. | src/engine/index.ts:50-50 |
| FN-QRY-createWorkspaceStore | query | engine.createWorkspaceStore | implemented | UI-workspace-Shell | Load a project and create its workspace store (single writer per project via Web Locks; other tabs open read-only). | src/engine/index.ts:49-49 |
| FN-QRY-listProjects | query | engine.listProjects | implemented | UI-pages-Projects | List persisted projects for the Projects screen. | src/engine/index.ts:46-46 |
| FN-UC-deleteProject | use-case | engine.deleteProject | implemented | UI-pages-Projects | Delete a persisted project from the Projects screen. | src/engine/index.ts:47-47 |
| FN-UC-persistNewProject | use-case | engine.persistNewProject | implemented | UI-intake-flow-IntakeFlow | Persist a freshly built project (write-behind, atomic). | src/engine/index.ts:48-48 |

## store-lifecycle

| ID | Kind | Name | Status | Consumers | Outcome | Evidence |
|---|---|---|---|---|---|---|
| FN-CFG-DEFAULT_BASE_URLS | config | engine.DEFAULT_BASE_URLS | implemented | UI-pages-Settings | Default provider API base URLs the settings screen pre-fills. | src/engine/index.ts:31-31 |
| FN-CFG-getPersistedProviderPrefs | config | engine.getPersistedProviderPrefs | implemented | UI-pages-Settings | Read the persisted provider/model preferences (non-secret). | src/engine/index.ts:32-32 |
| FN-CFG-getStoredByokKey | config | engine.getStoredByokKey | implemented | UI-workspace-ActivityStrip | Read the BYOK key from session storage (memory-only per DEC-010); never logged, never persisted, never sent anywhere but the provider call. | src/engine/index.ts:36-36 |
| FN-CFG-getStoredProviderConfig | config | engine.getStoredProviderConfig | implemented | UI-intake-flow-IntakeFlow, UI-pages-Settings | Read the stored provider configuration (kind, model, base URL — no key). | src/engine/index.ts:33-33 |
| FN-CFG-setStoredProviderConfig | config | engine.setStoredProviderConfig | implemented | UI-pages-Settings | Store the provider configuration chosen in Settings. | src/engine/index.ts:34-34 |
| FN-CFG-validateProviderConfig | config | engine.validateProviderConfig | implemented | UI-pages-Settings | Validate a provider configuration before it is stored or used. | src/engine/index.ts:35-35 |
| FN-CFG-VERIFIED_MODELS | config | engine.VERIFIED_MODELS | implemented | UI-pages-Settings, UI-settings-ModelCombobox | Verified per-provider model lists the settings screen offers. | src/engine/index.ts:39-39 |
| FN-LC-QuilStore | lifecycle | engine.QuilStore | implemented | UI-intake-flow-SpecFlow, UI-intake-flow-SpecPanel, UI-workspace-ActivityStrip, UI-workspace-CanvasCard, UI-workspace-CanvasCol, UI-workspace-CanvasImage, UI-workspace-CanvasText, UI-workspace-CloudStatus, UI-workspace-CollectionEditor, UI-workspace-CommandPalette, UI-workspace-CopyTools, UI-workspace-DecisionList, UI-workspace-EMPTY_PREVIEW, UI-workspace-GeneratePanel, UI-workspace-IDLE_REQUEST, UI-workspace-ImagePicker, UI-workspace-InlineEdit, UI-workspace-Inspector, UI-workspace-LayersPanel, UI-workspace-LeftNav, UI-workspace-ModeSwitch, UI-workspace-PackageExport, UI-workspace-PageCopy, UI-workspace-ProjectMenu, UI-workspace-ReviewBoard, UI-workspace-RightDock, UI-workspace-RulesSurface, UI-workspace-SaveStateChip, UI-workspace-ScopePicker, UI-workspace-ScopeSheet, UI-workspace-Shell, UI-workspace-ToolStrip, UI-workspace-TopBar, UI-workspace-TypeTools, UI-workspace-UndoRedoControls, UI-workspace-WorkspaceControllerProvider | The one command bus plus write-behind store per workspace/intake: dispatch, slice subscriptions, lifecycle and save status. | src/engine/index.ts:15-15 |
| FN-QRY-newCommandId | query | engine.newCommandId | implemented | UI-intake-flow-SpecFlow, UI-intake-flow-SpecPanel, UI-workspace-CanvasCol, UI-workspace-CanvasText, UI-workspace-CollectionEditor, UI-workspace-CommandPalette, UI-workspace-CopyTools, UI-workspace-DecisionList, UI-workspace-GeneratePanel, UI-workspace-InlineEdit, UI-workspace-Inspector, UI-workspace-LayersPanel, UI-workspace-LeftNav, UI-workspace-ModeSwitch, UI-workspace-PageCopy, UI-workspace-ProjectMenu, UI-workspace-ReviewBoard, UI-workspace-RulesSurface, UI-workspace-SaveStateChip, UI-workspace-ToolStrip, UI-workspace-TopBar, UI-workspace-TypeTools, UI-workspace-UndoRedoControls | Fresh branded command id (idempotency keys). | src/engine/index.ts:17-17 |
| FN-QRY-newId | query | engine.newId | implemented | UI-intake-flow-IntakeFlow, UI-workspace-CollectionEditor, UI-workspace-CopyTools, UI-workspace-LeftNav, UI-workspace-PageCopy, UI-workspace-ToolStrip | Fresh branded id for elements, decisions and assets. | src/engine/index.ts:17-17 |
| FN-STATE-assets | state | ProjectState.assets | implemented | — | Asset registry referenced by elements. | src/core/state.ts:124-155 |
| FN-STATE-brief | state | ProjectState.brief | implemented | — | The project brief feeding generation. | src/core/state.ts:124-155 |
| FN-STATE-candidateTrail | state | ProjectState.candidateTrail | implemented | — | The variant trail: every AI proposal and what became of it. | src/core/state.ts:124-155 |
| FN-STATE-decisions | state | ProjectState.decisions | implemented | — | The approved rule registry (constraints), scoped instance/page/global. | src/core/state.ts:124-155 |
| FN-STATE-facts | state | ProjectState.facts | implemented | — | Project-level dynamic facts extracted during intake (v4). | src/core/state.ts:124-155 |
| FN-STATE-intake | state | ProjectState.intake | implemented | — | Page-intake slot values (v4). | src/core/state.ts:124-155 |
| FN-STATE-intakeAnswers | state | ProjectState.intakeAnswers | implemented | — | Legacy flat intake answers (v3 compatibility). | src/core/state.ts:124-155 |
| FN-STATE-intakeRev | state | ProjectState.intakeRev | implemented | — | Bumped on every accepted intake/fact/confirm command; guards intake concurrency. | src/core/state.ts:124-155 |
| FN-STATE-intakeStatus | state | ProjectState.intakeStatus | implemented | — | Project/page intake confirmation status. | src/core/state.ts:124-155 |
| FN-STATE-name | state | ProjectState.name | implemented | — | Project display name shown in the top bar and Projects screen. | src/core/state.ts:124-155 |
| FN-STATE-nextDecisionSeq | state | ProjectState.nextDecisionSeq | implemented | — | Monotonic sequence for decision ids. | src/core/state.ts:124-155 |
| FN-STATE-nextFactSeq | state | ProjectState.nextFactSeq | implemented | — | Monotonic sequence for fact ids. | src/core/state.ts:124-155 |
| FN-STATE-nodes | state | ProjectState.nodes | implemented | — | The element tree (id to DesignElement) the canvas renders. | src/core/state.ts:124-155 |
| FN-STATE-pageIntake | state | ProjectState.pageIntake | implemented | — | Per-page intake slots and facts (v4). | src/core/state.ts:124-155 |
| FN-STATE-pages | state | ProjectState.pages | implemented | — | The page list of the project (id to Page). | src/core/state.ts:124-155 |
| FN-STATE-pageSpecs | state | ProjectState.pageSpecs | implemented | — | Per-page specs (what the page must contain). | src/core/state.ts:124-155 |
| FN-STATE-projectId | state | ProjectState.projectId | implemented | — | Branded id of the open project. | src/core/state.ts:124-155 |
| FN-STATE-redoStack | state | ProjectState.redoStack | implemented | — | Bounded redo stack; cleared by any new normal command. | src/core/state.ts:124-155 |
| FN-STATE-rev | state | ProjectState.rev | implemented | — | Monotonic document revision; the concurrency guard for every baseRev check. | src/core/state.ts:124-155 |
| FN-STATE-schemaVersion | state | ProjectState.schemaVersion | implemented | — | Marks the persistence schema generation (4); migration gate. | src/core/state.ts:124-155 |
| FN-STATE-seenCandidateIds | state | ProjectState.seenCandidateIds | implemented | — | Candidate idempotency memory. | src/core/state.ts:124-155 |
| FN-STATE-seenCommandIds | state | ProjectState.seenCommandIds | implemented | — | Command idempotency memory (replays are no-ops). | src/core/state.ts:124-155 |
| FN-STATE-seenTurnIds | state | ProjectState.seenTurnIds | implemented | — | Intake-turn idempotency memory. | src/core/state.ts:124-155 |
| FN-STATE-startingPageId | state | ProjectState.startingPageId | implemented | — | Which page the workspace opens on. | src/core/state.ts:124-155 |
| FN-STATE-turnRecords | state | ProjectState.turnRecords | implemented | — | Records of intake turns for context/history. | src/core/state.ts:124-155 |
| FN-STATE-undoStack | state | ProjectState.undoStack | implemented | — | Bounded history of committed commands (undo). | src/core/state.ts:124-155 |
| FN-UC-approveCandidate | use-case | engine.approveCandidate | implemented | UI-intake-flow-SpecFlow, UI-workspace-GeneratePanel, UI-workspace-ScopeSheet | Approve an AI candidate at an explicit scope and record the decision on the trail. | src/engine/index.ts:60-60 |
| FN-UC-AuthError | use-case | engine.AuthError | implemented | — | Typed authentication error (code) so the UI can offer the right recovery, e.g. sign-in for UNAUTHENTICATED. | src/engine/index.ts:75-75 |
| FN-UC-blueprints | use-case | engine.blueprints | implemented | — | Review, retry and cancel individual page drafts without applying them. | src/engine/index.ts:93-93 |
| FN-UC-buildPageSpecFromSuggestion | use-case | engine.buildPageSpecFromSuggestion | implemented | UI-intake-flow-SpecFlow, UI-intake-flow-SpecPanel | Turn a provider suggestion into a validated page-spec input. | src/engine/index.ts:58-58 |
| FN-UC-buildProjectFromIntake | use-case | engine.buildProjectFromIntake | implemented | UI-intake-flow-IntakeFlow | Build the initial project state from a confirmed intake session (the only sanctioned second write path). | src/engine/index.ts:54-54 |
| FN-UC-complete | use-case | engine.complete | implemented | UI-pages-Settings | Call the configured LLM provider with a timeout and abort (transport for intake and variants). | src/engine/index.ts:20-20 |
| FN-UC-createIntakeSession | use-case | engine.createIntakeSession | implemented | UI-intake-flow-IntakeFlow, UI-intake-flow-SpecFlow | Create a typed intake session (questions, turns, variants). | src/engine/index.ts:87-87 |
| FN-UC-designContext | use-case | engine.designContext | implemented | — | Review confirmed page context, rule provenance and unanswered questions. | src/engine/index.ts:94-94 |
| FN-UC-discardGeneration | use-case | engine.discardGeneration | implemented | — | Cancel generation and forget retry inputs. | src/engine/index.ts:98-98 |
| FN-UC-engine-types | use-case | engine type exports (no function owner) | implemented | UI-intake-flow-IntakeFlow, UI-intake-flow-SpecFlow, UI-pages-Auth, UI-pages-Projects, UI-pages-RequireAuth, UI-pages-Settings, UI-settings-ModelCombobox, UI-workspace-EMPTY_PREVIEW, UI-workspace-IDLE_REQUEST, UI-workspace-WorkspaceControllerProvider | Typed shapes the UI keeps typed across the barrel boundary. | src/engine/index.ts:67-67 |
| FN-UC-exportPackage | use-case | engine.exportPackage | implemented | UI-workspace-PackageExport | Prepare static React source, referenced PNGs and a dependency manifest. | src/engine/index.ts:97-97 |
| FN-UC-exportReact | use-case | engine.exportReact | implemented | UI-workspace-ModeSwitch, UI-workspace-ProjectMenu, UI-workspace-SaveStateChip, UI-workspace-TopBar, UI-workspace-UndoRedoControls | Download a portable static TSX module for approved pages or show a repair diagnostic. | src/engine/index.ts:14-14 |
| FN-UC-exportReadiness | use-case | engine.exportReadiness | implemented | — | Review export blockers and static interaction warnings before download. | src/engine/index.ts:97-97 |
| FN-UC-GENERATION_TIMEOUT_MS | use-case | engine.GENERATION_TIMEOUT_MS | implemented | — | Hard timeout for provider calls; the UI must not exceed or wrap it. | src/engine/index.ts:60-60 |
| FN-UC-GenerationFailure | use-case | engine.GenerationFailure | implemented | — | Choose a safe recovery action using a local message and retry classification. | src/engine/index.ts:96-96 |
| FN-UC-getAuthState | use-case | engine.getAuthState | implemented | UI-pages-Auth, UI-pages-RequireAuth, UI-pages-Settings | Read the current authentication state (status, user, provider) synchronously. | src/engine/index.ts:73-73 |
| FN-UC-getSyncStatus | use-case | engine.getSyncStatus | implemented | UI-workspace-CloudStatus | Read a project's cloud sync snapshot (status, pending ops, acked revision, conflict, error). | src/engine/index.ts:80-80 |
| FN-UC-importImage | use-case | engine.importImage | implemented | UI-workspace-CanvasImage, UI-workspace-ImagePicker | Verify and save a PNG to the active project. | src/engine/index.ts:97-97 |
| FN-UC-initSession | use-case | engine.initSession | implemented | UI-pages-Auth, UI-pages-RequireAuth | Restore a persisted session at startup (idempotent, single-flight). | src/engine/index.ts:73-73 |
| FN-UC-isByokConfigured | use-case | engine.isByokConfigured | implemented | UI-pages-Workspace | True only when a full BYOK config (provider kind, key, model, endpoint) is stored — the workspace starts only then (SCR-003). | src/engine/index.ts:38-38 |
| FN-UC-PersistenceError | use-case | engine.PersistenceError | implemented | — | Typed persistence failure carrying a code; the UI keeps instanceof without importing persistence. | src/engine/index.ts:11-11 |
| FN-UC-proposeCandidates | use-case | engine.proposeCandidates | implemented | UI-intake-flow-SpecFlow, UI-workspace-GeneratePanel | Propose AI variants for a target (timeout and abort inside; provider injected). | src/engine/index.ts:60-60 |
| FN-UC-recoverConflict | use-case | engine.recoverConflict | implemented | UI-workspace-CloudStatus | Recover a verified remote version after preserving local history under a fresh project id. | src/engine/index.ts:80-80 |
| FN-UC-resolveIntakeProvider | use-case | engine.resolveIntakeProvider | implemented | UI-intake-flow-IntakeFlow, UI-intake-flow-SpecFlow, UI-intake-flow-SpecPanel | Resolve the provider for intake turns; null when BYOK is unconfigured (no silent mock fallback — SCR-003). | src/engine/index.ts:38-38 |
| FN-UC-resolveVariantProvider | use-case | engine.resolveVariantProvider | implemented | UI-intake-flow-SpecFlow, UI-workspace-GeneratePanel | Resolve the provider for variant generation; null when unconfigured. | src/engine/index.ts:38-38 |
| FN-UC-restrictVariation | use-case | engine.restrictVariation | implemented | — | Reject a batch that changes unrelated properties. | src/engine/index.ts:95-95 |
| FN-UC-retryGeneration | use-case | engine.retryGeneration | implemented | — | Retry the failed request only while the originating workspace is current. | src/engine/index.ts:98-98 |
| FN-UC-retryProjectSync | use-case | engine.retryProjectSync | implemented | UI-workspace-CloudStatus | Retry a failed or conflicting cloud upload for one project; the outbox is never dropped on failure. | src/engine/index.ts:80-80 |
| FN-UC-runGeneration | use-case | engine.runGeneration | implemented | — | Request an intake turn or variations with session-only recovery. | src/engine/index.ts:98-98 |
| FN-UC-runIntakeTurn | use-case | engine.runIntakeTurn | implemented | UI-intake-flow-IntakeFlow, UI-intake-flow-SpecFlow | Run one intake turn (question/answer/extraction cycle) with the provider injected. | src/engine/index.ts:56-56 |
| FN-UC-signIn | use-case | engine.signIn | implemented | UI-pages-Auth | Sign in with email and password; typed result, no throws across the UI boundary. | src/engine/index.ts:73-73 |
| FN-UC-signOut | use-case | engine.signOut | implemented | UI-pages-Auth, UI-pages-Settings | Sign out: remote writes stop, in-memory project state and the BYOK key are cleared, cloud projects remain recoverable. | src/engine/index.ts:73-73 |
| FN-UC-signUp | use-case | engine.signUp | implemented | UI-pages-Auth | Create an account and open a session; typed result, no throws across the UI boundary. | src/engine/index.ts:73-73 |
| FN-UC-subscribeAuth | use-case | engine.subscribeAuth | implemented | UI-pages-Auth, UI-pages-RequireAuth | Subscribe to authentication state changes (sign-in, sign-out, session expiry). | src/engine/index.ts:73-73 |
| FN-UC-subscribeSyncStatus | use-case | engine.subscribeSyncStatus | implemented | UI-workspace-CloudStatus | Subscribe to a project's cloud sync status changes. | src/engine/index.ts:80-80 |
| FN-UC-syncClerkSession | use-case | engine.syncClerkSession | implemented | UI-root-ClerkSessionBridge | Keep the engine auth state and Supabase JWT access token synchronized with Clerk's live React session. | src/engine/index.ts:73-73 |
| FN-UC-SyncError | use-case | engine.SyncError | implemented | — | Typed cloud sync error (code, target) so the UI can offer retry, export or conflict recovery. | src/engine/index.ts:82-82 |
| FN-UC-templates | use-case | engine.templates | implemented | UI-workspace-CollectionEditor, UI-workspace-CopyTools, UI-workspace-PageCopy | Find approved pages available as templates. | src/engine/index.ts:92-92 |
| FN-UC-typography | use-case | engine.typography | implemented | UI-workspace-CanvasText, UI-workspace-InlineEdit, UI-workspace-TypeTools | Inspect font choices, supported weights and mixed selections. | src/engine/index.ts:91-91 |
| FN-UC-typographyConflicts | use-case | engine.typographyConflicts | implemented | UI-workspace-TypeTools | Review the inherited rule before confirming an exception. | src/engine/index.ts:91-91 |
| FN-UC-variationChoices | use-case | engine.variationChoices | implemented | — | Offer variation modes with unlocked properties only. | src/engine/index.ts:95-95 |

## PLANNED — specified but not built (never treat as existing)

_None._


