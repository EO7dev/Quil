import Dexie, { type Table } from 'dexie'
import type { IntakeStatus, PageId, ProjectState } from '../core'
import type { DesignCommand } from '../core/commands'
import type { TurnRecord } from '../core/intake-schema'
import { applyCommand } from '../core/apply'
import {
  ProjectRepository,
  CommittedOp,
  ProjectSummary,
  SaveStatus,
  PersistenceError,
} from './repository'
import type { CloudSyncCoordinator } from './sync'
import { saveStatusStore } from './save-status'
import { SCHEMA_VERSION, migrate } from './migration'
import { mapEntries, rebuildMap } from './serialize'

const DB_NAME = 'Quil'
const DB_VERSION = 2
const SNAPSHOT_EVERY = 50 // write a numbered snapshot every N ops

// FNV-1a checksum for snapshot integrity verification.
//
// The multiply must be Math.imul: `hash * 0x01000193` is a float multiply that
// loses 32-bit precision, so it produced a different value from the FNV-1a that
// every other writer (and the documented algorithm) computes. Any record
// written by another tool was therefore rejected as corrupt, even when its
// contents were perfectly valid.
function checksum(data: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < data.length; i++) {
    hash ^= data.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) | 0
  }
  return hash >>> 0
}

/**
 * The pre-2026-12 checksum (float multiply). Snapshots written by earlier
 * builds carry this value, so verification accepts either form — otherwise
 * every existing project would become unreadable the moment the algorithm was
 * corrected.
 */
function checksumLegacy(data: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < data.length; i++) {
    hash ^= data.charCodeAt(i)
    hash = (hash * 0x01000193) | 0
  }
  return hash >>> 0
}

/**
 * The canonical, JSON-safe wire format of a project state.
 *
 * Exported so an external writer — a backup tool, an import, another app —
 * can produce a record this loader accepts. Use it instead of stringifying a
 * ProjectState directly: a Map does not survive JSON, so `JSON.stringify(state)`
 * silently drops every page, node and decision.
 */
export function serializeProjectState(state: ProjectState): unknown {
  return {
    schemaVersion: state.schemaVersion,
    projectId: state.projectId,
    name: state.name,
    rev: state.rev,
    pages: [...state.pages.entries()],
    nodes: [...state.nodes.entries()],
    decisions: [...state.decisions.entries()],
    assets: [...state.assets.entries()],
    undoStack: state.undoStack,
    redoStack: state.redoStack,
    seenCommandIds: state.seenCommandIds,
    seenCandidateIds: state.seenCandidateIds,
    nextDecisionSeq: state.nextDecisionSeq,
    brief: state.brief,
    intakeAnswers: [...state.intakeAnswers.entries()],
    intake: [...state.intake.entries()],
    facts: [...state.facts.entries()],
    pageIntake: mapEntries(state.pageIntake).map(([k, v]) => [
      k,
      { slots: mapEntries(v.slots), facts: mapEntries(v.facts) },
    ]),
    intakeStatus: {
      project: state.intakeStatus.project,
      pages: mapEntries(state.intakeStatus.pages),
    },
    intakeRev: state.intakeRev,
    nextFactSeq: state.nextFactSeq,
    seenTurnIds: state.seenTurnIds,
    turnRecords: state.turnRecords,
    startingPageId: state.startingPageId,
    pageSpecs: [...state.pageSpecs.entries()],
    candidateTrail: state.candidateTrail,
  }
}

/**
 * Rebuild a project state from a stored record. Accepts the canonical entry
 * arrays, plain objects, and Maps, so a record written by another tool still
 * loads.
 */
