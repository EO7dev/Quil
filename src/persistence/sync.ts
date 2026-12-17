// src/persistence/sync.ts
// Cloud sync coordinator: Supabase is the durable cross-device copy, the
// local IndexedDB repository remains the fast, offline-capable authority for
// interaction. Local committed changes are NEVER dropped on a cloud failure:
// they stay in the outbox until an acknowledged server revision retires them.
//
// Properties enforced here (AGENTS.md defensive standard):
// - Every remote write is gated on an authenticated session (auth.uid() is
//   re-checked server-side; the client check is UX, not security).
// - Cross-device writes are compare-and-swap on the remote rev. A stale base
//   surfaces as 'conflict' and never overwrites newer remote state.
// - Sign-out / session expiry stops remote writes immediately and marks every
//   project 'paused'. The outbox is retained, cloud projects are untouched.
// - Bounded: batches <= 100 ops and <= 200 KB (also enforced server-side),
//   one in-flight upload per project, fixed timeout inside the gateway.

import { applyCommand, type ProjectState } from '../core'
import { serializeProjectState, type DexieProjectRepository } from './indexeddb-repository'
import type { CommittedOp, ProjectSummary } from './repository'
import type { SupabaseRemoteGateway } from './supabase-remote'
import { SupabaseRemoteError } from './supabase-remote'

export type SyncStatus =
  | 'synced'    // last acknowledged remote revision covers every queued op
  | 'syncing'   // an upload is in flight
  | 'pending'   // ops queued locally, not yet acknowledged by the server
  | 'error'     // last upload failed; outbox retained, retry available
  | 'conflict'  // server rejected the batch on a stale revision
  | 'paused'    // no session / signed out: remote writes stopped

export type SyncErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'TIMEOUT'
  | 'PAYLOAD_TOO_LARGE'
  | 'STALE_BASE'
  | 'SCHEMA_INCOMPATIBLE'
  | 'REMOTE_FAILURE'

export class SyncError extends Error {
  readonly code: SyncErrorCode
  readonly target: string
  constructor(code: SyncErrorCode, message: string, target: string) {
    super(message)
    this.name = 'SyncError'
    this.code = code
    this.target = target
  }
}

export interface SyncConflict {
  projectId: string
  /** Remote revision that rejected the batch. */
  remoteRev: number | null
  /** Number of local committed ops waiting to be reconciled. */
  pendingOps: number
}

export interface SyncSnapshot {
  status: SyncStatus
  error: SyncError | null
  /** Last server-acknowledged revision, null when never uploaded. */
  ackedRev: number | null
  /** Committed ops held in the outbox (offline, failed or conflicting). */
  pendingOps: number
  conflict: SyncConflict | null
}

export type SyncListener = (snapshot: SyncSnapshot) => void

interface OutboxEntry {
  base?: ProjectState
  ops: CommittedOp[]
  /** Expected remote revision for the next append (CAS). */
  expectedRev: number
  /** Set when the project was created locally but not yet uploaded. */
  createState: ProjectState | null
  /** Latest local state to upload with the next batch. */
  state: ProjectState
}

export interface SyncCoordinator {
  /** Attach (sign-in) or detach (sign-out) the remote gateway. */
  bind(remote: SupabaseRemoteGateway | null): void
  /** True when remote writes are currently allowed. */
  isActive(): boolean
  /** Queue a locally created project for its first remote create. */
  queueCreate(projectId: string, state: ProjectState): void
  /** Queue committed ops after a successful local flush. */
  queueOps(projectId: string, ops: CommittedOp[], state: ProjectState): void
  /** Record a remote deletion that already succeeded (keeps bookkeeping honest). */
  noteRemoteDeleted(projectId: string): void
  /** Attempt an upload for a project now (bounded, one in flight). */
  retry(projectId: string): Promise<void>
  getStatus(projectId: string): SyncSnapshot
  subscribe(projectId: string, listener: SyncListener): () => void
  /** Stop remote writes (sign-out / session loss). Outbox is retained. */
  stop(): void
  /** Drop in-memory bookkeeping for a project (local delete). */
  forget(projectId: string): void
}

