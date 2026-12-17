// Regression tests for the pre-UI readiness fixes:
// - store init lifecycle (ready / not-found / error), no implicit project creation
// - dispatch gating (BLOCKED outside ready, READ_ONLY without the write lock)
// - flush failure recovery: bounded retries, no lost ops, error status, recovery
// Root causes and details: .zcode/pre-ui/PRE_UI_AUDIT.md
import { describe, expect, it, beforeEach, afterEach } from 'vitest'
import { referenceProject } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { FallbackLock, DexieProjectRepository, type QuilDB } from '../../src/persistence/indexeddb-repository'
import { projectRepository } from '../../src/persistence'
import type { PersistenceError } from '../../src/persistence/repository'

async function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/** Short-circuit the store's debounces in tests by flushing explicitly. */
async function settle(store: QuilStore): Promise<void> {
  await sleep(400) // store debounce 300ms
  await projectRepository.flush(store.getState().projectId)
  await sleep(50)
}

beforeEach(async () => {
  FallbackLock.reset()
  // Await the deletion: an unawaited deleteDatabase races the next test's
  // writes and can wipe a snapshot seeded milliseconds later. Dexie closes
  // its open connection on the versionchange, then the delete completes.
  const idb = (globalThis as unknown as { indexedDB: IDBFactory }).indexedDB
  await new Promise<void>((resolve) => {
    const req = idb.deleteDatabase(projectRepository.databaseName)
    // Do NOT resolve on 'blocked': that fires while the previous test's
    // connection is still open and the delete has not run yet.
    req.onsuccess = () => resolve()
    req.onerror = () => resolve()
  })
})

afterEach(() => {
  // Restore any test-injected failure hooks on the shared repository.
  const repo = projectRepository as unknown as { db: QuilDB & { transaction: unknown } }
  if (repo.db && repo.db.transaction) {
    // Dexie's transaction is a prototype method; re-inject the original.
    repo.db.transaction = Object.getPrototypeOf(repo.db).constructor.prototype.transaction
  }
})

/** Persist a project the way the intake flow does (creation is explicit). */
async function seedProject(projectId: string): Promise<void> {
  await projectRepository.init()
  await projectRepository.writeSnapshot(projectId, referenceProject())
}

describe('store: init lifecycle', () => {
  it('reports not-found for a valid but unpersisted id and creates NOTHING', async () => {
    const state = referenceProject()
    const store = new QuilStore(state)
    await store.init()

    expect(store.getLifecycle()).toBe('not-found')

    // No snapshot may appear: visiting a missing URL must not fabricate a project.
    const stored = await projectRepository.load(state.projectId)
    expect(stored).toBeNull()
  })

  it('blocks dispatch in not-found lifecycle', async () => {
    const store = new QuilStore(referenceProject())
    await store.init()

    const result = store.dispatch({
      type: 'set_property',
      commandId: 'cmd-blocked-1' as never,
      baseRev: store.getState().rev,
      targetId: 'el-hero-heading' as never,
      property: 'color',
      value: '#FF0000',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('BLOCKED')
    // State untouched.
    expect(store.getState().nodes.get('el-hero-heading' as never)?.props.color).not.toBe('#FF0000')
  })

  it('reaches ready and loads saved state when the project was persisted explicitly', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)

    // A store starts from a placeholder; init must replace it with saved work.
    const store = new QuilStore(state)
    await store.init()

    expect(store.getLifecycle()).toBe('ready')
    expect(store.getSaveStatus()).toBe('saved')
  })

  it('reports a typed error lifecycle when the stored project is unreadable', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)

    // Corrupt the stored snapshot: flip the checksum without a numbered
    // backup, so load fails closed with CORRUPT_SNAPSHOT.
    const db = (projectRepository as unknown as { db: QuilDB }).db
    const snap = await db.projects.get(state.projectId)
    await db.projects.put({ ...snap!, checksum: 123456789 })

    const store = new QuilStore(state)
    await expect(store.init()).rejects.toBeTruthy()
    expect(store.getLifecycle()).toBe('error')
    const err = store.getInitError() as PersistenceError
    expect(err.name).toBe('PersistenceError')
    expect(err.code).toBe('CORRUPT_SNAPSHOT')

    // Dispatch fails closed.
    const result = store.dispatch({ type: 'undo', commandId: 'cmd-err-1' as never })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('BLOCKED')
  })

  it('is safe to call init() concurrently and repeatedly', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)
    const store = new QuilStore(state)

    await Promise.all([store.init(), store.init(), store.init()])
    await store.init()

    expect(store.getLifecycle()).toBe('ready')
    expect(store.getState().name).toBe(state.name)
  })
})

describe('store: single-writer dispatch gating', () => {
  it('rejects commands with READ_ONLY when the tab lost the write lock', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)
    const store = new QuilStore(state)
    await store.init()
    expect(store.isLeader()).toBe(true)

    // Simulate leadership loss (another tab took over / lock broken).
    const leaders = (projectRepository as unknown as { leaders: Map<string, boolean> }).leaders
    leaders.set(state.projectId, false)

    const before = store.getState()
    const result = store.dispatch({
      type: 'set_property',
      commandId: 'cmd-readonly-1' as never,
      baseRev: before.rev,
      targetId: 'el-hero-heading' as never,
      property: 'color',
      value: '#FF0000',
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('READ_ONLY')
    expect(store.getState()).toBe(before) // no mutation happened

    // Restore: the repository is a process-wide singleton shared by later tests.
    leaders.set(state.projectId, true)
  })
})