export function deserializeProjectState(data: unknown): ProjectState {
  const d = data as Record<string, unknown>
  return {
    schemaVersion: SCHEMA_VERSION,
    projectId: ((d.projectId as string) ?? '') as never,
    name: (d.name as string) ?? '',
    rev: (d.rev as number) ?? 0,
    pages: rebuildMap<never, unknown>(d.pages),
    nodes: rebuildMap<never, unknown>(d.nodes),
    decisions: rebuildMap<never, unknown>(d.decisions),
    assets: rebuildMap<never, unknown>(d.assets),
    undoStack: (d.undoStack as unknown[]) ?? [],
    redoStack: (d.redoStack as unknown[]) ?? [],
    seenCommandIds: ((d.seenCommandIds as unknown[]) ?? []).map((x) => x as never),
    seenCandidateIds: ((d.seenCandidateIds as unknown[]) ?? []).map((x) => x as never),
    nextDecisionSeq: (d.nextDecisionSeq as number) ?? 1,
    brief: (d.brief as string) ?? '',
    intakeAnswers: rebuildMap<never, never>(d.intakeAnswers),
    intake: rebuildMap<never, never>(d.intake),
    facts: rebuildMap<never, never>(d.facts),
    pageIntake: rebuildMap<never, unknown>(d.pageIntake) && new Map(
      [...rebuildMap<never, unknown>(d.pageIntake).entries()].map(([k, v]) => {
        const pi = (v ?? {}) as { slots?: unknown; facts?: unknown }
        return [k, { slots: rebuildMap<never, never>(pi.slots), facts: rebuildMap<never, never>(pi.facts) }]
      })
    ) as Map<never, unknown>,
    intakeStatus: deserializeIntakeStatus(d.intakeStatus),
    intakeRev: (d.intakeRev as number) ?? 0,
    nextFactSeq: (d.nextFactSeq as number) ?? 1,
    seenTurnIds: ((d.seenTurnIds as unknown[]) ?? []) as string[],
    turnRecords: ((d.turnRecords as unknown[]) ?? []) as TurnRecord[],
    startingPageId: ((d.startingPageId as string) ?? null) as PageId | null,
    pageSpecs: rebuildMap<never, unknown>(d.pageSpecs),
    candidateTrail: ((d.candidateTrail as unknown[]) ?? []) as ProjectState['candidateTrail'],
  } as ProjectState
}

/** A short, safe description of what went wrong while verifying a snapshot. */
function causeMessage(err: unknown): string {
  if (err instanceof Error) return err.message.slice(0, 200)
  return typeof err === 'string' ? err.slice(0, 200) : ''
}

/** Rebuild the intake status from any shape: a Map, entry array, or object. */
function deserializeIntakeStatus(value: unknown): IntakeStatus {
  if (!value || typeof value !== 'object') {
    return { project: 'open', pages: new Map() }
  }
  const raw = value as { project?: IntakeStatus['project']; pages?: unknown }
  return {
    project: raw.project === 'confirmed' ? 'confirmed' : 'open',
    pages: rebuildMap<PageId, IntakeStatus['pages'] extends Map<PageId, infer V> ? V : never>(raw.pages),
  }
}

interface QuilDB extends Dexie {
  projects: Table<StoredProject, string>
  ops: Table<QuilOp, number>
  snapshots: Table<StoredSnapshot, number>
}

// The snapshot and its unacknowledged suffix share a single IndexedDB row.
// Retain one replay base, not a second full project per operation.
interface Journal {
  rev: number | null
  base: StoredProject['state']
  ops: CommittedOp[]
}
interface StoredProject {
  pending?: number
  journal?: Journal
  id: string
  state: ReturnType<typeof serializeProjectState>
  rev: number
  schemaVersion: number
  checksum: number
  updatedAt: number
}

interface QuilOp {
  id?: number
  projectId: string
  seq: number
  commandId: string
  baseRev: number
  command: DesignCommand
  timestamp: number
}

interface StoredSnapshot {
  id?: number
  projectId: string
  seq: number
  state: ReturnType<typeof serializeProjectState>
  rev: number
  schemaVersion: number
  checksum: number
  createdAt: number
}

/**
 * Fallback in-memory lock when navigator.locks is unavailable
 * (single-tab, tests, older browsers). Only one tab can hold it per process.
 */
class FallbackLock {
  private static heldByProject = new Map<string, symbol>()
  private readonly token = Symbol()
  private projectId: string | null = null

  async acquire(projectId: string): Promise<boolean> {
    if (FallbackLock.heldByProject.has(projectId)) return false
    if (this.projectId !== null) return false // already holding a different lock
    FallbackLock.heldByProject.set(projectId, this.token)
    this.projectId = projectId
    return true
  }
  release(): void {
    if (this.projectId) {
      FallbackLock.heldByProject.delete(this.projectId)
      this.projectId = null
    }
  }
  isHeld(projectId: string): boolean {
    return FallbackLock.heldByProject.get(projectId) === this.token
  }
  /** Clear all held locks — for test isolation only. */
  static reset(): void {
    FallbackLock.heldByProject.clear()
  }
}

