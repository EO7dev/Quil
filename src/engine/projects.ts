// src/engine/projects.ts — the persistence door (ENG-EXTRACT-001 Phase 3).
// The UI never imports src/persistence directly; every project-listing,
// deletion and creation capability goes through these functions. Behaviour
// (init-before-list, error types, ordering) is unchanged.
//
// Authentication is mandatory: every project capability requires an active
// session and fails closed with a typed AuthError otherwise. There is no
// guest workspace and no local-only project creation that could be claimed
// later. Cloud persistence (Supabase) is the durable cross-device copy; the
// local IndexedDB repository stays the offline cache and the interaction path.

import { projectRepository } from '../persistence'
import type { AuthUser } from '../persistence/auth-gateway'
import type { ProjectSummary } from '../persistence/repository'
import { cloudSyncCoordinator } from '../persistence/sync'
import { remoteGatewayIfActive, registerStore, requireSessionUser } from './session'
import { createProjectState, type ProjectId, type ProjectState } from '../core'
import { QuilStore } from './store'

function requireUser(): AuthUser {
  return requireSessionUser()
}

export async function listProjects(): Promise<ProjectSummary[]> {
  const user = requireUser()
  const sync = cloudSyncCoordinator
  const existing = reads.get(sync)
  const pending = existing ?? readProjects()
  reads.set(sync, pending)
  try {
    const rows = await pending
    if (sync !== cloudSyncCoordinator || user.id !== requireUser().id) throw new Error('Session changed')
    return structuredClone(rows)
  } finally {
    if (reads.get(sync) === pending) reads.delete(sync)
  }
}

const reads = new WeakMap<typeof cloudSyncCoordinator, Promise<ProjectSummary[]>>()

async function readProjects(): Promise<ProjectSummary[]> {
  const repo = projectRepository
  const sync = cloudSyncCoordinator
  const check = () => {
    requireUser()
    if (cloudSyncCoordinator !== sync) throw new Error('Session changed')
  }
  const remote = remoteGatewayIfActive()
  if (remote) {
    try {
      // The cloud copy is authoritative for a signed-in user: it is what a
      // second device would recover. A remote failure degrades to the local
      // cache below (offline tolerance) — sync status stays honest.
      // A create can finish after the server took its list snapshot.
      // Keep pending IDs from both sides of that request.
      const pending = new Set(await repo.pendingIds())
      check()
      const rows = await remote.listProjects()
      check()
      for (const id of await repo.pendingIds()) pending.add(id)
      const merged = new Map(rows.map(row => [row.id, row]))
      for (const item of await repo.listProjects()) if (pending.has(item.id)) merged.set(item.id, item)
      check()
      return [...merged.values()].sort((a, b) => Number(b.updatedAt) - Number(a.updatedAt))
    } catch {
      check()
      console.warn('Cloud project list unavailable. Showing cached projects only.')
    }
  }
  // A fresh tab reaches this page without any prior init: open the database
  // first (idempotent) or listProjects() would read an unopened handle.
  await repo.init()
  const local = await repo.listProjects()
  check()
  return local
}

export async function deleteProject(projectId: string): Promise<void> {
  requireUser()
  const repo = projectRepository
  const sync = cloudSyncCoordinator
  const check = () => {
    requireUser()
    if (cloudSyncCoordinator !== sync) throw new Error('Session changed')
  }
  const remote = remoteGatewayIfActive()
  if (remote) {
    // Fail closed: with an active session the cloud copy is authoritative.
    // If the remote delete fails, neither copy is removed and the typed
    // error reaches the UI — deleting locally only would silently resurrect
    // the project on the next remote list.
    await remote.delete(projectId)
  }
  check()
  sync.forget(projectId)
  await repo.delete(projectId)
  reads.delete(sync)
  check()
}

export async function persistNewProject(state: ProjectState): Promise<void> {
  requireUser()
  const repo = projectRepository
  const sync = cloudSyncCoordinator
  const check = () => {
    requireUser()
    if (cloudSyncCoordinator !== sync) throw new Error('Session changed')
  }
  await repo.init()
  check()
  await repo.writeSnapshot(state.projectId, state, null)
  reads.delete(sync)
  check()
  // The local snapshot is durable; the cloud create is queued (not awaited).
  // A failure lands in sync status ('error'/'paused') and the create is
  // retried with the outbox — the project is never lost to a cloud outage.
  void sync.refresh(state.projectId)
}

export function createWorkspaceStore(projectId: ProjectId): QuilStore {
  requireUser()
  const store = new QuilStore(createProjectState(projectId, 'Untitled Project'))
  registerStore(store)
  return store
}

export function createIntakeStore(): QuilStore {
  requireUser()
  const store = new QuilStore(createProjectState('proj-intake' as never, 'Intake'))
  registerStore(store)
  return store
}
