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
  requireUser()
  const remote = remoteGatewayIfActive()
  if (remote) {
    try {
      // The cloud copy is authoritative for a signed-in user: it is what a
      // second device would recover. A remote failure degrades to the local
      // cache below (offline tolerance) — sync status stays honest.
      return await remote.listProjects()
    } catch {
      // fall through to the local cache
    }
  }
  // A fresh tab reaches this page without any prior init: open the database
  // first (idempotent) or listProjects() would read an unopened handle.
  await projectRepository.init()
  return projectRepository.listProjects()
}

export async function deleteProject(projectId: string): Promise<void> {
  requireUser()
  const remote = remoteGatewayIfActive()
  if (remote) {
    // Fail closed: with an active session the cloud copy is authoritative.
    // If the remote delete fails, neither copy is removed and the typed
    // error reaches the UI — deleting locally only would silently resurrect
    // the project on the next remote list.
    await remote.delete(projectId)
  }
  await projectRepository.delete(projectId)
  cloudSyncCoordinator.forget(projectId)
}

export async function persistNewProject(state: ProjectState): Promise<void> {
  requireUser()
  await projectRepository.init()
  await projectRepository.writeSnapshot(state.projectId, state)
  // The local snapshot is durable; the cloud create is queued (not awaited).
  // A failure lands in sync status ('error'/'paused') and the create is
  // retried with the outbox — the project is never lost to a cloud outage.
  cloudSyncCoordinator.queueCreate(state.projectId, state)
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
