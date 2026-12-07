// src/engine/projects.ts — the persistence door (ENG-EXTRACT-001 Phase 3).
// The UI never imports src/persistence directly; every project-listing,
// deletion and creation capability goes through these functions. Behaviour
// (init-before-list, error types, ordering) is unchanged.

import { projectRepository } from '../persistence'
import type { ProjectSummary } from '../persistence/repository'
import { createProjectState, type ProjectId, type ProjectState } from '../core'
import { QuilStore } from './store'

export async function listProjects(): Promise<ProjectSummary[]> {
  // A fresh tab reaches this page without any prior init: open the database
  // first (idempotent) or listProjects() would read an unopened handle.
  await projectRepository.init()
  return projectRepository.listProjects()
}

export async function deleteProject(projectId: string): Promise<void> {
  return projectRepository.delete(projectId)
}

export async function persistNewProject(state: ProjectState): Promise<void> {
  await projectRepository.init()
  await projectRepository.writeSnapshot(state.projectId, state)
}

export function createWorkspaceStore(projectId: ProjectId): QuilStore {
  return new QuilStore(createProjectState(projectId, 'Untitled Project'))
}

export function createIntakeStore(): QuilStore {
  return new QuilStore(createProjectState('proj-intake' as never, 'Intake'))
}
