# Quil Workspace State Contract

**Date:** 2026-12-03 · **Authority:** the seven-agent compiled reports (`.zcode/plans/design-plan-report.md`, `design-constitution-report.md`, `ui-surface-graph.md`, `behaviour-state-report.md`, `style-layout-report.md`, `repo-cartography-report.md`, `PIPELINE.md`); conforming detail in `.zcode/workspace/WORKSPACE_SPEC.json` / `.md`.
**Relationship to ARCHITECTURE_CONTRACT:** this document specializes `.zcode/pre-ui/ARCHITECTURE_CONTRACT.md` to the workspace surfaces. Where both speak, the architecture contract's rules are binding; this document adds the workspace-level ownership, lifecycle, and flow definitions. Verified against the actual source (`src/core/*`, `src/engine/store.ts`, `src/persistence/*`) and the behaviour-state report.
**Composition reference:** the authoritative workspace composition — left navigation Pages/Layers/Rules, centre modes Blueprint/Design/Review, right dock tabs Build/Inspect, header with project menu/mode switch/save state/undo/redo/preview — is defined by the seven-agent compiled design and WORKSPACE_SPEC §2; this document governs the state rules behind those surfaces.

---

## 1. State ownership

### 1.1 Ownership map

| State | Owner | Storage | Mutated by |
| --- | --- | --- | --- |
| Project document (pages, nodes, decisions, assets, pageSpecs, brief, intake, undo/redo, candidateTrail, turnRecords) | The one `QuilStore` per workspace | `ProjectState` in store memory; persisted via Dexie op-log + snapshot | **Only** `store.dispatch(command)` — Zod-validated typed commands |
| Store lifecycle | `QuilStore` | `uninitialized \| initializing \| ready \| not-found \| error` | `init()` / internal transitions |
| Save status | Persistence layer (via store) | `saved \| saving \| unsaved \| error` | flush lifecycle; UI reads, never writes |
| Write leadership | Web Locks (`quil-<projectId>`) | browser lock manager | election; non-leader tabs are read-only (`READ_ONLY`, rule `single-writer`) |
| Workspace UI state (the one workspace controller) | Shell-level controller | `activePageId, selectedId, mode (Blueprint\|Design\|Review), dock visibility, zoom, tool, candidate preview, request state` — React state in `Shell.tsx` (today: `activePageId`, `selectedId` local state) | UI event handlers; **never** a copy of document state; the active page and valid selection persist across modes |
| Build composer draft text | Build tab component | local state (must survive mode/tab switches, per target) | input handlers |
| AI provider requests | Module layer (`src/modules/variants`) | AbortController per request | propose/reject/regenerate |

**Prohibitions:** no second project store; no document state copied into component state or context; no localStorage mirrors of project state; selection overlays must not re-render canvas content.

### 1.2 Subscription rules

- Roots may subscribe with `useSyncExternalStore` on whole state.
- Fine-grained reads use `store.subscribeSlice(selector, onChange)` with `Object.is` gating — selectors **must** return referentially or primitively stable values. (A fresh-allocation selector caused an infinite re-render loop: PRE_UI_AUDIT C1.)
- Derived data (affected counts, resolved props) comes from `resolveElement` / `buildDependencyIndex` / `applicableDecisions`, which memoize — do not re-derive per render without memo.

### 1.3 Project identity and lifecycle gating

- Project identity comes from route `/p/:projectId`, validated by `projectIdSchema`. The UI **never** creates a project by visiting a URL (creation happens in IntakeFlow, which persists before navigating).
- Rendering is gated by lifecycle: loading screen while `initializing`; `RecoveryScreen` for `not-found`/`error` (error mapping `PersistenceError` codes `FUTURE_SCHEMA` / `CORRUPT_SNAPSHOT` / `STALE_BASE`); no demo fallback on failed loads.
- `dispatch` fails closed: `BLOCKED` when lifecycle is `not-found`/`error`; `READ_ONLY` when ready but not leader.

## 2. Command flow (the only write path)

