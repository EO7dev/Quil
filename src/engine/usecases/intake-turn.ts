// src/engine/usecases/intake-turn.ts (ENG-EXTRACT-001 Phase 4b)
//
// Extracted from IntakeFlow.handleUserTurn (project scope) and
// SpecFlow.handlePageTurn (page scope): one intake turn — call the provider's
// step(), classify provider failure against BYOK configuration, and dispatch
// the resulting command (re-scoped to the page when a scope is given).
//
// The provider is injected (DI): components keep calling resolveIntakeProvider/
// resolveVariantProvider at their call sites. All user-facing strings stay in
// the components — provider throws are returned raw ({ kind:
// 'provider-throw' }) so each component keeps its own fallback copy
// ('Intake turn failed' / 'Page question failed').

import { step, type IntakeSession, type IntakeTurnResult, type TurnQuestion } from '../../modules/intake'
import type { AIProvider } from '../../modules/intake/provider'
import type { PageId } from '../../core/ids'
import type { QuilStore } from '../store'

export type IntakeTurnOutcome =
  | { kind: 'provider-throw'; error: unknown }
  | { kind: 'provider-failure'; message: string }
  | {
      kind: 'advanced'
      session: IntakeSession
      question: TurnQuestion | null
      done: boolean
      /** Set when the command the orchestrator produced was rejected. */
      commandError: string | null
    }

export interface RunIntakeTurnArgs {
  session: IntakeSession
  userTurn: string
  provider: AIProvider
  store: QuilStore
  /** Page scope: the orchestrator's project-scoped command is re-scoped. */
  scope?: { kind: 'page'; pageId: PageId }
  byokConfigured: boolean
}

export async function runIntakeTurn(args: RunIntakeTurnArgs): Promise<IntakeTurnOutcome> {
  const { session, userTurn, provider, store, scope, byokConfigured } = args

  let result: IntakeTurnResult
  try {
    result = await step(session, userTurn, provider, store.getState().rev)
  } catch (err) {
    return { kind: 'provider-throw', error: err }
  }

  // The engine reports a provider failure with a fallback question. With a
  // real provider configured, silently continuing would fake the turn — the
  // UI surfaces it and offers Retry / the labelled offline demo. Without BYOK
  // the pre-existing behaviour continues with the fallback question.
  if (result.error && byokConfigured) {
    return { kind: 'provider-failure', message: result.error }
  }

  let commandError: string | null = null
  if (result.command) {
    const scoped = scope
      ? { ...result.command, scope: { kind: 'page', pageId: scope.pageId } as never }
      : result.command
    const applied = store.dispatch(scoped)
    if (!applied.ok) commandError = applied.error.message
  }

  return {
    kind: 'advanced',
    session: result.session,
    question: result.question ?? null,
    done: result.done,
    commandError,
  }
}