class DexieProjectRepository implements ProjectRepository {
  private db!: QuilDB
  // Save status lives in the shared saveStatusStore (save-status.ts) — one
  // implementation, one source; the repository is its only writer.
  private listeners = new Map<string, Set<(status: SaveStatus) => void>>()
  private flushTimers = new Map<string, ReturnType<typeof setTimeout>>()
  private pendingOps = new Map<string, CommittedOp[]>()
  private readonly snapshotEvery: number
  private leaders = new Map<string, boolean>()
  private locks = new Map<string, FallbackLock | { release: () => void }>()
  private broadcastChannels = new Map<string, BroadcastChannel>()
  private pageVisibilityHandler: (() => void) | null = null
  private pageHideHandler: (() => void) | null = null
  private initPromise: Promise<void> | null = null
  /** Projects with an in-flight flush, so flush is never re-entered concurrently. */
  private flushing = new Map<string, Promise<void>>()
  private closing = new Map<string, Promise<void>>()
  onCommit?: CloudSyncCoordinator['onCommit']
  /** Consecutive failed flush attempts per project (bounded retry). */
  private flushRetries = new Map<string, number>()
  private retryTimers = new Map<string, ReturnType<typeof setTimeout>>()

  static readonly MAX_FLUSH_RETRIES = 5
  static readonly RETRY_BASE_MS = 500
  static readonly RETRY_MAX_MS = 8000

  readonly databaseName: string

  constructor(snapshotEvery = SNAPSHOT_EVERY, databaseName = DB_NAME) {
    this.databaseName = databaseName
    this.snapshotEvery = snapshotEvery
  }

  async init(): Promise<void> {
    // Idempotent: several stores (and remounts) share this singleton. Opening
    // the DB twice is harmless, but the document-level flush listeners would
    // be registered twice and flush every project twice.
    if (!this.initPromise) {
      this.initPromise = this.doInit().catch((error:unknown)=>{
        this.initPromise=null
        throw error
      })
    }
    await this.initPromise
    // The underlying connection can be closed externally (a versionchange, or
    // a deleteDatabase from another connection, as tests do). Reopen it so
    // subsequent operations succeed instead of failing with DataError.
    if (this.db && !this.db.isOpen()) {
      await this.db.open()
    }
  }

  private async doInit(): Promise<void> {
    this.db = new Dexie(this.databaseName) as QuilDB
    this.db.version(1).stores({
      projects: 'id',
      ops: '++id, projectId, seq',
      snapshots: '++id, projectId, seq',
    })
    this.db.version(DB_VERSION).stores({
      projects: 'id,pending,[updatedAt+id+state.name+schemaVersion]',
    }).upgrade(tx=>tx.table<StoredProject>('projects').toCollection().modify(row=>{
      row.pending=Number(!!row.journal&&(row.journal.rev===null||row.journal.ops.length>0))
    }).then(()=>undefined))
    await this.db.open()

    // Page-level: flush pending ops when the tab becomes hidden or is unloaded.
    this.pageVisibilityHandler = () => {
      if (document.visibilityState === 'hidden') {
        void this.flushAll().catch(() => { /* retained for retry */ })
      }
    }
    this.pageHideHandler = () => {
      void this.flushAll().catch(() => { /* retained for retry */ })
    }
    document.addEventListener('visibilitychange', this.pageVisibilityHandler)
    window.addEventListener('pagehide', this.pageHideHandler)
  }

  statusKey(id: string): string {
    return this.databaseName === DB_NAME ? id : this.databaseName + '/' + id
  }

  private status(projectId: string): SaveStatus {
    return saveStatusStore.getStatus(this.statusKey(projectId))
  }

  private setStatus(projectId: string, status: SaveStatus): void {
    saveStatusStore.setStatus(this.statusKey(projectId), status)
  }

  subscribe(projectId: string, listener: (status: SaveStatus) => void): () => void {
    return saveStatusStore.subscribe(this.statusKey(projectId), listener)
  }

