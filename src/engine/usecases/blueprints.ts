import { z } from 'zod'
import { pageIdSchema, type PageId } from '../../core/ids'
import { pageSpecSchema, type PageSpec } from '../../core/specs'
import { patternNames } from '../../core/section-patterns'
import { specSectionSchema, pageSpecResponseSchema } from '../../modules/intake/schemas'
import type { AIProvider } from '../../modules/intake/provider'
import type { QuilStore } from '../store'
import { designContext } from './design-context'
import { failure, GenerationFailure, request } from './request'
import { buildPageSpecFromSuggestion } from './page-spec'

// The adapter expands composite patterns into standard element slots.
const response = pageSpecResponseSchema.extend({
  sections: z
    .array(specSectionSchema.extend({ pattern: z.enum(patternNames).optional() }))
    .min(1)
    .max(20),
})
type Job = {
  id: PageId
  status: 'queued' | 'running' | 'ready' | 'failed' | 'cancelled' | 'stale'
  spec?: PageSpec
  error?: GenerationFailure
}
type Model = Pick<AIProvider, 'generatePageSpec'>

export function blueprints(store: QuilStore, selected: PageId[], model: Model | null, signal?: AbortSignal) {
  const state = store.getState()
  const parsed = z.array(pageIdSchema).min(1).max(32).safeParse(selected)
  if (!parsed.success) throw new GenerationFailure('STALE', 'pages')
  const ids = [...new Set(parsed.data)]
  if (
    ids.length > 12 ||
    ids.some((id) => !state.pages.has(id) || state.pageSpecs.get(id)?.status === 'approved')
  ) {
    throw new GenerationFailure('STALE', 'pages')
  }
  const jobs: Job[] = ids.map((id) => ({ id, status: 'queued' }))
  const running = new Map<PageId, AbortController>()
  const listeners = new Set<() => void>()
  const waiters = new Set<() => void>()
  const changed = () => store.closedSignal.aborted || state !== store.getState()
  function notify() {
    for (const listener of listeners) {
      try {
        listener()
      } catch {
        console.error('Blueprint progress listener failed.')
      }
    }
  }
  function cancel(id?: PageId) {
    for (const job of jobs) {
      if (id && job.id !== id) continue
      if (job.status === 'queued' || job.status === 'running') {
        job.status = 'cancelled'
        running.get(job.id)?.abort()
      }
    }
    notify()
  }
  const stop = () => {
    cancel()
  }
  async function generate(job: Job, controller: AbortController) {
    const { id } = job
    try {
      const context = designContext(store, id)
      // Capture user-owned fields before handing a disposable input to the adapter.
      const pageName = context.input.pageName
      const purpose = Object.prototype.hasOwnProperty.call(context.input.answers, 'page.purpose')
        ? context.input.answers['page.purpose']
        : undefined
      const adapter = model
      if (!adapter) throw new GenerationFailure('CONFIGURATION', id)
      const raw = await request(store, 'blueprint-' + id, controller.signal, (signal) =>
        adapter.generatePageSpec(context.input, signal),
      )
      if (controller.signal.aborted || changed()) throw new GenerationFailure('STALE', id)
      const suggested = response.parse(raw)
      const mapped = buildPageSpecFromSuggestion({
        suggested: { ...suggested, name: pageName, purpose: purpose ?? suggested.purpose },
        pageId: id,
        pageName,
        intakeRev: state.intakeRev,
      })
      if (!mapped.ok) throw new GenerationFailure('INVALID_RESPONSE', id)
      job.spec = pageSpecSchema.parse(mapped.spec)
      job.status = 'ready'
    } catch (error) {
      const reason = failure(error, id)
      if (job.status !== 'cancelled') {
        job.error = reason
        job.status =
          changed() || reason.code === 'STALE' ? 'stale' : reason.code === 'ABORTED' ? 'cancelled' : 'failed'
      }
    } finally {
      running.delete(id)
      pump()
    }
  }
  function pump() {
    if (signal?.aborted) stop()
    for (const job of jobs) {
      if (job.status !== 'queued') continue
      if (changed()) {
        job.status = 'stale'
        continue
      }
      if (running.size >= 2) break
      const controller = new AbortController()
      running.set(job.id, controller)
      job.status = 'running'
      void generate(job, controller)
    }
    if (!running.size) {
      signal?.removeEventListener('abort', stop)
      for (const resolve of waiters) resolve()
      waiters.clear()
    }
    notify()
  }
  function start() {
    signal?.addEventListener('abort', stop, { once: true })
    pump()
  }
  start()
  return {
    cancel,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read: () =>
      jobs.map((job) => {
        if (changed() && job.status !== 'cancelled')
          return { id: job.id, status: 'stale' as const, spec: undefined }
        const { error, ...result } = job
        return {
          ...structuredClone(result),
          error: error && new GenerationFailure(error.code, job.id),
          baseRev: state.rev,
        }
      }),
    done: () => (running.size ? new Promise<void>((resolve) => waiters.add(resolve)) : Promise.resolve()),
    retry(id: PageId, replacement?: Model) {
      const job = jobs.find((j) => j.id === id)
      if (
        !job ||
        changed() ||
        signal?.aborted === true ||
        running.has(id) ||
        !['failed', 'cancelled'].includes(job.status)
      )
        return false
      if (replacement) model = replacement
      delete job.error
      job.status = 'queued'
      start()
      return true
    },
  }
}
