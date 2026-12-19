import { expect, it, vi } from 'vitest'
import { demoProject, type ProjectState } from '../../src/core'
import { createWorkspaceStore, listProjects, persistNewProject } from '../../src/engine/projects'
import { installAuthGateway, signIn, signOut } from '../../src/engine/session'
import { getSyncStatus, recoverConflict } from '../../src/engine/cloud'
import { projectRepository, DexieProjectRepository, serializeProjectState } from '../../src/persistence/indexeddb-repository'
import { FakeAuthGateway } from '../../src/persistence/auth-gateway'
import { CloudSyncCoordinator } from '../../src/persistence/sync'
import { SupabaseRemoteError, type SupabaseRemoteGateway } from '../../src/persistence/supabase-remote'

function gateway(overrides: Partial<SupabaseRemoteGateway> = {}): SupabaseRemoteGateway {
  return {
    isConfigured: () => true, hasSession: async () => true, create: async () => {},
    listProjects: async () => [], load: async () => null, delete: async () => {},
    appendOps: async (projectId, rev, ops) => ({
      projectId, newRev: rev + ops.length, acceptedCommandIds: ops.map(op => op.commandId),
    }), ...overrides,
  }
}
const sign = async (email: string, cloud: SupabaseRemoteGateway | null = null) => {
  installAuthGateway(new FakeAuthGateway(), cloud)
  await signIn(email, 'fixture-only')
}
const edit = (index: number) => ({
  type: 'set_brief' as const, commandId: ('command-' + index) as never, baseRev: index, brief: 'Revision ' + (index + 1),
})

it('drains before reopening and partitions local reads, lists and queues by account', async () => {
  await sign('first@example.org')
  const state = demoProject()
  const id = state.projectId
  await persistNewProject(state)
  const store = createWorkspaceStore(id)
  await store.init()
  expect(store.dispatch(edit(0)).ok).toBe(true)
  store.dispose()
  const reopened = createWorkspaceStore(id)
  await reopened.init()
  expect(reopened.getState().brief).toBe('Revision 1')
  expect(reopened.getState().rev).toBe(1)
  await signOut()
  const create = vi.fn(async () => {})
  await sign('second@example.org', gateway({ create }))
  expect(await listProjects()).toEqual([])
  expect(await projectRepository.load(id)).toBeNull()
  await projectRepository.delete(id)
  expect(create).not.toHaveBeenCalled()
  await signOut()
  await sign('first@example.org', gateway({ create }))
  await vi.waitFor(() => expect(getSyncStatus(id).status).toBe('synced'))
  expect(create).toHaveBeenCalledTimes(1)
  expect((await projectRepository.load(id))?.brief).toBe('Revision 1')
  await signOut()
})

it('resumes after batch one, preserving all 405 command ids and exact snapshots', async () => {
  const repo = new DexieProjectRepository(100, 'audit-batches')
  await repo.init()
  const state = demoProject()
  const id = state.projectId
  await repo.ensureLeader(id)
  await repo.writeSnapshot(id, state, 17)
  await repo.appendOps(id, Array.from({ length: 405 }, (_, i) => ({
    commandId: edit(i).commandId, baseRev: i, command: edit(i), timestamp: i,
  })))
  await repo.flush(id)
  const sent: string[] = []
  const revisions: number[] = []
  let interrupted = true
  const remote = gateway({ appendOps: async (projectId, rev, ops, snapshot) => {
    if (rev === 117 && interrupted) throw Error('Offline')
    revisions.push(snapshot.rev)
    sent.push(...ops.map(op => op.commandId))
    return { projectId, newRev: rev + ops.length, acceptedCommandIds: ops.map(op => op.commandId) }
  } })
  const sync = new CloudSyncCoordinator(repo)
  sync.bind(remote)
  await sync.refresh(id)
  expect(sync.getStatus(id)).toMatchObject({ status: 'error', ackedRev: 117, pendingOps: 305 })
  interrupted = false
  const restart = new CloudSyncCoordinator(new DexieProjectRepository(100, 'audit-batches'))
  restart.bind(remote)
  await Promise.all([restart.retry(id), restart.retry(id)])
  expect(revisions).toEqual([100, 200, 300, 400, 405])
  expect(new Set(sent).size).toBe(405)
  expect(restart.getStatus(id)).toMatchObject({ status: 'synced', ackedRev: 422, pendingOps: 0 })
  repo.close(id)
}, 15000)