  getSaveStatus(projectId: string): SaveStatus {
    return this.status(projectId)
  }

  isLeader(projectId: string): boolean {
    return this.leaders.get(projectId) ?? false
  }

  // A drain can exceed its caller's deadline while IndexedDB is still
  // working. Keep the queue and single-flight transaction for a safe retry.
  reportDrainFailure(id: string): void {
    if (this.pendingOps.get(id)?.length) this.setStatus(id, 'error')
  }

  drainAndClose(id: string): Promise<void> {
    const closing = this.closing.get(id)
    if (closing) return closing
    if (!this.pendingOps.get(id)?.length && !this.flushing.has(id)) {
      this.close(id)
      return Promise.resolve()
    }
    const done = this.flush(id).then(() => { this.close(id) }).finally(() => this.closing.delete(id))
    this.closing.set(id, done)
    return done
  }

  close(projectId: string): void {
    this.releaseLock(projectId)
    const timer = this.flushTimers.get(projectId)
    if (timer) {
      clearTimeout(timer)
      this.flushTimers.delete(projectId)
    }
    const retryTimer = this.retryTimers.get(projectId)
    if (retryTimer) {
      clearTimeout(retryTimer)
      this.retryTimers.delete(projectId)
    }
    this.flushRetries.delete(projectId)
    this.pendingOps.delete(projectId)
    this.listeners.delete(projectId)
    const bc = this.broadcastChannels.get(projectId)
    if (bc) bc.close()
    this.broadcastChannels.delete(projectId)
  }

  // ── Multi-tab: Web Locks + BroadcastChannel ──────────────────────────

  private async acquireLock(projectId: string): Promise<boolean> {
    const existing = this.locks.get(projectId)
    if (existing) return this.leaders.get(projectId) ?? false

    // A Web Lock lives until the callback promise resolves.
    const locks = typeof navigator === 'undefined' ? undefined : navigator.locks
    if (locks) {
      return new Promise<boolean>((resolve, reject) => {
        void locks.request(this.statusKey(projectId), { ifAvailable: true }, lock => {
          if (!lock) { resolve(false); return }
          return new Promise<void>(release => {
            this.locks.set(projectId, { release })
            this.leaders.set(projectId, true)
            this.setupBroadcastChannel(projectId)
            resolve(true)
          })
        }).catch((error: unknown) => { reject(error instanceof Error ? error : new Error('Lock request failed')) })
      })
    }

    // Fallback: in-memory lock
    const fallback = new FallbackLock()
    const acquired = await fallback.acquire(this.statusKey(projectId))
    this.locks.set(projectId, fallback)
    if (acquired) {
      this.leaders.set(projectId, true)
      this.setupBroadcastChannel(projectId)
    }
    return acquired
  }

  private releaseLock(projectId: string): void {
    const lock = this.locks.get(projectId)
    if (lock) {
      try {
        lock.release()
      } catch {
        // ignore
      }
      this.locks.delete(projectId)
    }
    this.leaders.set(projectId, false)
  }

  private setupBroadcastChannel(projectId: string): void {
    if (typeof BroadcastChannel === 'undefined') return
    if (this.broadcastChannels.has(projectId)) return
    const bc = new BroadcastChannel(this.statusKey(projectId))
    this.broadcastChannels.set(projectId, bc)
    bc.onmessage = (event) => {
      const { type } = event.data || {}
      if (type === 'flush' && !this.leaders.get(projectId)) {
        // Another tab flushed ops; mark unsaved so the UI can reload if needed
        this.setStatus(projectId, 'unsaved')
      }
    }
  }

  private broadcastFlush(projectId: string): void {
    const bc = this.broadcastChannels.get(projectId)
    if (bc) {
      try {
        bc.postMessage({ type: 'flush', projectId, timestamp: Date.now() })
      } catch {
        // ignore broadcast failures
      }
    }
  }

  /** Ensure this tab holds the write lock for the project. Called on load. */
  async ensureLeader(projectId: string): Promise<boolean> {
    await this.closing.get(projectId)
    if (this.leaders.get(projectId)) {
      if (this.pendingOps.get(projectId)?.length) await this.flush(projectId)
      return true
    }
    return this.acquireLock(projectId)
  }

