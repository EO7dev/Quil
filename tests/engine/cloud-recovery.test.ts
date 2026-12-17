import { describe, expect, it, beforeEach, vi } from 'vitest'
import { referenceProject, type ProjectState } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { installAuthGateway, signIn } from '../../src/engine/session'
import { FakeAuthGateway } from '../../src/persistence/auth-gateway'
import { serializeProjectState } from '../../src/persistence/indexeddb-repository'
import { projectRepository } from '../../src/persistence'
import type { SupabaseRemoteGateway } from '../../src/persistence/supabase-remote'
import { PersistenceError } from '../../src/persistence/repository'
import { FallbackLock } from '../../src/persistence/indexeddb-repository'

function remoteRow(id: string, schemaVersion: number, state: ProjectState) {
  // Shape of the parsed RemoteProject the gateway contract returns.
  return {
    id,
    name: state.name,
    schemaVersion,
    rev: 0,
    state: serializeProjectState(state),
    updatedAt: Date.now(),
  }
}

function remote(overrides: Partial<SupabaseRemoteGateway> = {}): SupabaseRemoteGateway {
  return {
    isConfigured: () => true,
    hasSession: async () => true,
    create: async () => {},
    load: async () => null,
    listProjects: async () => [],
    appendOps: async (_p, expectedRev, ops) => ({
      projectId: String(_p),
      newRev: expectedRev + ops.length,
      acceptedCommandIds: ops.map((o) => o.commandId),
    }),
    delete: async () => {},
    ...overrides,
  }
}

beforeEach(async () => {
  FallbackLock.reset()
  const idb = (globalThis as unknown as { indexedDB: IDBFactory }).indexedDB
  await new Promise<void>((resolve) => {
    const req = idb.deleteDatabase(projectRepository.databaseName)
    req.onsuccess = () => resolve()
    req.onerror = () => resolve()
  })
})

describe('second-device recovery (cloud hydration on open)', () => {
  it('recovers a project that exists only in the cloud and caches it locally', async () => {
    const cloudState = referenceProject()
    ;(cloudState as unknown as { projectId: string }).projectId = 'proj-remote-only'
    ;(cloudState as unknown as { name: string }).name = 'From the cloud'
    installAuthGateway(new FakeAuthGateway(), remote({
      load: async (id: string) => (id === 'proj-remote-only' ? remoteRow(id, 4, cloudState) : null),
    }))
    await installAuthGatewayAndInit()
    await signIn('user@quil.dev', 'hunter22')

    const store = new QuilStore(referenceProject())
    ;(store as unknown as { state: ProjectState }).state.projectId = 'proj-remote-only' as never
    await store.init()

    expect(store.getLifecycle()).toBe('ready')
    expect(store.getState().name).toBe('From the cloud')
    // The local cache is written so the next open works offline.
    await expect(projectRepository.load('proj-remote-only')).resolves.toMatchObject({ name: 'From the cloud' })
  })

  it('stays not-found when there is no remote copy (local-only behaviour unchanged)', async () => {
    installAuthGateway(new FakeAuthGateway(), remote())
    await installAuthGatewayAndInit()
    await signIn('user@quil.dev', 'hunter22')

    const store = new QuilStore(referenceProject())
    await store.init()
    expect(store.getLifecycle()).toBe('not-found')
  })

  it('reports a typed load error instead of not-found when the cloud copy is from the future', async () => {
    const cloudState = referenceProject()
    ;(cloudState as unknown as { projectId: string }).projectId = 'proj-future'
    installAuthGateway(new FakeAuthGateway(), remote({
      load: async () => remoteRow('proj-future', 9999, cloudState),
    }))
    await installAuthGatewayAndInit()
    await signIn('user@quil.dev', 'hunter22')

    const store = new QuilStore(referenceProject())
    await expect(store.init()).rejects.toBeInstanceOf(PersistenceError)
    expect(store.getLifecycle()).toBe('error')
    expect((store.getInitError() as PersistenceError).code).toBe('FUTURE_SCHEMA')
  })

  it('does not reach the cloud without an active session (fail closed)', async () => {
    const load = vi.fn(async () => remoteRow('proj-remote-only', 4, referenceProject()))
    installAuthGateway(new FakeAuthGateway(), remote({ load }))
    await installAuthGatewayAndInit()
    // Signed out on purpose: initSession leaves the state signed-out.

    const store = new QuilStore(referenceProject())
    await store.init()
    expect(load).not.toHaveBeenCalled()
    expect(store.getLifecycle()).toBe('not-found')
  })
})

async function installAuthGatewayAndInit(): Promise<void> {
  const { initSession } = await import('../../src/engine/session')
  await initSession()
}