```
UI event
  → build DesignCommand {type, commandId: newCommandId(), baseRev, ...payload}   (Zod-strict schemas, src/core/commands.ts)
  → store.dispatch(command)
      ├── lifecycle/leader checks (BLOCKED / READ_ONLY fail-closed)
      ├── applyCommand (src/core/apply.ts) → ApplyResult | error codes:
      │     READ_ONLY · BLOCKED · STALE_BASE · STALE_SPEC · CONFLICT_NEEDS_CONFIRMATION
      │     PROPERTY_INVALID · BOUNDS_EXCEEDED · INVARIANT_VIOLATION · DECISION_* · SPEC_OP_FAILED
      │     └── undo/redo recorded as immer inverse/forward patches (max 200, gesture-keyed)
      └── op queued {commandId, baseRev, command, timestamp} → 300ms debounced flush
            → projectRepository.appendOps (10s timeout, 5 bounded retries 0.5s→8s, re-queue on failure)
```

Rules every surface must obey:

1. **Every mutation is a command.** No direct state writes anywhere.
2. **`commandId` idempotency** — replays are no-ops (`seenCommandIds`); retries are safe.
3. **`baseRev` staleness** — commands/candidates carry the revision they were built on; stale ones are rejected (`STALE_BASE`) or flagged, never applied silently.
4. **Gestures** — ephemeral pointer-driven rendering coalesces into one command on release (`gestureId` on `set_property`). Never dispatch per pointer-move.
5. **Bounds** — state bounds (maxHistory 200, maxPages 50, maxSpecSections 20, maxCandidateTrail 200, …) are enforced (`BOUNDS_EXCEEDED`); UI must handle rejections gracefully, not hide them.
6. **Batch** — multi-element operations use `batch` (1–100 leaf commands) so they undo as one.

### 2.1 Command inventory (25 types, all existing)

Document: `set_property` (optional `scope`, optional `gestureId`) · `add_element` · `add_section` · `remove_element` · `move_element` · `batch` · `undo` · `redo`
Decisions: `apply_candidate` · `record_candidate` · `supersede_decision`
Specs: `set_page_spec` · `edit_page_spec` (≤20 ops, `baseSpecVersion`, `confirmOrphans`) · `approve_page_spec` · `instantiate_spec_skeleton`
Pages: `add_page` · `remove_page` · `rename_page` · `set_starting_page`
Intake/brief: `set_brief` · `set_intake_answer` · `apply_intake_update` · `set_intake_slot` · `edit_intake_fact` · `confirm_intake`

**No commands exist for:** project rename/metadata, page duplicate/reorder, layer rename/visibility/lock, decision defer, generation stage transitions, snapshots. These require new commands (see `IMPLEMENTATION_SEQUENCE.md` §Missing capabilities); the UI must not fake them.

## 3. Decision lifecycle

### 3.1 Two records, one rule: proposals never touch the document

- **CandidateRecord** (proposal side, `candidateTrail`, cap 200): `{candidateId, targetId, componentDefId, props, explanation, uses, deviatesFrom, outcome: proposed|approved|rejected|stale, baseRev}`.
- **DesignDecision** (constraint side, `decisions` map): `{id, property, value, scope: instance|page|global, status: approved|superseded|orphaned, seq, createdAt?}`.

The **only** path from proposal to constraint is `apply_candidate` with an explicit scope. `record_candidate` writes only to the trail. Preview never changes the revision.

### 3.2 Lifecycle (as implemented today)

```
provider proposes → record_candidate (outcome: proposed)
    → user previews (canvas overlay, no mutation)
    → APPROVE:  apply_candidate {scope: instance|page|global}
          → registry.upsertDecision: creates decision {status: approved}
          → matching earlier approved decision for same property/scope → {status: superseded} (history retained)
    → REJECT:   record_candidate (outcome: rejected) — no canonical change; feeds generation context (rejected history ≤5)
    → STALE:    candidate.baseRev !== node.rev → outcome: stale; UI offers Rebase or Regenerate; never apply silently
    → element deleted → dependent decisions → {status: orphaned} (history retained)
    → user edit on an approved constraint path: set_property (optionally scoped) supersedes the earlier decision
    → explicit: supersede_decision
```

### 3.3 Target lifecycle vs implemented lifecycle (honest delta)