  // ── Load ─────────────────────────────────────────────────────────────

  async load(projectId: string): Promise<ProjectState | null> {
    this.setStatus(projectId, 'saving')
    try {
      const snap = await this.db.projects.get(projectId)
      if (!snap) {
        this.setStatus(projectId, 'unsaved')
        return null
      }

      // Verify schema version — reject future schemas explicitly
      if (snap.schemaVersion > SCHEMA_VERSION) {
        const err = new PersistenceError(
          'FUTURE_SCHEMA',
          `Project schema version ${snap.schemaVersion} is newer than supported version ${SCHEMA_VERSION}`,
          'schema-version',
          projectId
        )
        this.setStatus(projectId, 'error')
        throw err
      }

      // Verify checksum of the current snapshot
      let state: ProjectState
      try {
        state = this.verifyAndDeserialize(snap)
      } catch (causeError) {
        // Corrupt snapshot: fall back to the previous numbered snapshot
        state = (await this.restoreFromPreviousSnapshot(projectId, snap.rev)) as ProjectState
        if (!state) {
          // Keep the cause: an opaque "corrupt" message makes a shape mismatch
          // (e.g. a record written by another tool) undiagnosable.
          const cause = causeMessage(causeError)
          const err = new PersistenceError(
            'CORRUPT_SNAPSHOT',
            `Current snapshot is corrupt and no previous snapshot exists${cause ? ` (${cause})` : ''}`,
            'snapshot',
            projectId
          )
          this.setStatus(projectId, 'error')
          throw err
        }
      }

      // Run migration if needed
      if (state.schemaVersion < SCHEMA_VERSION) {
        try {
          state = migrate(state, state.schemaVersion)
          // Re-serialize the migrated state as the new current snapshot
          await this.db.transaction('rw', this.db.projects, async () => {
            const serialized = serializeProjectState(state) as Record<string, unknown>
            await this.db.projects.put({
              ...snap,
              id: projectId,
              state: serialized,
              rev: state.rev,
              schemaVersion: state.schemaVersion,
              checksum: checksum(JSON.stringify(serialized)),
              updatedAt: Date.now(),
            } as StoredProject)
          })
        } catch {
          const err = new PersistenceError(
            'ABORTED',
            `Migration from schema ${state.schemaVersion} to ${SCHEMA_VERSION} failed`,
            'migration',
            projectId
          )
          this.setStatus(projectId, 'error')
          throw err
        }
      }

      // Replay ops newer than the snapshot (by seq, not baseRev)
      const ops = await this.db.ops
        .where('projectId')
        .equals(projectId)
        .filter((op) => op.seq > snap.rev)
        .sortBy('seq')

      let expectedRev = state.rev
      for (const op of ops) {
        if (op.baseRev !== expectedRev) {
          const err = new PersistenceError(
            'STALE_BASE',
            `Replay failed: op ${op.commandId} baseRev ${op.baseRev} != expected ${expectedRev}`,
            'replay',
            projectId
          )
          this.setStatus(projectId, 'error')
          throw err
        }
        const result = applyCommand(state, op.command)
        if (!result.ok) {
          const err = new PersistenceError(
            'ABORTED',
            `Replay failed for command ${op.commandId}: ${result.error.message}`,
            'replay',
            projectId
          )
          this.setStatus(projectId, 'error')
          throw err
        }
        state = result.state
        expectedRev = state.rev
      }

      this.setStatus(projectId, 'saved')
      return state
    } catch (err) {
      if (!(err instanceof PersistenceError)) {
        this.setStatus(projectId, 'error')
      }
      throw err
    }
  }

  private verifyAndDeserialize(snap: StoredProject): ProjectState {
    const serialized = JSON.stringify(snap.state)
    const actualChecksum = checksum(serialized)
    if (actualChecksum !== snap.checksum && checksumLegacy(serialized) !== snap.checksum) {
      throw new Error('checksum mismatch')
    }
    return deserializeProjectState(snap.state)
  }

