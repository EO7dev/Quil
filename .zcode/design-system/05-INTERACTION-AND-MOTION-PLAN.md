# Stage 5 — Interaction and Motion Plan

**Stage:** 5 of 6 · **Status:** `APPROVED` (as a plan; reconciled to Deep Obsidian, IMP-001, 2026-12-04) · **Depends on:** Stages 1–4 · **Feeds:** Stage 6
**Baselines:** `design_plan (2).md` §6 (motion values, keyboard map), `WORKSPACE_STATE_CONTRACT.md` §5 (honest derivation), behaviour-state report §3–§21 (verified current interactions).

---

## 1. Objective

Define every major interaction's behavior, visible feedback, state transition, failure handling, and test; tokenize motion; keep motion state-communicative only. Every major interactive control ends with defined behavior, visible feedback, and a way to test the outcome (completion gate).

## 2. Interaction patterns (INT-001 …)

Each interaction below is specified as: **initial state → user action → state transition → visual feedback → data mutation → failure handling → recovery → test**. The compact table carries the first five fields; failure/recovery/test columns are in the same row, abbreviated.

| ID | Interaction | Initial state | User action | Transition | Feedback | Mutation | Failure / recovery / test |
|---|---|---|---|---|---|---|---|
| INT-001 | Mode switch | controller `mode` | click/keyboard on CMP-003 | mode changes in place | panel content swaps; focus stays on switch | none (UI state) | invalid page state guards selection; TST-020 |
| INT-002 | Page selection (CMP-014) | list idle | click/Enter row | `activePageId` set; selection re-validated | active row `--selected` + accent edge | none | invalid page → fallback first page (F-guard preserved); TST-014 |
| INT-003 | Page commands | row menu | add/rename/delete/start | dispatch `add_page`/`rename_page`/`remove_page`/`set_starting_page` | row updates; errors inline | document | ApplyResult error shown; state unchanged on failure; TST-015 |
| INT-004 | Node selection (canvas/layers) | none/other node | click / ↑↓ in layers | `selectedId` set | accent outline; inspector swaps | none | Escape clears (after edit-cancel); TST-016 |
| INT-005 | Multi-select | — | **Deferred** | no data model for multi-select | — | — | DEF-013; control not surfaced |
| INT-006 | Drag reorder (layers/sections) | idle | pointer drag / keyboard Alt+↑↓ | ephemeral preview → one `move_element` on release | insertion line; preview insertion only where command legal | document (1 command) | bounds check error → revert visual, inline message; TST-017. dnd-kit only where command supports reorder |
| INT-007 | Context menu | idle | right-click / Menu key | menu opens (CMP-038) | popover 120ms; focus trapped | none | Esc/blur closes, restores focus; TST-018 |
| INT-008 | Keyboard shortcuts | any | v/V, h/H, `/`, z/Shift+Z, Space (pan), Esc, Delete, Cmd/Ctrl+K | per Shell map | selection/pan/palette | varies | shortcuts ignored while typing in editable fields (verified behaviour preserved); TST-021 |
| INT-009 | Dialogs | closed | trigger button | open with focus trap; close restores focus | 200ms fade/scale; backdrop | none | Esc = cancel; no silent destructive default; TST-022 |
| INT-010 | Forms (intake, inspector, settings) | idle | edit → blur/Enter | validate (Zod) → dispatch | invalid: inline `role="alert"` adjacent; valid: value commits | document/config | invalid leaves state untouched; TST-023 |
| INT-011 | Validation errors | — | submitted invalid data | error rendered adjacent to control | `--danger` text + icon + text | none | never colour-only; TST-023 |
| INT-012 | Loading / async ops | idle | trigger generate/create | request state `running` | activity strip + control state; no fake percentages | none | timeout 30s AbortController; cancel affordance; error → retry; TST-024 |
| INT-013 | Save feedback | repository status | (passive) | `saved\|saving\|unsaved\|error` chip update | text + icon (not colour-only) | none (read-only view) | save error → banner + retry guidance; TST-019 |
| INT-014 | Undo / redo | history n | Cmd/Ctrl+Z / Shift+Z or button | one step per dispatch | document change + focus retention | document | EMPTY_HISTORY → disabled control; TST-019 |
| INT-015 | AI generation (Build) | target selected | Generate / Regenerate | frame `generating` → candidates `proposed` | running state; then candidate tray | candidateTrail only | provider error/stale paths per WORKSPACE_STATE_CONTRACT §5; TST-024/025 |
| INT-016 | Approval | candidate proposed | Approve → ScopeSheet → confirm | `apply_candidate` at chosen scope | commit feedback; undo where supported | document + decisions | stale → approval disabled (rebase/regenerate); TST-025 |
| INT-017 | Rejection / dismissal | candidate proposed | Reject | `record_candidate` rejected | tray updates; history retained | candidateTrail only | never mutates canonical state; TST-025 |
| INT-018 | Review & comparison | Review mode | select candidate | preview-only | side-by-side highlight; shared zoom | none | selection does not change rev; TST-025 |
| INT-019 | Panel resize / collapse | docked | drag handle / keyboard | width within 240–360 / 280–400; collapse at ≤1280 default | live resize; preference persisted (DEC-011) | preference store only | min-width clamp; TST-026 |
| INT-020 | Focus mode | workspace | toggle | hides docks + strip | Escape restores; announced | none | TST-026 |

