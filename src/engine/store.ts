import type { ApplyResult, ProjectState } from '../core'
import { applyCommand } from '../core/apply'
import { projectRepository } from '../persistence'
import { PersistenceError } from '../persistence/repository'
import { cloudSyncCoordinator } from '../persistence/sync'
import { loadRemoteProjectState } from './cloud'

/** Max time a persistence operation may block before the tab gives up. */
const PERSISTENCE_TIMEOUT_MS = 10000

/** Retry policy for a failed flush: bounded, with capped exponential backoff. */
const MAX_FLUSH_RETRIES = 5
const RETRY_BASE_MS = 500
const RETRY_MAX_MS = 8000

/** Race a storage promise against a timeout so no IndexedDB call can hang a tab forever. */
function withTimeout<T>(promise: Promise<T>, ms: number = PERSISTENCE_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | null = null
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Persistence timed out after ${ms}ms`)), ms)
  })
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer)
  })
}

/**
 * Explicit lifecycle of a QuilStore instance:
 * - uninitialized: created, init() not started. Commands apply in memory only.
 * - initializing: init() is running. Commands apply in memory; persistence is
 *   deferred until the outcome is known, so a half-loaded project is never
 *   overwritten by a stale snapshot.
 * - ready: project loaded (or freshly created by the intake flow) and this tab
 *   holds the write lock. Commands persist.
 * - not-found: the route id is valid but no project was ever persisted for it.
 *   Nothing is created implicitly (see design_plan §5: never create a project
 *   by visiting a missing URL) and dispatch fails closed with BLOCKED.
 * - error: load/init failed. Dispatch fails closed with BLOCKED until a
 *   successful retry/recovery.
 */
export type StoreLifecycle = 'uninitialized' | 'initializing' | 'ready' | 'not-found' | 'error'

export class QuilStore {
  private state: ProjectState
  private listeners = new Set<() => void>()
  private pendingOps: Array<{ commandId: string; baseRev: number; command: any; timestamp: number }> = []
  private flushTimer: ReturnType<typeof setTimeout> | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private flushRetries = 0
  private initPromise: Promise<void> | null = null
  private lifecycle: StoreLifecycle = 'uninitialized'
  private initError: unknown = null
  /** Set by dispose(): the store must never write again after that. */
  private disposed = false

  constructor(initialState: ProjectState) {
    this.state = initialState
  }

  /** Start initialization. Concurrent and repeat calls share one in-flight run. */
  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.doInit()
    }
    return this.initPromise
  }

  private async doInit(): Promise<void> {
    this.lifecycle = 'initializing'
    try {
      await withTimeout(projectRepository.init())
      // Try to become the write leader for this project (multi-tab safety).
      await withTimeout(projectRepository.ensureLeader(this.state.projectId))
      // Restore saved work. A valid id with no persisted project is reported
      // as not-found: creation is the intake flow's explicit job
      // (IntakeFlow writes the snapshot before navigating to /p/:id).
      const saved = await withTimeout(projectRepository.load(this.state.projectId))
      if (saved) {
        this.state = saved
        this.listeners.forEach((cb) => cb())
        this.lifecycle = 'ready'
      } else {
        // Second-device recovery: the project may exist in the authenticated
        // user's cloud copy even though this browser has never cached it.
        // No session / no cloud configured resolves null fast, so local-only
        // behaviour (and all existing tests) is unchanged.
        let remote: ProjectState | null = null
        try {
          remote = await loadRemoteProjectState(this.state.projectId)
        } catch (remoteErr) {
          // A cloud timeout or incompatible payload must not be reported as
          // 'not-found' (that would lie); it is a typed load error.
          this.initError = remoteErr
          this.pendingOps = []
          this.lifecycle = 'error'
          throw remoteErr
        }
        if (remote) {
          this.state = remote
          this.listeners.forEach((cb) => cb())
          this.lifecycle = 'ready'
        } else {
          // Drop any commands queued before initialization finished: there is no
          // project to persist them into, and persisting the placeholder state
          // would silently create one.
          this.pendingOps = []
          this.lifecycle = 'not-found'
        }
      }
    } catch (err) {
      this.initError = err
      this.pendingOps = []
      this.lifecycle = 'error'
      throw err
    } finally {
      if (this.lifecycle === 'ready') {
        this.scheduleFlush()
      }
    }
  }

  /** Current lifecycle state. Components gate rendering and dispatch on it. */
  getLifecycle(): StoreLifecycle {
    return this.lifecycle
  }

  /** The error that made init fail, for typed recovery UIs. May be a PersistenceError. */
  getInitError(): unknown {
    return this.initError
  }

  /** True when the error that failed init is a typed PersistenceError. */
  isPersistenceError(err: unknown): err is PersistenceError {
    return err instanceof PersistenceError
  }

  getState(): ProjectState {
    return this.state
  }

  getSnapshot(): ProjectState {
    return this.state
  }

  subscribe(callback: () => void): () => void {
    this.listeners.add(callback)
    return () => {
      this.listeners.delete(callback)
    }
  }

  /** True if this tab holds the write lock (leader). Read-only otherwise. */
  isLeader(): boolean {
    return projectRepository.isLeader(this.state.projectId)
  }

  /** Current save status for this project. */
  getSaveStatus(): 'saved' | 'saving' | 'unsaved' | 'error' {
    return projectRepository.getSaveStatus(this.state.projectId)
  }

  /** Subscribe to a narrow slice of state. The callback only fires when the
   * selected slice changes (Object.is comparison), enabling components to
   * re-render only when their own data changes. */
  subscribeSlice<T>(selector: (state: ProjectState) => T, onChange: () => void): () => void {
    // Initialize the baseline at subscribe time: the listener fires only when
    // the slice actually changes afterwards (no spurious first notification).
    let lastValue = selector(this.state)
    return this.subscribe(() => {
      const current = selector(this.state)
      if (!Object.is(lastValue, current)) {
        lastValue = current
        onChange()
      }
    })
  }
  onSaveStatus(listener: (status: 'saved' | 'saving' | 'unsaved' | 'error') => void): () => void {
    return projectRepository.subscribe(this.state.projectId, listener)
  }

  /**
   * Dispatch one command through the single command bus. Returns ApplyResult.
   *
   * Fails closed (no state change) when this tab must not write:
   * - not-found / error lifecycle: there is nothing (or something unrecoverable)
   *   behind this store; persisting anything would corrupt or fabricate state.
   * - ready lifecycle without the write lock: another tab owns the project.
   */
  dispatch(command: unknown): ApplyResult {
    if (this.disposed) {
      // Disposed (unmount, navigation or sign-out): no state is reachable
      // through a disposed store, and no persistence may be scheduled.
      return {
        ok: false,
        error: {
          code: 'BLOCKED',
          rule: 'store-disposed',
          target: 'store',
          message: 'This store was disposed; open the project again to continue editing.',
        },
      }
    }
    if (this.lifecycle === 'not-found' || this.lifecycle === 'error') {
      return {
        ok: false,
        error: {
          code: 'BLOCKED',
          rule: 'store-lifecycle',
          target: 'store',
          message:
            this.lifecycle === 'not-found'
              ? 'No project exists for this id; nothing can be dispatched until a project is created through the intake flow.'
              : 'The store failed to load this project; commands are blocked until recovery.',
        },
      }
    }
    if (this.lifecycle === 'ready' && !this.isLeader()) {
      return {
        ok: false,
        error: {
          code: 'READ_ONLY',
          rule: 'single-writer',
          target: 'store',
          message: 'Another tab is editing this project; this tab is read-only.',
        },
      }
    }

    const result = applyCommand(this.state, command)
    if (!result.ok) {
      return result
    }

    const committedCommand = command as { commandId: string; baseRev: number }
    this.pendingOps.push({
      commandId: committedCommand.commandId,
      baseRev: committedCommand.baseRev,
      command,
      timestamp: Date.now(),
    })
    // While initializing, persistence is deferred: the outcome of load is not
    // known yet and a flush here could write a stale base snapshot.
    if (this.lifecycle !== 'initializing') {
      this.scheduleFlush()
    }

    this.state = result.state
    this.listeners.forEach((cb) => cb())
    return result
  }

  getElement(id: string) {
    return this.state.nodes.get(id as never)
  }

  /** Stop timers, release the write lock and fail the store closed. Called
   * on unmount/navigation (another project or tab may take the lock) and on
   * sign-out (no further writes may reach any storage through this store). */
  dispose(): void {
    this.disposed = true
    if (this.flushTimer) {
      clearTimeout(this.flushTimer)
      this.flushTimer = null
    }
    if (this.retryTimer) {
      clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
    // Best-effort final flush: splice happens synchronously inside flush()
    // before its first await, so the ops are already handed off when close()
    // clears the queue below.
    void projectRepository.flush(this.state.projectId).catch(() => {
      // Status is already 'error' via the repository; nothing else to do here.
    })
    projectRepository.close(this.state.projectId)
    this.listeners.clear()
  }

  private scheduleFlush(): void {
    if (this.disposed || this.flushTimer) return
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null
      this.flush()
    }, 300)
  }

  private retryDelay(): number {
    return Math.min(RETRY_BASE_MS * 2 ** this.flushRetries, RETRY_MAX_MS)
  }

  private scheduleFlushRetry(): void {
    if (this.flushRetries >= MAX_FLUSH_RETRIES) {
      // Bounded: stop retrying. Pending ops are retained (recoverable on the
      // next dispatch or visibility flush); save status stays 'error' so the
      // UI can offer recovery instead of pretending progress is being made.
      return
    }
    if (this.retryTimer) return
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null
      this.flush()
    }, this.retryDelay())
  }

  private async flush(): Promise<void> {
    if (this.pendingOps.length === 0) return
    const pending = this.pendingOps.splice(0, this.pendingOps.length)
    try {
      // The repository writes the initial snapshot itself when a project was
      // created in this session (IntakeFlow persists before navigating), so
      // ops are always replayed onto the stored snapshot here.
      await withTimeout(projectRepository.appendOps(this.state.projectId, pending))
      this.flushRetries = 0
      // Cloud sync is queued AFTER the local write acknowledged: a cloud
      // failure can never endanger a locally committed change, and no network
      // work is added to the command interaction path. Fire-and-forget.
      cloudSyncCoordinator.queueOps(this.state.projectId, pending, this.state)
    } catch (err) {
      console.error('Persistence flush failed:', err)
      this.pendingOps.unshift(...pending)
      this.flushRetries += 1
      // Bounded retry with backoff; a later successful flush sets 'saved' and
      // clears the error state. After MAX_FLUSH_RETRIES the retry loop stops
      // and the retained ops wait for the next dispatch or visibility flush.
      this.scheduleFlushRetry()
    }
  }
}
