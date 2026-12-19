import { pageSlotDefs, validateSlotValue } from '../../core/intake-schema'
import { pageContext, confirmedPurpose } from '../../core/page-context'
import type { PageId, ProjectState } from '../../core'
import type { QuilStore } from '../store'
import { GenerationFailure } from './request'
import { fitsPrompt } from '../../core/prompt-budget'

function build(state: ProjectState, id: PageId) {
  const input = pageContext(state, id)
  const local = state.pageIntake.get(id)
  const sources: Record<string, string> = {}
  const remaining = []
  const excluded = new Set<string>()
  for (const def of Object.values(pageSlotDefs)) {
    const slot = local?.slots.get(def.key)
    const planned = def.key === 'purpose' && !slot
    const source = state.pageSpecs.get(id)?.status === 'approved' ? 'approved' : 'sitemap'
    const value = planned ? confirmedPurpose(state, id) : slot?.value
    if (
      !slot?.stale &&
      (planned || slot?.basis === 'stated') &&
      validateSlotValue(def, value).ok &&
      (typeof value !== 'string' || value.trim()) &&
      (!Array.isArray(value) || value.length)
    ) {
      sources[def.key] = planned ? source : 'page'
    } else {
      excluded.add('page.' + def.key)
      if (slot?.stale === true || def.required || !slot?.asked)
        remaining.push({ key: def.key, required: def.required, question: def.fallbackQuestion })
    }
  }
  if (excluded.size) {
    input.answers = Object.fromEntries(Object.entries(input.answers).filter(([key]) => !excluded.has(key)))
  }
  if (!fitsPrompt(input)) delete input.answers.references
  if (!fitsPrompt(input)) throw new GenerationFailure('CONTEXT_LIMIT', id)
  return { input, remaining, sources }
}

type Entry = { state: ProjectState; data: ReturnType<typeof build> }
const cache = new WeakMap<QuilStore, Map<PageId, Entry>>()
export function designContext(store: QuilStore, id: PageId) {
  const state = store.getState()
  if (store.closedSignal.aborted || !state.pages.has(id)) throw new GenerationFailure('STALE', id)
  let pages = cache.get(store)
  if (!pages) {
    pages = new Map()
    cache.set(store, pages)
    store.closedSignal.addEventListener('abort', () => cache.delete(store), { once: true })
  }
  const prev = pages.get(id)
  const old = prev?.state
  const same =
    old &&
    old.projectId === state.projectId &&
    old.pages === state.pages &&
    old.pageSpecs === state.pageSpecs &&
    old.decisions === state.decisions &&
    old.pageIntake.get(id) === state.pageIntake.get(id) &&
    // Other pages contribute their purpose only, never their interview answers.
    (old.pageIntake === state.pageIntake ||
      [...state.pages.keys()].every(
        (page) => confirmedPurpose(old, page) === confirmedPurpose(state, page),
      )) &&
    old.intake === state.intake &&
    old.facts === state.facts &&
    old.brief === state.brief &&
    old.turnRecords === state.turnRecords
  const data = same ? prev.data : build(state, id)
  pages.delete(id)
  if (pages.size >= 12) {
    const oldest = pages.keys().next()
    if (!oldest.done) pages.delete(oldest.value)
  }
  pages.set(id, { state, data })
  return {
    ...structuredClone(data),
    id,
    revision: state.rev,
    intakeRev: state.intakeRev,
    specVersion: state.pageSpecs.get(id)?.version ?? 0,
  }
}