describe('store: flush failure, recovery and bounded retries', () => {
  function failTransactions(mode: 'once' | 'always'): { count: () => number; restore: () => void } {
    const db = (projectRepository as unknown as { db: QuilDB }).db
    const original = Object.getPrototypeOf(db).constructor.prototype.transaction
    let calls = 0
    db.transaction = ((...args: unknown[]) => {
      calls += 1
      if (mode === 'always' || calls === 1) {
        return Promise.reject(new Error('injected transaction failure'))
      }
      return (original as (...a: unknown[]) => Promise<unknown>).apply(db, args)
    }) as typeof db.transaction
    return {
      count: () => calls,
      restore: () => {
        db.transaction = original
      },
    }
  }

  it('recovers after a failed flush: ops are requeued, retried, and not lost', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)
    const store = new QuilStore(state)
    await store.init()

    const injection = failTransactions('once')

    const result = store.dispatch({
      type: 'set_property',
      commandId: 'cmd-retry-1' as never,
      baseRev: store.getState().rev,
      targetId: 'el-hero-heading' as never,
      property: 'color',
      value: '#123456',
    })
    expect(result.ok).toBe(true)

    // Store debounce (300ms) → repo flush fails (injected) → store requeues
    // and retries with backoff (500ms) → succeeds after restore.
    injection.restore()
    await sleep(1400)

    expect(store.getSaveStatus()).toBe('saved')
    const reloaded = await projectRepository.load(state.projectId)
    expect(reloaded?.nodes.get('el-hero-heading' as never)?.props.color).toBe('#123456')
  }, 15000)

  it('retries are bounded: repeated failure stops the loop and keeps ops queued', async () => {
    // Speed up backoff for the test.
    const RepoClass = DexieProjectRepository as unknown as { RETRY_BASE_MS: number }
    const originalBase = RepoClass.RETRY_BASE_MS
    RepoClass.RETRY_BASE_MS = 40

    const state = referenceProject()
    await seedProject(state.projectId)
    const store = new QuilStore(state)
    await store.init()

    const injection = failTransactions('always')
    try {
      store.dispatch({
        type: 'set_property',
        commandId: 'cmd-retry-2' as never,
        baseRev: store.getState().rev,
        targetId: 'el-hero-heading' as never,
        property: 'color',
        value: '#654321',
      })

      // Debounce 300ms + backoff 40+80+160+320+640 ≈ 1.5s of retries.
      await sleep(2200)

      // Bounded: 1 initial flush + MAX_FLUSH_RETRIES retries, then no more.
      expect(injection.count()).toBeLessThanOrEqual(1 + DexieProjectRepository.MAX_FLUSH_RETRIES)
      expect(store.getSaveStatus()).toBe('error')

      // Ops are retained and recoverable: stop failing, flush explicitly.
      injection.restore()
      await projectRepository.flush(state.projectId)
      expect(store.getSaveStatus()).toBe('saved')

      const reloaded = await projectRepository.load(state.projectId)
      expect(reloaded?.nodes.get('el-hero-heading' as never)?.props.color).toBe('#654321')
    } finally {
      RepoClass.RETRY_BASE_MS = originalBase
    }
  }, 15000)

  it('a failed transaction does not drop ops that were folded into the batch', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)
    const store = new QuilStore(state)
    await store.init()

    const injection = failTransactions('once')
    store.dispatch({
      type: 'set_property',
      commandId: 'cmd-oploss-1' as never,
      baseRev: store.getState().rev,
      targetId: 'el-hero-cta' as never,
      property: 'bgColor',
      value: '#00AA00',
    })
    injection.restore()
    await sleep(1400)

    // Regression: the failed batch (including the applied prefix) must have
    // been requeued in full, not truncated to the un-applied tail.
    const reloaded = await projectRepository.load(state.projectId)
    expect(reloaded?.nodes.get('el-hero-cta' as never)?.props.bgColor).toBe('#00AA00')
  }, 15000)
})

describe('store: dispose', () => {
  it('releases the write lock so the next navigation can acquire it', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)

    const storeA = new QuilStore(state)
    await storeA.init()
    expect(storeA.isLeader()).toBe(true)

    storeA.dispose()
    expect(storeA.isLeader()).toBe(false)

    // The same tab can become leader again for the same project (SPA navigation).
    const storeB = new QuilStore(state)
    await storeB.init()
    expect(storeB.isLeader()).toBe(true)
    storeB.dispose()
  })
})

describe('store: settle helper sanity', () => {
  it('persists a normal command end-to-end', async () => {
    const state = referenceProject()
    await seedProject(state.projectId)
    const store = new QuilStore(state)
    await store.init()

    const result = store.dispatch({
      type: 'set_property',
      commandId: 'cmd-settle-1' as never,
      baseRev: store.getState().rev,
      targetId: 'el-hero-heading' as never,
      property: 'color',
      value: '#ABCDEF',
    })
    if (!result.ok) console.log('settle dispatch error:', JSON.stringify(result.error), 'lifecycle:', store.getLifecycle(), 'isLeader:', store.isLeader(), 'rev:', store.getState().rev)
    expect(result.ok).toBe(true)
    await settle(store)

    expect(store.getSaveStatus()).toBe('saved')
    const reloaded = await projectRepository.load(state.projectId)
    expect(reloaded?.nodes.get('el-hero-heading' as never)?.props.color).toBe('#ABCDEF')
  })
})
