// Snapshot provenance — a record written by anything other than the app's own
// writer must still load.
//
// Two defects used to make that impossible:
//
// 1. The checksum was not FNV-1a. It multiplied with `hash * 0x01000193`
//    (a float multiply that loses 32-bit precision) instead of
//    `Math.imul(...)`, so every writer that implemented the documented
//    algorithm computed a different value and the record was rejected as
//    corrupt. The canonical FNV-1a is now used, and legacy records are still
//    accepted.
//
// 2. The serializer emitted live objects — `intakeStatus` (whose `pages` is a
//    Map) and the `pageIntake` values (whose `slots`/`facts` are Maps). JSON
//    turns a Map into `{}`, so the checksum was computed over a string no
//    other writer could reproduce, and the stored record did not round-trip.
//    The serializer is now canonical and JSON-safe, and the deserializer
//    rebuilds maps from entries, objects, or Maps.
//
// These tests write records the way an outside writer would.

import { describe, expect, it } from 'vitest'
import { projectRepository, serializeProjectState } from '../../src/persistence'
import { createProjectState, applyCommand } from '../../src/core'
import type { PageId, ProjectId } from '../../src/core'
import { newCommandId } from '../../src/engine/command-id'

/** Canonical FNV-1a — what the documented algorithm computes. */
function checksum(data: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < data.length; i++) {
    hash ^= data.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) | 0
  }
  return hash >>> 0
}

/** The pre-fix algorithm, for records written by older builds. */
function checksumLegacy(data: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < data.length; i++) {
    hash ^= data.charCodeAt(i)
    hash = (hash * 0x01000193) | 0
  }
  return hash >>> 0
}

async function writeRecord(projectId: string, state: unknown, hash: (s: string) => number): Promise<void> {
  await projectRepository.init()
  const db = (projectRepository as unknown as { db: { projects: { put: (r: unknown) => Promise<unknown> } } }).db
  const serialized = state as Record<string, unknown>
  await db.projects.put({
    id: projectId,
    state: serialized,
    rev: (serialized.rev as number) ?? 0,
    schemaVersion: (serialized.schemaVersion as number) ?? 4,
    checksum: hash(JSON.stringify(serialized)),
    updatedAt: Date.now(),
  })
}

function projectWithPage(projectId: string): ReturnType<typeof createProjectState> {
  const state = createProjectState(projectId as ProjectId, 'External')
  const page = applyCommand(state, {
    type: 'add_page',
    commandId: newCommandId('p') as never,
    baseRev: state.rev,
    pageId: 'page-home' as PageId,
    name: 'Home',
  })
  if (!page.ok) throw new Error('page failed')
  return page.state
}

describe('snapshot provenance', () => {
  it('loads a record written in the canonical format', async () => {
    const projectId = 'proj-external-canonical' as ProjectId
    const state = projectWithPage(projectId)
    // An outside writer uses the exported canonical format.
    await writeRecord(projectId, serializeProjectState(state), checksum)

    const loaded = await projectRepository.load(projectId)
    expect(loaded).not.toBeNull()
    expect(loaded!.name).toBe('External')
    expect(loaded!.pages.size).toBe(1)
    expect([...loaded!.pages.values()][0]!.name).toBe('Home')
  })

  it('loads a record whose intake status pages are entry arrays', async () => {
    const projectId = 'proj-external-arrays' as ProjectId
    const state = createProjectState(projectId, 'Arrays')
    await writeRecord(projectId, {
      ...(serializeProjectState(state) as Record<string, unknown>),
      // The JSON shape an outside writer produces for a Map.
      intakeStatus: { project: 'confirmed', pages: [['page-home-1', 'confirmed']] },
    }, checksum)

    const loaded = await projectRepository.load(projectId)
    expect(loaded).not.toBeNull()
    expect(loaded!.intakeStatus.pages instanceof Map).toBe(true)
    expect(loaded!.intakeStatus.pages.get('page-home-1' as PageId)).toBe('confirmed')
  })

  it('still loads a record written with the legacy checksum', async () => {
    const projectId = 'proj-external-legacy' as ProjectId
    const state = projectWithPage(projectId)
    await writeRecord(projectId, serializeProjectState(state), checksumLegacy)

    const loaded = await projectRepository.load(projectId)
    expect(loaded).not.toBeNull()
    expect(loaded!.pages.size).toBe(1)
  })

  it('round-trips the app-written record unchanged', async () => {
    const projectId = 'proj-roundtrip' as ProjectId
    const state = createProjectState(projectId, 'Roundtrip')
    await projectRepository.init()
    await projectRepository.writeSnapshot(projectId, state)
    const loaded = await projectRepository.load(projectId)
    expect(loaded).not.toBeNull()
    expect(loaded!.name).toBe('Roundtrip')
  })

  it('rejects a record whose contents were altered after the checksum', async () => {
    const projectId = 'proj-tampered' as ProjectId
    const state = projectWithPage(projectId)
    await projectRepository.init()
    const db = (projectRepository as unknown as { db: { projects: { put: (r: unknown) => Promise<unknown> } } }).db
    const serialized = serializeProjectState(state) as Record<string, unknown>
    await db.projects.put({
      id: projectId,
      state: { ...serialized, name: 'Tampered' },
      rev: 0,
      schemaVersion: 4,
      checksum: checksum(JSON.stringify(serialized)),
      updatedAt: Date.now(),
    })

    await expect(projectRepository.load(projectId)).rejects.toThrow(/corrupt/i)
  })
})
