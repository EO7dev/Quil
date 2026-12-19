// src/engine/usecases/intake-turn.ts (ENG-EXTRACT-001 Phase 4b)
//
// Extracted from IntakeFlow.handleUserTurn (project scope) and
// SpecFlow.handlePageTurn (page scope): one intake turn — call the provider's
// step(), classify provider failure, and dispatch the resulting command
// (re-scoped to the page when a scope is given).
//
// The provider is injected (DI): components keep calling resolveIntakeProvider
// at their call sites. A null resolver result means BYOK is not configured —
// callers must gate on that before invoking a turn (the UI renders
// Connect-a-model and the workspace does not start). There is no mock and no
// offline fallback: any provider failure is returned to the UI, which surfaces
// it and offers Retry. All user-facing strings stay in the components —
// provider throws are returned raw ({ kind: 'provider-throw' }) so each
// component keeps its own fallback copy ('Intake turn failed' / 'Page question
// failed').

import { request, failure } from './request'
import {designContext} from './design-context'
import { step, type IntakeSession, type IntakeTurnResult, type TurnQuestion } from '../../modules/intake'
import type { AIProvider } from '../../modules/intake/provider'
import type { PageId } from '../../core/ids'
import type { QuilStore } from '../store'

export type IntakeTurnOutcome =
  | { kind: 'provider-throw'; error: unknown }
  | { kind: 'provider-failure'; message: string; cause?:ReturnType<typeof failure> }
  | {
      kind: 'advanced'
      session: IntakeSession
      question: TurnQuestion | null
      done: boolean
      /** Set when the command the orchestrator produced was rejected. */
      commandError: string | null
      command?: IntakeTurnResult['command']
    }

export interface RunIntakeTurnArgs {
  session: IntakeSession
  userTurn: string
  provider: AIProvider
  store: QuilStore
  /** Page scope: the orchestrator's project-scoped command is re-scoped. */
  signal?: AbortSignal
  scope?: { kind: 'page'; pageId: PageId }
}

export async function runIntakeTurn(args: RunIntakeTurnArgs): Promise<IntakeTurnOutcome> {
  const { session, userTurn, provider, store, scope } = args

  let result: IntakeTurnResult
  try {
    const snapshot = store.getState()
    const input = scope ? { ...session, slots: new Map([...(snapshot.pageIntake.get(scope.pageId)?.slots ?? [])].filter(([,answer])=>!answer.stale)),
      summary: JSON.stringify(designContext(store, scope.pageId).input) } : { ...session }
    result = await request(store,'intake',args.signal, signal =>
      step(structuredClone(input), userTurn, provider, snapshot.rev, signal, scope?.pageId))
    if (store.getState() !== snapshot || store.closedSignal.aborted) return {kind:'provider-failure',message:'Workspace changed. Retry the turn.'}
    args.signal?.throwIfAborted()
  } catch (err) {
    return { kind: 'provider-throw', error: err instanceof TypeError ? new TypeError('Invalid intake request') : failure(err,scope?.pageId ?? 'intake') }
  }

  // The provider reported a failure with a fallback question. Continuing
  // would fake the turn — surface it and let the user Retry (SCR-003
  // revised: no mock, no offline fallback, never silent).
  if(result.failureCode){
    const cause=failure({code:result.failureCode},scope?.pageId??'intake')
    return {kind:'provider-failure',message:cause.message,cause}
  }
  if (result.error) {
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
    command: result.command,
    session: commandError ? session : result.session,
    question: result.question ?? null,
    done: result.done,
    commandError,
  }
}
