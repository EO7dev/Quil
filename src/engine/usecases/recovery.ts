import type { QuilStore } from '../store'
import { runIntakeTurn, type RunIntakeTurnArgs, type IntakeTurnOutcome } from './intake-turn'
import { proposeCandidates, type ProposeCandidatesArgs, type ProposeVariantsResult } from './variants'
import { GenerationFailure, failure } from './request'

type Inputs<T> = Omit<T, 'store' | 'provider' | 'signal'>
export type GenerationInput =
  ({ kind: 'variants' } & Inputs<ProposeCandidatesArgs>) | ({ kind: 'intake' } & Inputs<RunIntakeTurnArgs>)
type Model = RunIntakeTurnArgs['provider'] | ProposeCandidatesArgs['provider'] | null
type Result =
  | { ok: false; error: GenerationFailure }
  | {
      ok: true
      result: Extract<ProposeVariantsResult, { ok: true }> | Extract<IntakeTurnOutcome, { kind: 'advanced' }>
    }
type Entry = {
  snapshot: ReturnType<QuilStore['getState']>
  input: GenerationInput
  pending?: Promise<Result>
  controller: AbortController
}
const entries = new WeakMap<QuilStore, Entry>()

export function discardGeneration(store: QuilStore) {
  const old = entries.get(store)
  entries.delete(store)
  old?.controller.abort()
}

async function perform(store: QuilStore, entry: Entry, model: Model): Promise<Result> {
  const { input, controller } = entry
  const target = input.kind === 'variants' ? input.target.id : (input.scope?.pageId ?? 'intake')
  try {
    if (store.closedSignal.aborted || entry.snapshot !== store.getState())
      throw new GenerationFailure('STALE', target)
    if (!model) throw new GenerationFailure('CONFIGURATION', target)
    if (input.kind === 'variants') {
      if (!('proposeVariants' in model)) throw new GenerationFailure('CONFIGURATION', target)
      const result = await proposeCandidates({ ...input, store, provider: model, signal: controller.signal })
      if (!result.ok) {
        if (result.error.code === 'PROVIDER_ERROR') throw result.error.cause
        if (result.error.code === 'ABORTED') throw new GenerationFailure('ABORTED', target)
        throw new GenerationFailure(result.error.reason ?? 'INVALID_RESPONSE', target)
      }
      if (!result.candidates.length) throw new GenerationFailure('NO_CHANGES', target)
      return { ok: true, result }
    }
    if (!('planIntakeTurn' in model)) throw new GenerationFailure('CONFIGURATION', target)
    const result = await runIntakeTurn({ ...input, store, provider: model, signal: controller.signal })
    if (result.kind === 'provider-throw') throw result.error
    if (result.kind === 'provider-failure')
      throw result.cause ?? new GenerationFailure('INVALID_RESPONSE', target)
    if (result.commandError) throw new GenerationFailure('STALE', target)
    return { ok: true, result }
  } catch (err) {
    const stale = store.closedSignal.aborted || store.getState() !== entry.snapshot
    return { ok: false, error: stale ? new GenerationFailure('STALE', target) : failure(err, target) }
  }
}

export function retryGeneration(store: QuilStore, model: Model): Promise<Result> {
  const entry = entries.get(store)
  if (!entry) return Promise.resolve({ ok: false, error: new GenerationFailure('STALE', 'generation') })
  if (entry.pending) return entry.pending
  entry.pending = perform(store, entry, model).then((result) => {
    entry.pending = undefined
    if (
      entries.get(store) === entry &&
      (result.ok || ['STALE', 'ABORTED', 'NO_CHANGES'].includes(result.error.code))
    )
      entries.delete(store)
    return result
  })
  return entry.pending
}

const watched = new WeakSet<QuilStore>()
export function runGeneration(store: QuilStore, input: GenerationInput, model: Model): Promise<Result> {
  discardGeneration(store)
  if (store.closedSignal.aborted)
    return Promise.resolve({ ok: false, error: new GenerationFailure('STALE', 'generation') })
  if (!watched.has(store)) {
    watched.add(store)
    store.closedSignal.addEventListener(
      'abort',
      () => {
        discardGeneration(store)
      },
      { once: true },
    )
  }
  try {
    const intent =
      input.kind === 'variants'
        ? {
            kind: input.kind,
            target: input.target,
            variation: input.variation,
            layoutOnly: input.layoutOnly,
            instruction: input.instruction,
          }
        : { kind: input.kind, session: input.session, scope: input.scope, userTurn: input.userTurn }
    const text = input.kind === 'variants' ? input.instruction : input.userTurn
    if (typeof text !== 'string' || text.length > (input.kind === 'variants' ? 8192 : 2000))
      throw new GenerationFailure('CONTEXT_LIMIT', 'generation')
    entries.set(store, {
      snapshot: store.getState(),
      input: structuredClone(intent),
      controller: new AbortController(),
    })
    return retryGeneration(store, model)
  } catch (err) {
    return Promise.resolve({ ok: false, error: failure(err, 'generation') })
  }
}
