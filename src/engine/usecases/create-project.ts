// src/engine/usecases/create-project.ts (ENG-EXTRACT-001 Phase 4a)
//
// Extracted verbatim from app/intake-flow/IntakeFlow.tsx handleApproveStack:
// build a real project from an approved intake — carry the intake facts the
// user just gave, derive the project name, record the approved stack as the
// `pages` slot, add the approved pages with stable slugged ids, and confirm
// the project intake. Pure: no React, no persistence, no time/random — the
// caller persists (persistNewProject) and navigates. This is the ONLY
// sanctioned second write path (UI is lint-banned from applyCommand).
//
// Error messages are byte-identical to what the component showed before the
// extraction (applyCommand's failure message; zod's invalid-id message).

import { applyCommand, createProjectState, type ProjectState } from '../../core'
import { pageIdSchema } from '../../core/ids'
import { newCommandId, newId } from '../command-id'

export type CreateProjectResult =
  | { ok: true; state: ProjectState }
  | { ok: false; error: { code: 'COMMAND_REJECTED' | 'INVALID_PAGE_ID'; message: string } }

export interface IntakePageInput {
  name: string
  purpose: string
}

export function buildProjectFromIntake(
  intake: ProjectState,
  pages: ReadonlyArray<IntakePageInput>,
): CreateProjectResult {
  const businessName = intake.intake.get('businessName')
  const projectName =
    typeof businessName?.value === 'string' && businessName.value.trim()
      ? businessName.value
      : 'Untitled Project'

  let state = createProjectState(newId('proj') as never, projectName)
  state = {
    ...state,
    intake: intake.intake,
    intakeAnswers: intake.intakeAnswers,
    facts: intake.facts,
    pageIntake: intake.pageIntake,
    brief: intake.brief || intake.turnRecords[0]?.userText || '',
    turnRecords: intake.turnRecords,
    seenTurnIds: intake.seenTurnIds,
    intakeRev: intake.intakeRev,
    nextFactSeq: intake.nextFactSeq,
  } as ProjectState

  const dispatchOne = (cmd: unknown): void => {
    const applied = applyCommand(state, cmd)
    if (!applied.ok) throw new Error(applied.error.message)
    state = applied.state
  }

  try {
    // Record the approved stack as the project's pages slot (stated), so the
    // page spec step and the "no repeat questions" rule see what was agreed.
    dispatchOne({
      type: 'set_intake_slot',
      commandId: newCommandId('pages') as never,
      baseRev: state.rev,
      scope: { kind: 'project' } as never,
      slot: 'pages',
      value: pages.map((p) => ({ name: p.name, purpose: p.purpose.trim() || p.name })),
    })

    // Add approved pages so ids are stable and history is recorded.
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i]!
      if (page.name.length > 80) throw new Error('invalid id: shorten the page name to 80 characters')
      const pageId = pageIdSchema.parse(`page-${page.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 22)}-${i + 1}`) as never
      dispatchOne({
        type: 'add_page',
        commandId: newCommandId('page') as never,
        baseRev: state.rev,
        pageId,
        name: page.name,
      })
    }

    // Confirm project intake: purpose stated + pages ≥ 1, both now satisfied.
    dispatchOne({
      type: 'confirm_intake',
      commandId: newCommandId('confirm') as never,
      baseRev: state.rev,
      scope: { kind: 'project' } as never,
    })
  } catch (err) {
    return {
      ok: false,
      error: {
        code: err instanceof Error && /invalid id/.test(err.message) ? 'INVALID_PAGE_ID' : 'COMMAND_REJECTED',
        message: err instanceof Error ? err.message : 'Failed to create project',
      },
    }
  }

  return { ok: true, state }
}