| Target state (canonical spec) | Implemented today | Where |
| --- | --- | --- |
| Proposed | candidate outcome `proposed` | candidateTrail |
| Awaiting review | not first-class; approximated by `proposed` + frames `needs-approval` | — |
| Approved | decision `status: approved` | decisions map |
| Modified | not first-class; approximated by supersede-on-edit | — |
| Rejected | candidate outcome `rejected` | candidateTrail |
| Deferred | **missing everywhere** | requires new status/command |
| Superseded | decision `status: superseded` | decisions map |

Additional gaps: decisions carry **no rationale field** (nearest: `CandidateRecord.explanation`); affected elements are **computed** (resolver/dependency index), not stored; no explicit candidate→decision link field. Extending the model requires schema/apply changes; per **DEC-006 (approved 2026-12-04)**, Review and Rules ship against the existing lifecycle and the v4→v5 migration is deferred (see `IMPLEMENTATION_SEQUENCE.md` missing capability 5.1) — the UI must not present target states that do not exist.

### 3.4 Invariants

1. No silent conversion of proposals into approved rules.
2. Rejection and preview never mutate canonical state.
3. Superseded and orphaned decisions are retained for history — never deleted.
4. Decisions are structured records consumed by the resolver (scope rank instance > page > global), never prompt context.
5. Every visible decision control maps to a real command (`apply_candidate`, `record_candidate`, `supersede_decision`, `set_property`).

## 4. Specification lifecycle

### 4.1 Model (exists: `src/core/specs.ts`)

`PageSpec {pageId, name, purpose, version, status: draft|approved, basedOnIntakeRev, sections[]}`; section `{key, role (15 roles), purpose, goal, layout?, emphasis?, roleLabel?, status: FrameStatus, elements[]}`; element `{key, kind, purpose, required, draftCopy?, elementId?}`. `FrameStatus = pending | generating | needs-approval | approved | spec-changed`.

### 4.2 Lifecycle

```
intake facts/brief → set_page_spec (creates draft, version 1)
  → edit_page_spec {ops ≤20, baseSpecVersion, confirmOrphans}
       ops: add_section | remove_section | move_section | update_section | add_element | remove_element | move_element | update_element
       → validatePageSpec structural rules (header-first, footer-last, singletons, custom-roleLabel) → SPEC_OP_FAILED / STALE_SPEC on violation
       → editing an APPROVED frame's content auto-flips that frame → spec-changed (apply.ts:758)
  → assessSpecQuality soft warnings (repetitive-layout, section-no-required-element, adjacent-duplicate-role)
  → approve_page_spec → status: approved
  → instantiate_spec_skeleton → deterministic page fill from spec (purpose→props per kind)
  → per-section generation: edit_page_spec op update_section sets frame status pending → generating → needs-approval
       → candidate review via DecisionDock → approved (or spec-changed on further spec edits)
```

**Status and version must always be visible** on the Blueprint surface (draft/approved per page); inherited (project/global decisions) vs page-specific (page scope + spec sections) distinctions are derivable from decision scope and must be rendered, not merged.

## 5. Generation stages

### 5.1 Reality

There is **no global stage machine**. The only stage-like state: per-section `FrameStatus`, candidate outcomes, in-flight provider requests (AbortController, 30s timeout), store lifecycle, save status. The authoritative design does not include a standalone "Generation Stage" surface; generation status is communicated through the 48px activity strip and the Build tab's running/cancel/error/empty states (design_plan (2).md §5).

### 5.2 Honest derivation contract (for activity-strip AI status and Build tab states)

The displayed status derives from these real signals, in priority order:

| Priority | Display | Condition |
| --- | --- | --- |
| 1 | Failed | provider request errored, or save status `error` (show recoverable error + retry) |
| 2 | Waiting for user — Review | any frame `needs-approval` or any candidate `proposed` |
| 3 | Waiting for user — Page Specification | active page spec `draft` with unconfirmed sections |
| 4 | Running — Design Decisions | variant provider request in flight |
| 5 | Running — Generating | any frame `generating` |
| 6 | Completed | all frames `approved` and no unresolved candidates on the active page |
| 7 | Idle | none of the above |

