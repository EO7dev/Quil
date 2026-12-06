// src/app/workspace/apply-messages.ts
// The ONE table mapping every CommandErrorCode to the user-facing triple:
// { message (State — what happened), remedy (Error+remedy — what to do now),
//   where (the surface that renders it) }. Contract §8.2: every surface
// handling ApplyResult errors must show a specific, visible message — never a
// silent catch, never a raw internal error string. Exhaustive over
// CommandErrorCode at compile time, so a new core code fails typecheck here.
//
// Surfaces:
//   inline         — next to the control that caused it (Inspector, composer)
//   activity-strip — global feedback row in the 48px strip (this phase adds
//                    the dismissible row driven by controller.commandError)
//   banner         — workspace-level read-only / recovery banner
//
// Code count note: the phase brief says "23 codes"; commands.ts
// commandErrorCodes holds 25 since the store-lifecycle codes (READ_ONLY,
// BLOCKED) were added per WORKSPACE_STATE_CONTRACT §1.3. This table covers
// all of them.

import type { CommandError, CommandErrorCode } from '../../core/commands'

export type ErrorSurface = 'inline' | 'activity-strip' | 'banner'

export interface ApplyMessage {
  /** State: what happened, in product language (no internal jargon). */
  message: string
  /** Error+remedy: the concrete action available now. */
  remedy: string
  where: ErrorSurface
}

export const APPLY_MESSAGES: Record<CommandErrorCode, ApplyMessage> = {
  INVALID_COMMAND: {
    message: 'That action was built with an invalid request.',
    remedy: 'Undo the last action and try it again.',
    where: 'activity-strip',
  },
  STALE_BASE: {
    message: 'The change was built against a version that is no longer current.',
    remedy: 'Re-apply the change on the current version.',
    where: 'inline',
  },
  STALE_SPEC: {
    message: 'The blueprint changed while this edit was being made.',
    remedy: 'Reload the blueprint and re-apply the edit.',
    where: 'inline',
  },
  TARGET_MISSING: {
    message: 'The element this action pointed at no longer exists.',
    remedy: 'Select the element again and retry.',
    where: 'inline',
  },
  PARENT_MISSING: {
    message: 'The container this element was added to no longer exists.',
    remedy: 'Select a frame or section and insert again.',
    where: 'inline',
  },
  PARENT_LEAF: {
    message: 'Elements cannot be nested inside that kind of element.',
    remedy: 'Insert into a section or frame instead.',
    where: 'inline',
  },
  PROPERTY_UNKNOWN: {
    message: 'That property is not part of this element type.',
    remedy: 'Check the Inspect panel for supported properties.',
    where: 'inline',
  },
  PROPERTY_INVALID: {
    message: 'The value entered is not valid for this property.',
    remedy: 'Correct the value — the field states the expected format.',
    where: 'inline',
  },
  CYCLE: {
    message: 'That move would place an element inside itself.',
    remedy: 'Choose a different container.',
    where: 'inline',
  },
  CROSS_PAGE_MOVE: {
    message: 'Layers can only be reordered within their own page.',
    remedy: 'Move the element within this page, or delete and recreate it on the target page.',
    where: 'inline',
  },
  DUPLICATE_ID: {
    message: 'That element id already exists in the project.',
    remedy: 'Retry the action — a fresh id will be generated.',
    where: 'activity-strip',
  },
  BOUNDS_EXCEEDED: {
    message: 'A project limit was reached (pages, history depth or spec size).',
    remedy: 'Remove unneeded content or undo earlier steps, then retry.',
    where: 'inline',
  },
  EMPTY_HISTORY: {
    message: 'There is nothing to undo yet.',
    remedy: 'Make a change first — undo becomes available after any command.',
    where: 'inline',
  },
  EMPTY_REDO: {
    message: 'There is nothing to redo.',
    remedy: 'Redo becomes available after an undo.',
    where: 'inline',
  },
  BATCH_FAILED: {
    message: 'A multi-part change failed, so none of its parts were applied.',
    remedy: 'Apply the parts one at a time to find the failing one.',
    where: 'activity-strip',
  },
  INVARIANT_VIOLATION: {
    message: 'The change would break a structural rule of the document.',
    remedy: 'Undo the preceding step and retry in a different order.',
    where: 'activity-strip',
  },
  DECISION_ZERO_MATCH: {
    message: 'The rule matched no elements on this page.',
    remedy: 'Widen the rule scope or check the target element.',
    where: 'inline',
  },
  DECISION_CONFLICT: {
    message: 'This conflicts with an approved rule at the same scope.',
    remedy: 'Review the conflicting rule in Rules, then supersede it explicitly.',
    where: 'inline',
  },
  DECISION_TARGET_UNKNOWN: {
    message: 'The rule points at an element that no longer exists.',
    remedy: 'Open Rules and re-point or remove the rule.',
    where: 'inline',
  },
  DECISION_DUPLICATE: {
    message: 'An approved rule with exactly these settings already exists.',
    remedy: 'Edit the existing rule instead of adding a copy.',
    where: 'inline',
  },
  CANDIDATE_INVALID: {
    message: 'This proposal is incomplete and cannot be applied.',
    remedy: 'Reject it and generate again with a clearer instruction.',
    where: 'inline',
  },
  SPEC_OP_FAILED: {
    message: 'The blueprint edit breaks a structural rule (header first, footer last, unique sections).',
    remedy: 'Adjust the section order or role, then re-apply the edit.',
    where: 'inline',
  },
  CONFLICT_NEEDS_CONFIRMATION: {
    message: 'Applying this would orphan approved decisions on removed elements.',
    remedy: 'Review the affected decisions and confirm to proceed.',
    where: 'inline',
  },
  READ_ONLY: {
    message: 'Another tab is editing this project, so this view is read-only.',
    remedy: 'Make edits in the tab that owns the project, or take over from there.',
    where: 'banner',
  },
  BLOCKED: {
    message: 'This project is not in an editable state right now.',
    remedy: 'Reload the project; if it still fails, reopen it from Projects.',
    where: 'banner',
  },
}

/** One line for a CommandError: specific message + remedy. Falls back rather
 * than throwing, so a caller can always render something actionable. */
export function describeApplyError(error: CommandError | undefined | null): string {
  if (error && APPLY_MESSAGES[error.code]) {
    const entry = APPLY_MESSAGES[error.code]
    return `${entry.message} ${entry.remedy}`
  }
  return 'The change could not be applied. Retry the action; if it repeats, reload the project.'
}

/** The surface that should display a given code. */
export function surfaceFor(code: CommandErrorCode): ErrorSurface {
  return APPLY_MESSAGES[code].where
}