const MAX_BATCH_OPS = 100

export class CloudSyncCoordinator implements SyncCoordinator {
  private remote: SupabaseRemoteGateway | null = null
  private readonly outbox = new Map<string, OutboxEntry>()
  private readonly snapshots = new Map<string, SyncSnapshot>()
  private readonly listeners = new Map<string, Set<SyncListener>>()
  private readonly inFlight = new Map<string, Promise<void>>()
  private readonly dirty = new Set<string>()
  private generation = 0
  private readonly repository?: DexieProjectRepository

  constructor(repository?: DexieProjectRepository) {
    this.repository = repository
  }

  readonly onCommit = (id: string): void => { void this.refresh(id) }

  // Do not trust a stale in-memory snapshot after a restart or concurrent edit.
  async refresh(id: string): Promise<void> {
    if (!this.repository) return
    if (this.getStatus(id).status === 'synced' && this.isActive()) this.patch(id, { status: 'pending' })
    if (this.inFlight.has(id)) {
      this.dirty.add(id)
      return this.inFlight.get(id)
    }
    if (this.getStatus(id).conflict) return
    await this.pump(id)
  }

  noteConflict(id: string, remoteRev: number): void {
    this.patch(id, { status: 'conflict', conflict: { projectId: id, remoteRev, pendingOps: this.getStatus(id).pendingOps } })
  }

  seed(id: string, rev: number): void {
    this.outbox.delete(id)
    this.patch(id, { status: this.isActive() ? 'synced' : 'paused', ackedRev: rev,
      pendingOps: 0, conflict: null, error: null })
  }
  private stopped = true

  bind(remote: SupabaseRemoteGateway | null): void {
    this.generation++
    this.remote = remote
    this.stopped = remote === null
    if (remote) {
      // Mark queued projects as pending again and drain them.
      for (const projectId of this.outbox.keys()) {
        this.patch(projectId, { status: 'pending', error: null })
        void this.pump(projectId)
      }
    } else {
      this.pauseAll()
    }
  }

  isActive(): boolean {
    return !this.stopped && this.remote !== null
  }

  queueCreate(projectId: string, state: ProjectState): void {
    const entry = this.outbox.get(projectId) ?? {
      ops: [],
      expectedRev: 0,
      createState: null,
      state,
    }
    entry.createState = state
    entry.state = state
    this.outbox.set(projectId, entry)
    const acked = this.snapshots.get(projectId)?.ackedRev ?? null
    this.patch(projectId, { status: this.isActive() ? 'pending' : 'paused', error: null, ackedRev: acked, pendingOps: entry.ops.length })
    if (this.isActive()) void this.pump(projectId)
  }

  queueOps(projectId: string, ops: CommittedOp[], state: ProjectState): void {
    if (ops.length === 0) return
    const entry = this.outbox.get(projectId) ?? {
      ops: [],
      expectedRev: this.snapshots.get(projectId)?.ackedRev ?? 0,
      createState: null,
      state,
    }
    entry.ops.push(...ops)
    entry.state = state
    this.outbox.set(projectId, entry)
    const acked = this.snapshots.get(projectId)?.ackedRev ?? null
    this.patch(projectId, {
      status: this.isActive() ? 'pending' : 'paused',
      error: null,
      ackedRev: acked,
      pendingOps: entry.ops.length,
    })
    if (this.isActive()) void this.pump(projectId)
  }

  noteRemoteDeleted(projectId: string): void {
    this.forget(projectId)
  }

  async retry(projectId: string): Promise<void> {
    if (!this.isActive()) {
      this.patch(projectId, { status: 'paused' })
      return
    }
    if (!this.getStatus(projectId).conflict) await this.pump(projectId)
  }

  getStatus(projectId: string): SyncSnapshot {
    return this.snapshots.get(projectId) ?? {
      status: this.isActive() ? 'pending' : 'paused',
      error: null,
      ackedRev: null,
      pendingOps: 0,
      conflict: null,
    }
  }