Rules: never fabricate percentages; never display stage numbers for stages that have no engine; distinguish "waiting" from "running" visually; `aria-live` announce transitions; explain what the AI is doing using the actual operation (e.g. "generating hero alternatives", not "understanding your project"). If only element variants are supported, the action is labelled **"Generate alternatives"** and page generation is marked unavailable — targeted generation scope per **DEC-012 (approved)**: generation alternatives for selected elements/sections and targeted refinements with user review/approval before applying; the persistent multi-stage generation engine is deferred. The activity strip is contextual per **DEC-007 (approved)**: AI generation/processing status, relevant save/approval feedback, context-specific warnings and errors — never a permanent event log or general-purpose notification feed.

### 5.3 Flow properties (must be preserved by any future stage engine)

- **Waiting for user** is a first-class pause, not an error.
- **Failure** is recoverable: retry/regenerate per candidate; persistence retries with backoff; store error lifecycle is displayed, not swallowed.
- **Cancellation** uses AbortController on provider requests.
- **Branching is legitimate:** approval pauses branch to Review and return; validation failure returns to proposal; spec edits during review flip frames to `spec-changed` and re-enter generation. A future stage engine must model this as a state machine with re-entry, not a linear checklist. Parallel per-section generation is possible once a stage engine exists — until then, do not present parallelism.

## 6. Context resolution (Build tab)

Resolved fresh from the store and the one workspace controller each render cycle via stable selectors; never cached copies of document state:

| Context | Source | Notes |
| --- | --- | --- |
| Target breadcrumb | Controller `selectedId` (page/section/element) + explicit target selector | GeneratePanel's separate `targetId` consolidates into selection-driven targeting; when a non-generatable element is selected, target falls back to its nearest generatable ancestor |
| Project | state root: `projectId`, `name`, `renderBrief(brief, intakeAnswers, facts)` | brief only, no raw intake dump |
| Page | Controller `activePageId` → `pages.get(activePageId)` | persists across modes when valid |
| Spec | `pageSpecs.get(activePageId)` → status, version, section roles | summary, not full text |
| Approved decisions | `decisions` with scope `page\|global` (+ `applicableDecisions(selectedId)`) | shown collapsed with count, expandable source |
| Pending decisions | `candidateTrail` outcome `proposed` + frames in `needs-approval` | drives waiting-for-user status |
| Request state | Controller request state (request ID + revision) | running/cancel/error/empty; no fake streaming or invented progress |

**Submission rules:** disable submit while a request is in flight (prevents duplicates); show queued/accepted/failed feedback; cancellation available while in flight; errors rendered inline; draft text preserved across tab and stage changes.

## 7. Persistence boundaries (unchanged, binding)

- Write-behind only: ops queue → 300ms debounce → `appendOps`; atomic snapshot+op-log with FNV-1a checksums; snapshot every 50 ops; bounded retries (5, 0.5s→8s); ops re-queued on failure; `dispose()` flushes and releases the lock.
- Persistence is **never** on the interaction path; save status is read from the repository via the store.
- Multi-tab: Web Locks single writer; non-leader read-only with a banner; stale-tab behaviour per **DEC-008 (approved)**: stale-state banner + manual refresh — detect stale project revision, show a clear warning, let the user refresh deliberately; never silently overwrite unsaved changes, never auto-reload in a way that could destroy unsaved work, no silent merging of conflicting changes.
- Allowed repository calls: `listProjects / load / writeSnapshot (creation only) / delete / flush / subscribe`. Project deletion per **DEC-009 (approved)**: deletion lives in the project-row menu with an explicit confirmation dialog that names the project and states whether deletion is permanent; no duplicate delete action in project settings.
- No second persistence mechanism of any kind.

## 8. Definition of done for any workspace surface

1. Renders only from lifecycle-gated, store-owned state.
2. Mutates only via typed commands, handling every `ApplyResult` error visibly.
3. Subscribes with stable selectors; unsubscribes in effect cleanup; `store.dispose()` on unmount.
4. Shows only capabilities that exist; planned capabilities are labelled as planned or omitted.
5. Meets WCAG 2.2 AA and the motion token rules (160/120/100ms).