  private async restoreFromPreviousSnapshot(
    projectId: string,
    currentRev: number
  ): Promise<ProjectState | null> {
    const prev = await this.db.snapshots
      .where('projectId')
      .equals(projectId)
      .filter((s) => s.rev < currentRev)
      .sortBy('seq')

    if (prev.length === 0) return null

    const best = prev[prev.length - 1]!
    try {
      return this.verifyAndDeserialize({
        id: projectId,
        state: best.state,
        rev: best.rev,
        schemaVersion: best.schemaVersion,
        checksum: best.checksum,
        updatedAt: best.createdAt,
      } as StoredProject)
    } catch {
      return this.restoreFromPreviousSnapshot(projectId, best.rev)
    }
  }

  // ── Append ops ───────────────────────────────────────────────────────

  async appendOps(
    projectId: string,
    ops: CommittedOp[],
    baseState?: ProjectState
  ): Promise<void> {
    if (!this.leaders.get(projectId)) {
      // Read-only tab: cannot write to persistence
      return
    }

    try {
      const pending = this.pendingOps.get(projectId) ?? []
      pending.push(...ops)
      this.pendingOps.set(projectId, pending)
      this.setStatus(projectId, 'saving')
      this.scheduleFlush(projectId)

      // If this is the first flush for this project and we have a base state,
      // write the initial snapshot immediately so subsequent flushes have a base.
      if (baseState && !await this.db.projects.get(projectId)) {
        await this.writeSnapshot(projectId, baseState)
      }
    } catch (err) {
      // Surface the failure in save status even when appendOps itself rejects
      // (before the debounced flush could run): an inaccurate 'saving' would
      // hide data that was never written.
      this.setStatus(projectId, 'error')
      throw err
    }
  }

  private scheduleFlush(projectId: string): void {
    // A flush that just failed schedules its own bounded retry; don't stack a
    // debounced flush on top of it (the retry reads the same queue).
    if (this.flushTimers.has(projectId) || this.retryTimers.has(projectId)) return
    const timer = setTimeout(() => {
      this.flushTimers.delete(projectId)
      this.flush(projectId).catch(() => this.scheduleFlushRetry(projectId))
    }, 300)
    this.flushTimers.set(projectId, timer)
  }

  /** Bounded, back-off retry after a failed flush. Retained ops stay queued. */
  private scheduleFlushRetry(projectId: string): void {
    const attempts = (this.flushRetries.get(projectId) ?? 0) + 1
    this.flushRetries.set(projectId, attempts)
    if (attempts > DexieProjectRepository.MAX_FLUSH_RETRIES) {
      // Stop the loop: status stays 'error', ops stay queued for the next
      // explicit flush (dispatch, visibilitychange, pagehide).
      return
    }
    if (this.retryTimers.has(projectId)) return
    const delay = Math.min(
      DexieProjectRepository.RETRY_BASE_MS * 2 ** (attempts - 1),
      DexieProjectRepository.RETRY_MAX_MS
    )
    const timer = setTimeout(() => {
      this.retryTimers.delete(projectId)
      this.flush(projectId).catch(() => this.scheduleFlushRetry(projectId))
    }, delay)
    this.retryTimers.set(projectId, timer)
  }

  private async flushAll(): Promise<void> {
    const projects = [...this.pendingOps.keys()]
    await Promise.all(projects.map((pid) => this.flush(pid)))
  }

  flush(projectId: string): Promise<void> {
    const active = this.flushing.get(projectId)
    if (active) return active
    const timer = this.flushTimers.get(projectId)
    if (timer) clearTimeout(timer)
    this.flushTimers.delete(projectId)
    const work = this.drainQueue(projectId).finally(() => this.flushing.delete(projectId))
    this.flushing.set(projectId, work)
    return work
  }

  private async drainQueue(projectId: string): Promise<void> {
    const queue = this.pendingOps.get(projectId)
    while (queue?.length) {
      if (!this.isLeader(projectId)) throw new Error('Write lock lost')
      const batch = queue.slice()
      this.setStatus(projectId, 'saving')
      try {
        await this.flushBatch(projectId, batch)
      } catch (error) {
        this.setStatus(projectId, 'error')
        throw error
      }
      queue.splice(0, batch.length)
      this.flushRetries.set(projectId, 0)
      this.onCommit?.(projectId)
    }
    if (queue) this.setStatus(projectId, 'saved')
  }