  subscribe(projectId: string, listener: SyncListener): () => void {
    if (!this.listeners.has(projectId)) this.listeners.set(projectId, new Set())
    this.listeners.get(projectId)!.add(listener)
    return () => {
      const set = this.listeners.get(projectId)
      if (!set) return
      set.delete(listener)
      if (set.size === 0) this.listeners.delete(projectId)
    }
  }

  stop(): void {
    this.generation++
    this.stopped = true
    this.pauseAll()
  }

  forget(projectId: string): void {
    this.outbox.delete(projectId)
    this.snapshots.delete(projectId)
    this.listeners.delete(projectId)
  }

  private pauseAll(): void {
    for (const projectId of new Set([...this.outbox.keys(), ...this.snapshots.keys(), ...this.listeners.keys()])) {
      const snapshot = this.snapshots.get(projectId)
      this.patch(projectId, {
        status: 'paused',
        error: snapshot?.status === 'conflict' ? snapshot.error : null,
        conflict: null,
      })
    }
  }

  private patch(projectId: string, patch: Partial<SyncSnapshot>): void {
    const current = this.snapshots.get(projectId) ?? {
      status: this.isActive() ? 'pending' : 'paused',
      error: null,
      ackedRev: null,
      pendingOps: 0,
      conflict: null,
    }
    const next: SyncSnapshot = { ...current, ...patch }
    const before = this.snapshots.get(projectId)
    this.snapshots.set(projectId, next)
    if (before && JSON.stringify(before) === JSON.stringify(next)) return
    for (const listener of this.listeners.get(projectId) ?? []) listener(next)
  }

  private mapRemoteError(error: unknown, projectId: string): SyncError {
    if (error instanceof SupabaseRemoteError) {
      return new SyncError(error.code === 'NOT_CONFIGURED' ? 'REMOTE_FAILURE' : error.code, error.message, projectId)
    }
    return new SyncError('REMOTE_FAILURE', error instanceof Error ? error.message.slice(0, 200) : 'Cloud sync failed', projectId)
  }

  private pump(id: string): Promise<void> {
    const running = this.inFlight.get(id)
    if (running) return running
    const epoch = this.generation
    const run = Promise.resolve().then(async () => {
      do {
        this.dirty.delete(id)
        await this.upload(id, epoch)
      } while (this.dirty.has(id) && this.isActive() && epoch === this.generation && !this.getStatus(id).error)
    }).finally(() => {
      this.inFlight.delete(id)
      if (this.dirty.delete(id) && this.getStatus(id).status === 'synced') void this.refresh(id)
    })
    this.inFlight.set(id, run)
    return run
  }