it('rechecks a third revision and preserves the local decisions before recovery', async () => {
  const local = demoProject()
  const id = local.projectId
  const server: ProjectState = { ...local, name: 'Remote history' }
  let rev = 8
  const remote = gateway({
    load: async () => ({ id, name: server.name, schemaVersion: 4, state: serializeProjectState(server), rev, updatedAt: 1 }),
    appendOps: async () => { throw new SupabaseRemoteError('STALE_BASE', 'Stale', id) },
  })
  await sign('conflict@example.org', remote)
  await projectRepository.init()
  await projectRepository.writeSnapshot(id, local, 7)
  const store = createWorkspaceStore(id)
  await store.init()
  expect(store.dispatch(edit(0)).ok).toBe(true)
  await store.drain()
  await vi.waitFor(() => expect(getSyncStatus(id).conflict?.remoteRev).toBe(8))
  rev = 9
  await expect(recoverConflict(id)).rejects.toMatchObject({ code: 'STALE_BASE' })
  expect((await projectRepository.journal(id))?.ops.length).toBe(1)
  const copy = await recoverConflict(id)
  expect((await projectRepository.load(copy))?.brief).toBe('Revision 1')
  expect((await projectRepository.load(copy))?.decisions).toEqual(local.decisions)
  expect((await projectRepository.load(id))?.name).toBe('Remote history')
  await signOut()
})

it('coalesces concurrent reads within one session and never reuses a settled project list', async () => {
  const list = vi.fn(async () => [])
  await sign('reads@example.org', gateway({ listProjects: list }))
  const [a,b] = await Promise.all([listProjects(), listProjects()])
  expect(list).toHaveBeenCalledTimes(1)
  expect(a).not.toBe(b)
  await listProjects()
  expect(list).toHaveBeenCalledTimes(2)
  await signOut()
})

it('does not publish another session’s delayed list', async () => {
  let release = () => {}
  const blocked = new Promise<void>(resolve => { release = resolve })
  const read = vi.fn(async () => { await blocked; return [] })
  await sign('old-list@example.org', gateway({ listProjects: read }))
  const old = listProjects()
  await vi.waitFor(() => expect(read).toHaveBeenCalled())
  await signOut()
  await sign('new-list@example.org', gateway())
  expect(await listProjects()).toEqual([])
  release()
  await expect(old).rejects.toThrow()
  await signOut()
})

it('can retry a failed hydration without sharing a rejected promise forever', async () => {
  await sign('failed-open@example.org')
  const state = demoProject()
  await persistNewProject(state)
  const load = vi.spyOn(projectRepository, 'load').mockRejectedValueOnce(new Error('disk unavailable'))
  const store = createWorkspaceStore(state.projectId)
  try {
    await expect(store.init()).rejects.toThrow('disk unavailable')
    await Promise.all([store.init(), store.init()])
    expect(store.getLifecycle()).toBe('ready')
    expect(load).toHaveBeenCalledTimes(2)
  } finally {
    load.mockRestore()
    store.dispose()
    await signOut()
  }
})

it('reads only index keys when listing large cached documents and pending uploads',async()=>{
  const repo=new DexieProjectRepository(50,'indexed-list-fixture')
  await repo.init()
  const state=demoProject()
  await repo.writeSnapshot(state.projectId,state,null)
  const table=Reflect.get(repo,'db').projects
  const read=vi.spyOn(table,'toArray')
  expect(await repo.pendingIds()).toEqual([state.projectId])
  expect(await repo.listProjects()).toMatchObject([{id:state.projectId,name:state.name}])
  expect(read).not.toHaveBeenCalled()
  await repo.delete(state.projectId)
})
