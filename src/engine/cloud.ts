// src/engine/cloud.ts — the UI-facing cloud sync contract.
//
// The frontend must not import Supabase or persistence internals. Everything
// the UI may learn about cloud synchronization goes through these functions
// (exported from the engine barrel) and their typed results.
//
// Vocabulary (mirrors the local save semantics — save ≠ synced):
// - local save status ('saved'|'saving'|'unsaved'|'error') keeps its meaning:
//   durability of committed changes in this browser.
// - sync status ('synced'|'syncing'|'pending'|'error'|'conflict'|'paused')
//   describes the durable cross-device copy. 'paused' means the session is
//   gone: remote writes are stopped, queued ops are retained.

import type { ProjectState } from '../core'
import { projectRepository } from '../persistence'
import { deserializeProjectState } from '../persistence/indexeddb-repository'
import { migrate, SCHEMA_VERSION } from '../persistence/migration'
import { PersistenceError } from '../persistence/repository'
import {
  cloudSyncCoordinator,
  SyncError,
  type SyncConflict,
  type SyncSnapshot,
  type SyncStatus,
} from '../persistence/sync'
import { remoteGatewayIfActive } from './session'

export type { SyncConflict, SyncSnapshot, SyncStatus, SyncError }

export function getSyncStatus(projectId: string): SyncSnapshot {
  return cloudSyncCoordinator.getStatus(projectId)
}

export function subscribeSyncStatus(projectId: string, listener: (snapshot: SyncSnapshot) => void): () => void {
  return cloudSyncCoordinator.subscribe(projectId, listener)
}

export type RetrySyncResult = { ok: true } | { ok: false; error: SyncError }

/**
 * Retry a failed or conflicting upload. Fail closed: when no active session
 * exists the project stays 'paused' and the outbox is retained.
 */
export async function retryProjectSync(projectId: string): Promise<RetrySyncResult> {
  if (!cloudSyncCoordinator.isActive()) {
    return { ok: false, error: new SyncError('UNAUTHENTICATED', 'Sign in to retry cloud sync', projectId) }
  }
  await cloudSyncCoordinator.retry(projectId)
  const snapshot = cloudSyncCoordinator.getStatus(projectId)
  if (snapshot.error) return { ok: false, error: snapshot.error }
  return { ok: true }
}

/**
 * Second-device recovery: load a project that exists in the cloud but not in
 * this browser's local cache. Validates the remote row, rejects future
 * schemas, migrates older ones, and writes the local cache before returning.
 * Resolves null when there is no session, no configured cloud, or no remote
 * copy. Throws typed errors on timeouts and incompatible payloads.
 */
export async function loadRemoteProjectState(projectId: string): Promise<ProjectState | null> {
  const remote = remoteGatewayIfActive()
  if (!remote) return null
  const row = await remote.load(projectId)
  if (!row) return null
  if (row.schemaVersion > SCHEMA_VERSION) {
    throw new PersistenceError(
      'FUTURE_SCHEMA',
      `Remote project schema ${row.schemaVersion} is newer than supported version ${SCHEMA_VERSION}`,
      'remote-load',
      projectId,
    )
  }
  let state = deserializeProjectState(row.state)
  if (state.schemaVersion < SCHEMA_VERSION) {
    state = migrate(state, state.schemaVersion)
  }
  // Cache locally so the next open works offline. Best effort: a cache write
  // failure must not block recovery (the store holds the state in memory and
  // persists on the next flush).
  try {
    await projectRepository.writeSnapshot(projectId, state)
  } catch {
    // Intentionally tolerated; see above.
  }
  return state
}