**Interaction-state traceability:** every INT-* row maps to controller/store fields named in WORKSPACE_STATE_CONTRACT §1.1; data mutations only via the command bus; each has a TST-* test (Stage 6 §4).

## 3. Motion principles and tokens (TOK-060 …)

**Purpose rule (binding):** motion communicates state change — it never decorates, never follows the pointer, never animates every canvas node, and never obscures a state change. Precision editing is never impeded by animation.

| ID | Token | Value | Applied to |
|---|---|---|---|
| TOK-060 | `--duration-dock` | 160ms, ease-out | Dock expand/collapse, panel transitions |
| TOK-061 | `--duration-popover` | 120ms, ease-out | Popovers, dropdowns, context menus, tooltips |
| TOK-062 | `--duration-selection` | 100ms | Selection feedback, row active states |
| TOK-063 | `--duration-dialog` | 200ms, ease-out | Dialog/sheet enter/exit |
| TOK-064 | `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | Default |
| TOK-065 | `--ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Dialog/sheet |
| TOK-066 | `--duration-reduced` | 0ms | Applied globally under `prefers-reduced-motion: reduce` |

**Decision DEC-014 (`APPROVED` — user approval, IMP-001 mandate, 2026-12-04):** dock 160ms / popover 120ms / selection 100ms / dialog 200ms are the binding motion durations (TOK-060–063 above); the shipped duration set (style V13) is superseded and must not be reused anywhere. The shipped tooltip-delay hardcode in `Tooltip.tsx` (style V13) is tokenized to `--duration-popover`. Reduced-motion support is mandatory: `prefers-reduced-motion` eliminates or substantially reduces nonessential animation, and layout dimensions are not animated where avoidable. Existing motion architecture is preserved where valid. Reference values "validated" by retaining the authority's documented numbers unchanged and verifying they are perceptible in review screenshots/screen-recordings (Stage 6 Level 4).

**Enter/exit behaviour:** panels slide/fade with `--duration-dock`; popovers scale from origin 0.97→1 with opacity; dialogs fade + 8px rise; exits are 0.8× duration; selection is a border/fill change only (no layout animation). Loading indicators: indeterminate shimmer on the *control*, never the canvas; success/error feedback: static state change + (where present) activity-strip text update — no confetti, no pulse loops.

**Restrictions (verbatim-carryover + specifics):** no pointer-following decoration; no continuous decorative movement; no per-node layout animation; avoid animating layout dimensions where avoidable (DEC-014); motion never obscures state (a change is legible with animations frozen); `prefers-reduced-motion` zeroes all duration tokens (existing mechanism retained and extended to the new tokens).

## 4. Motion-free honest-derivation status (activity strip)

The strip's status derivation is **not animated**: transitions between Failed / Waiting-for-user (Review | Page Specification) / Running (Design Decisions | Generating) / Completed / Idle are discrete text+icon updates announced via `aria-live="polite"` (priority table implemented verbatim from WORKSPACE_STATE_CONTRACT §5.2). "Waiting" and "running" are visually distinct (badge, not spinner-vs-spinner).

## 5. Keyboard behaviour specification

Preserved (verified today): `v/V` select, `h/H` hand, `/` insert text, `z`/`Shift+Z` undo/redo, ignored in editable fields. Added (authority §6): `Cmd/Ctrl+K` command palette (real commands only), `Space` temporary pan, `Escape` cancel-then-clear, `Delete` selected node **with safeguards** (confirm when element has children or approved decisions), full keyboard operability of menus/dialogs/canvas elements, keyboard-operable resize handles. Focus order: header → strip → left panel → centre → right dock; after dialog close, focus returns to trigger.

## 6. Interaction test matrix (maps to Stage 6 TST-*)

| Interaction group | Tests |
|---|---|
| Navigation/mode/tabs | TST-020 |
| Page + node selection | TST-014, TST-016 |
| Commands with error paths | TST-015, TST-019 |
| Reorder/drag | TST-017 |
| Menus/dialogs keyboard | TST-018, TST-022 |
| Forms/validation | TST-023 |
| Async/provider lifecycle | TST-024 |
| Decision lifecycle (propose→approve/reject/stale) | TST-025 |
| Panels/focus mode | TST-026 |

## 7. Acceptance criteria (Stage 5 gate)

1. Every INT-* row complete (no blank fields); every one has ≥1 test.
2. All durations/easings referenced via TOK-060–066; grep finds no other `ms` values in chrome components (token-only rule).
3. Reduced-motion pass: with the media feature emulated, all state changes remain fully legible (Level 4 visual check).
4. No interaction mutates canonical state outside the command bus (verified by integration tests F-13/F-14 paths).

**Failure conditions / debugging:** an interaction dead-ends (no feedback) → interaction defect: trace INT-* row → component contract → controller/store field; check that the transition actually dispatches (or intentionally doesn't) before touching visuals. A transition janks or re-renders canvas content → subscription/perf defect (narrow selector violated). Motion makes state ambiguous → reduce/remove that motion rather than adding more.

**Stage 5 completion status: planning `APPROVED` · implementation `NOT_STARTED`.**