  /** Apply one batch to the stored snapshot and persist ops + new snapshot. */
  private async flushBatch(projectId: string, batch: CommittedOp[]): Promise<void> {
    const snap = await this.db.projects.get(projectId)
    if (!snap) {
      this.setStatus(projectId, 'error')
      throw new Error(`No project snapshot found for ${projectId}`)
    }

    // Reconstruct the state at the snapshot, then apply all pending ops
    let state: ProjectState
    try {
      state = this.verifyAndDeserialize(snap)
    } catch {
      state = (await this.restoreFromPreviousSnapshot(projectId, snap.rev)) as ProjectState
      if (!state) {
        this.setStatus(projectId, 'error')
        throw new PersistenceError(
          'CORRUPT_SNAPSHOT',
          'Cannot flush: snapshot is corrupt and no previous snapshot exists',
          'snapshot',
          projectId
        )
      }
    }

    let seq = snap.rev
    let newRev = state.rev
    const opsToStore: Array<Omit<QuilOp, 'id'>> = []
    const snapshotBoundaries: Array<{ seq: number; rev: number; serialized: Record<string, unknown> }> = []

    for (const op of batch) {
      if (op.baseRev !== newRev) {
        throw new Error('Stale local operation')
      }
      const result = applyCommand(state, op.command)
      if (!result.ok) {
        throw new Error('Invalid local operation')
      }
      state = result.state
      newRev = state.rev
      seq++
      opsToStore.push({
        projectId,
        seq,
        commandId: op.commandId,
        baseRev: op.baseRev,
        command: op.command,
        timestamp: op.timestamp,
      })
      if (seq % this.snapshotEvery === 0) {
        snapshotBoundaries.push({
          seq,
          rev: newRev,
          serialized: serializeProjectState(state) as Record<string, unknown>,
        })
      }
    }

    await this.db.transaction('rw', this.db.projects, this.db.ops, this.db.snapshots, async () => {
        const live = await this.db.projects.get(projectId)
        if (!live || live.rev !== snap.rev || !this.isLeader(projectId)) throw new Error('Local base changed')
        const journal = live.journal
        if (journal) journal.ops.push(...batch)
        for (const op of opsToStore) {
          await this.db.ops.add(op)
        }

        const serialized = serializeProjectState(state) as Record<string, unknown>
        await this.db.projects.put({
          id: projectId,
          journal,
          pending:Number(!!journal&&(journal.rev===null||journal.ops.length>0)),
          state: serialized,
          rev: state.rev,
          schemaVersion: state.schemaVersion,
          checksum: checksum(JSON.stringify(serialized)),
          updatedAt: Date.now(),
        } as StoredProject)

      for (const { seq: s, rev: r, serialized: b } of snapshotBoundaries) {
        await this.db.snapshots.add({
          projectId,
          seq: s,
          state: b,
          rev: r,
          schemaVersion: state.schemaVersion,
          checksum: checksum(JSON.stringify(b)),
          createdAt: Date.now(),
        } as StoredSnapshot)
      }

    })
    this.broadcastFlush(projectId)
  }

  async journal(id: string) {
    await this.init()
    const row = await this.db.projects.get(id)
    if (!row?.journal) return null
    return { rev: row.journal.rev, base: deserializeProjectState(row.journal.base),
      state: this.verifyAndDeserialize(row), ops: row.journal.ops }
  }

  // Preserve the local history under a fresh project id before installing
  // the remote version. No remote delete, force write or last-writer-wins.
  async fork(id: string, copy: ProjectState, expected: number, remote: ProjectState, rev: number): Promise<void> {
    await this.db.transaction('rw', this.db.projects, this.db.ops, this.db.snapshots, async () => {
      const row = await this.db.projects.get(id)
      if (!row || row.rev !== expected || (this.pendingOps.get(id)?.length ?? 0) > 0 ||
        await this.db.projects.get(copy.projectId)) throw new Error('Local project changed')
      await this.writeSnapshot(copy.projectId, copy, null)
      await this.db.ops.where('projectId').equals(id).modify({ projectId: copy.projectId })
      await this.db.snapshots.where('projectId').equals(id).modify(snapshot => {
        const state = deserializeProjectState(snapshot.state)
        state.projectId = copy.projectId
        snapshot.projectId = copy.projectId
        snapshot.state = serializeProjectState(state)
        snapshot.checksum = checksum(JSON.stringify(snapshot.state))
      })
      await this.writeSnapshot(id, remote, rev)
    })
  }