  private async upload(id: string, epoch: number): Promise<void> {
    const remote = this.remote
    const repo = this.repository
    const current = () => epoch === this.generation && this.isActive()
    let remoteRev: number | null = null
    try {
      if (repo) {
        const journal = await repo.journal(id)
        if (epoch !== this.generation || !journal) return
        if (!journal.ops.length && journal.rev !== null) {
          if (remote && current() && !await remote.hasSession()) {
            if (current()) this.stop()
            return
          }
          if (epoch === this.generation && !this.dirty.has(id)) this.seed(id, journal.rev)
          return
        }
        this.outbox.set(id, { ops: journal.ops, createState: journal.rev === null ? journal.base : null,
          expectedRev: journal.rev ?? 0, state: journal.state, base: journal.base })
        this.patch(id, { pendingOps: journal.ops.length, ackedRev: journal.rev, status: current() ? 'pending' : 'paused' })
      }
      const entry = this.outbox.get(id)
      if (!entry || !current() || !remote) return
      const valid = () => current() && this.outbox.get(id) === entry
      this.patch(id, { status: 'syncing', error: null })
      if (!await remote.hasSession()) {
        if (valid()) this.stop()
        return
      }
      if (!valid()) return
      if (entry.createState) {
        try {
          await remote.create(id, entry.createState)
        } catch (error) {
          // The create may have committed before the connection dropped.
          if (!repo || !valid()) throw error
          const row = await remote.load(id)
          if (!row) throw error
          if (row.id !== id || row.rev !== 0 || !sameSnapshot(row.state, entry.createState)) {
            remoteRev = row.rev
            throw new SyncError('STALE_BASE', 'Existing project differs', id)
          }
        }
        if (!valid()) return
        await repo?.acknowledge(id, null, [], entry.createState)
        if (!valid()) return
        entry.createState = null
        this.patch(id, { ackedRev: 0 })
      }

      let limit = MAX_BATCH_OPS
      while (entry.ops.length && valid()) {
        const batch = entry.ops.slice(0, limit)
        let snapshot = entry.state
        if (entry.base && batch.length < entry.ops.length) {
          snapshot = entry.base
          for (const op of batch) {
            const applied = applyCommand(snapshot, op.command)
            if (!applied.ok) throw new SyncError('SCHEMA_INCOMPATIBLE', 'Cannot replay local changes', id)
            snapshot = applied.state
          }
        }
        const ids = batch.map(op => op.commandId)
        const expected = entry.expectedRev
        const next = expected + batch.length
        try {
          const result = await remote.appendOps(id, expected, batch, snapshot)
          if (result.projectId !== id || result.newRev !== next || new Set(ids).size !== ids.length ||
            result.acceptedCommandIds.length !== ids.length || ids.some((v, i) => result.acceptedCommandIds[i] !== v)) {
            throw new SyncError('REMOTE_FAILURE', 'Incomplete acknowledgement. Retry sync.', id)
          }
        } catch (error) {
          if (!valid()) return
          if (error instanceof SupabaseRemoteError && error.code === 'PAYLOAD_TOO_LARGE' && batch.length > 1) {
            limit = Math.floor(batch.length / 2)
            continue
          }
          if (!(error instanceof SupabaseRemoteError) || error.code !== 'STALE_BASE') throw error
          const row = await remote.load(id).catch(() => null)
          remoteRev = row?.id === id ? row.rev : null
          if (!row || remoteRev !== next || !sameSnapshot(row.state, snapshot)) throw error
        }
        if (!valid()) return
        await repo?.acknowledge(id, expected, ids, snapshot)
        if (!valid()) return
        entry.ops.splice(0, batch.length)
        entry.expectedRev = next
        entry.base = snapshot
        this.patch(id, { ackedRev: next, pendingOps: entry.ops.length })
      }
      if (valid()) {
        this.outbox.delete(id)
        this.patch(id, { status: this.dirty.has(id) ? 'pending' : 'synced', error: null, conflict: null, pendingOps: 0 })
      }
    } catch (error) {
      if (epoch !== this.generation) return
      const failure = error instanceof SyncError ? error : this.mapRemoteError(error, id)
      const pendingOps = this.outbox.get(id)?.ops.length ?? 0
      const conflict = failure.code === 'STALE_BASE' ? { projectId: id, remoteRev, pendingOps } : null
      this.patch(id, { status: conflict ? 'conflict' : 'error', error: failure, pendingOps, conflict })
    }
  }
}

// PostgreSQL jsonb can reorder object keys. Arrays, including the command
// history, must remain identical before accepting a replay as acknowledged.
function sameSnapshot(remote: unknown, local: ProjectState): boolean {
  const canonical = (value: unknown) => JSON.stringify(value, (_, item) =>
    item && typeof item === 'object' && !Array.isArray(item)
      ? Object.fromEntries(Object.keys(item).sort().map(k => [k, item[k]])) : item)
  return canonical(remote) === canonical(serializeProjectState(local))
}

export let cloudSyncCoordinator = new CloudSyncCoordinator()
export function startSync(repo: DexieProjectRepository, remote: SupabaseRemoteGateway | null): void {
  cloudSyncCoordinator.stop()
  const sync = new CloudSyncCoordinator(repo)
  cloudSyncCoordinator = sync
  repo.onCommit = sync.onCommit
  sync.bind(remote)
  if (remote) void repo.pendingIds().then(ids => {
    ids.forEach(sync.onCommit)
  }).catch(() => { /* listProjects and store.init surface database errors */ })
}

export type { ProjectSummary }
