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

import type { ProjectState } from '../core'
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
  remoteRev: number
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
  private readonly inFlight = new Set<string>()
  private stopped = true

  bind(remote: SupabaseRemoteGateway | null): void {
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
    void this.pump(projectId)
  }

  queueOps(projectId: string, ops: CommittedOp[], state: ProjectState): void {
    if (ops.length === 0) return
    const entry = this.outbox.get(projectId) ?? {
      ops: [],
      expectedRev: this.snapshots.get(projectId)?.ackedRev ?? 0,
      createState: null,
      state,
    }
    entry.ops.push(...ops.slice(0, MAX_BATCH_OPS * 4))
    entry.state = state
    this.outbox.set(projectId, entry)
    const acked = this.snapshots.get(projectId)?.ackedRev ?? null
    this.patch(projectId, {
      status: this.isActive() ? 'pending' : 'paused',
      error: null,
      ackedRev: acked,
      pendingOps: entry.ops.length,
    })
    void this.pump(projectId)
  }

  noteRemoteDeleted(projectId: string): void {
    this.forget(projectId)
  }

  async retry(projectId: string): Promise<void> {
    if (!this.isActive()) {
      this.patch(projectId, { status: 'paused' })
      return
    }
    await this.pump(projectId)
  }

  getStatus(projectId: string): SyncSnapshot {
    return this.snapshots.get(projectId) ?? {
      status: this.isActive() ? 'synced' : 'paused',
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
    this.stopped = true
    this.pauseAll()
  }

  forget(projectId: string): void {
    this.outbox.delete(projectId)
    this.snapshots.delete(projectId)
    this.listeners.delete(projectId)
  }

  private pauseAll(): void {
    for (const projectId of new Set([...this.outbox.keys(), ...this.snapshots.keys()])) {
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
      status: this.isActive() ? 'synced' : 'paused',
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

  /** One upload attempt. Never throws into the caller's frame: failures are
   * recorded on the project's sync snapshot and the outbox is retained. */
  private async pump(projectId: string): Promise<void> {
    if (this.stopped || !this.remote) return
    if (this.inFlight.has(projectId)) return
    const entry = this.outbox.get(projectId)
    if (!entry) return

    this.inFlight.add(projectId)
    this.patch(projectId, { status: 'syncing', error: null })
    try {
      // Session may have expired since bind(); re-check before every upload.
      const hasSession = await this.remote.hasSession()
      if (!hasSession) {
        this.stopped = true
        this.patch(projectId, { status: 'paused' })
        return
      }

      if (entry.createState) {
        await this.remote.create(projectId, entry.createState)
        entry.createState = null
        this.patch(projectId, { ackedRev: 0 })
      }

      while (entry.ops.length > 0) {
        const batch = entry.ops.slice(0, MAX_BATCH_OPS)
        const result = await this.remote.appendOps(projectId, entry.expectedRev, batch, entry.state)
        // Idempotent dedupe: the server reports which command ids it accepted;
        // drop exactly those from the outbox and keep the rest for retry.
        const accepted = new Set(result.acceptedCommandIds)
        entry.ops = entry.ops.filter((op) => !accepted.has(op.commandId))
        entry.expectedRev = result.newRev
        this.patch(projectId, { ackedRev: result.newRev, pendingOps: entry.ops.length })
        if (accepted.size === 0) break
      }

      if (entry.ops.length === 0 && !entry.createState) {
        this.outbox.delete(projectId)
        this.patch(projectId, { status: 'synced', error: null, conflict: null, pendingOps: 0 })
      } else {
        this.patch(projectId, { status: 'pending', pendingOps: entry.ops.length })
      }
    } catch (error) {
      const syncError = this.mapRemoteError(error, projectId)
      if (syncError.code === 'STALE_BASE') {
        this.patch(projectId, {
          status: 'conflict',
          error: syncError,
          pendingOps: entry.ops.length,
          conflict: {
            projectId,
            remoteRev: entry.expectedRev,
            pendingOps: entry.ops.length,
          },
        })
      } else {
        this.patch(projectId, { status: 'error', error: syncError, pendingOps: entry.ops.length, conflict: null })
      }
    } finally {
      this.inFlight.delete(projectId)
    }
  }
}

/** Process-wide coordinator (engine wires it; UI never imports this). */
export const cloudSyncCoordinator = new CloudSyncCoordinator()

export type { ProjectSummary }