  async acknowledge(id: string, expected: number | null, ids: string[], state: ProjectState): Promise<void> {
    await this.db.transaction('rw', this.db.projects, async () => {
      const row = await this.db.projects.get(id)
      const journal = row?.journal
      if (!row || !journal || journal.rev !== expected || ids.some((v, i) => journal.ops[i]?.commandId !== v)) {
        throw new Error('Pending operations changed')
      }
      journal.ops.splice(0, ids.length)
      journal.rev = (expected ?? 0) + ids.length
      journal.base = serializeProjectState(state)
      row.pending=Number(journal.ops.length>0)
      await this.db.projects.put(row)
    })
  }

  async pendingIds(): Promise<string[]> {
    await this.init()
    return this.db.projects.where('pending').equals(1).primaryKeys()
  }

  // Recovery may race a local edit in another tab. Check and insert in the
  // same transaction, without scanning every other project or replacing one.
  async restoreMissing(projectId: string, state: ProjectState, remoteRev: number, check: () => void) {
    await this.db.transaction('rw',this.db.projects,this.db.ops,async()=>{
      if (await this.db.projects.get(projectId) || await this.db.ops.where('projectId').equals(projectId).count() ||
          this.pendingOps.get(projectId)?.length) {
        throw new PersistenceError('STALE_BASE','Local work changed during recovery','remote-load',projectId)
      }
      check()
      await this.writeSnapshot(projectId,state,remoteRev)
      check()
    })
  }

  async writeSnapshot(projectId: string, state: ProjectState, remoteRev?: number | null): Promise<void> {
    const serialized = serializeProjectState(state) as Record<string, unknown>
    await this.db.projects.put({
      id: projectId,
      pending:Number(remoteRev===null),
      journal: remoteRev === undefined ? undefined : { rev: remoteRev, base: serialized, ops: [] },
      state: serialized,
      rev: state.rev,
      schemaVersion: state.schemaVersion,
      checksum: checksum(JSON.stringify(serialized)),
      updatedAt: Date.now(),
    } as StoredProject)
    this.setStatus(projectId, 'saved')
  }

  async listProjects(): Promise<ProjectSummary[]> {
    const rows=await this.db.projects.orderBy('[updatedAt+id+state.name+schemaVersion]').reverse().keys()
    return rows.map(key=>{
      if(!Array.isArray(key)||key.length!==4||typeof key[0]!=='number'||typeof key[1]!=='string'||
         typeof key[2]!=='string'||typeof key[3]!=='number')throw new PersistenceError('CORRUPT_SNAPSHOT','Invalid project index','list','projects')
      return {updatedAt:key[0],id:key[1],name:key[2],schemaVersion:key[3]}
    })
  }

  async delete(projectId: string): Promise<void> {
    await this.db.transaction('rw', this.db.projects, this.db.ops, this.db.snapshots, async () => {
      await this.db.projects.delete(projectId)
      await this.db.ops.where('projectId').equals(projectId).delete()
      await this.db.snapshots.where('projectId').equals(projectId).delete()
    })
    this.listeners.delete(projectId)
    const timer = this.flushTimers.get(projectId)
    if (timer) clearTimeout(timer)
    this.flushTimers.delete(projectId)
    const retryTimer = this.retryTimers.get(projectId)
    if (retryTimer) clearTimeout(retryTimer)
    this.retryTimers.delete(projectId)
    this.flushRetries.delete(projectId)
    this.pendingOps.delete(projectId)
    this.releaseLock(projectId)
  }
}

export let projectRepository = new DexieProjectRepository()
const accounts = new Map<string, DexieProjectRepository>()
export function selectRepository(owner: string): DexieProjectRepository {
  const name = DB_NAME + '/account/' + encodeURIComponent(owner)
  projectRepository = accounts.get(name) ?? new DexieProjectRepository(SNAPSHOT_EVERY, name)
  accounts.set(name, projectRepository)
  return projectRepository
}
export { DexieProjectRepository, FallbackLock, DB_NAME, DB_VERSION }
export type { QuilDB }
