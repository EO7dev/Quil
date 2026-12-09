import { describe, expect, it, vi, beforeEach } from 'vitest'
import { referenceProject, type ProjectState } from '../../src/core'
import { AuthError, FakeAuthGateway } from '../../src/persistence/auth-gateway'
import { cloudSyncCoordinator, SyncError } from '../../src/persistence/sync'
import type { SupabaseRemoteGateway } from '../../src/persistence/supabase-remote'
import { serializeProjectState } from '../../src/persistence/indexeddb-repository'
import {
  getAuthState,
  initSession,
  signIn,
  signOut,
  subscribeAuth,
} from '../../src/engine/session'
import { installAuthGateway } from '../../src/engine/session'
import { createIntakeStore, createWorkspaceStore, listProjects, persistNewProject } from '../../src/engine/projects'
import { setStoredProviderConfig, getStoredProviderConfig } from '../../src/engine/ai/byok'

function fakeRemote(overrides: Partial<SupabaseRemoteGateway> = {}): SupabaseRemoteGateway {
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

function stateFor(id: string): ProjectState {
  const state = referenceProject()
  ;(state as unknown as { projectId: string }).projectId = id
  return state
}

beforeEach(() => {
  installAuthGateway(new FakeAuthGateway())
})

describe('engine session: state machine', () => {
  it('starts loading and reports signed-out before any sign-in', async () => {
    const state = await initSession()
    expect(state.status).toBe('signed-out')
    expect(state.user).toBeNull()
    expect(state.provider).toBe('fake')
  })

  it('signIn with a fake gateway produces a signed-in state and notifies subscribers', async () => {
    await initSession()
    const seen = vi.fn()
    subscribeAuth(seen)
    const result = await signIn('user@quil.dev', 'hunter22')
    expect(result.ok).toBe(true)
    expect(getAuthState().status).toBe('signed-in')
    expect(getAuthState().user?.email).toBe('user@quil.dev')
    expect(seen).toHaveBeenCalled()
  })

  it('signIn returns a typed error (no throw) for malformed credentials', async () => {
    await initSession()
    const result = await signIn('not-an-email', 'hunter22')
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toBeInstanceOf(AuthError)
    expect(getAuthState().status).toBe('signed-out')
  })

  it('initSession is idempotent and single-flight', async () => {
    const [a, b] = await Promise.all([initSession(), initSession()])
    expect(a).toEqual(b)
  })
})

describe('engine session: mandatory auth on project capabilities', () => {
  it('rejects project work for an unauthenticated user (fail closed)', async () => {
    await initSession()
    expect(() => createWorkspaceStore('proj-x' as never)).toThrow(AuthError)
    expect(() => createIntakeStore()).toThrow(AuthError)
    await expect(listProjects()).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    await expect(persistNewProject(stateFor('proj-x'))).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
  })

  it('allows project work after sign-in and binds cloud sync', async () => {
    const remote = fakeRemote()
    installAuthGateway(new FakeAuthGateway(), remote)
    await initSession()
    await signIn('user@quil.dev', 'hunter22')
    expect(() => createWorkspaceStore('proj-x' as never)).not.toThrow()
    await expect(listProjects()).resolves.toEqual([])
    const create = vi.fn()
    installAuthGateway(new FakeAuthGateway(), fakeRemote({ create }))
    await initSession()
    await signIn('user@quil.dev', 'hunter22')
    // replace coordinator remote: installAuthGateway rebinds via signIn
    await persistNewProject(stateFor('proj-created'))
    await vi.waitFor(() => expect(cloudSyncCoordinator.getStatus('proj-created').status).toBe('synced'))
  })
})

describe('engine session: sign-out semantics', () => {
  it('stops remote writes, disposes stores and clears BYOK memory; cloud projects untouched', async () => {
    const remote = fakeRemote()
    const deleteSpy = vi.fn()
    remote.delete = deleteSpy
    installAuthGateway(new FakeAuthGateway(), remote)
    await initSession()
    await signIn('user@quil.dev', 'hunter22')

    // Hold the BYOK key in memory (DEC-010) and open a store.
    setStoredProviderConfig({ provider: 'anthropic', model: 'm', baseUrl: 'https://api.anthropic.com', apiKey: 'sk-test-key' } as never)
    expect(getStoredProviderConfig()).not.toBeNull()
    const store = createWorkspaceStore('proj-live' as never)
    expect(cloudSyncCoordinator.isActive()).toBe(true)

    await signOut()

    expect(getAuthState().status).toBe('signed-out')
    expect(cloudSyncCoordinator.isActive()).toBe(false)
    expect(cloudSyncCoordinator.getStatus('proj-live').status).toBe('paused')
    expect(getStoredProviderConfig()).toBeNull()
    // Signing out must never delete cloud projects.
    expect(deleteSpy).not.toHaveBeenCalled()
    // The disposed store failed closed for further writes.
    expect(store.dispatch({ type: 'set_brief', commandId: 'c1', baseRev: 0, brief: 'x' }).ok).toBe(false)
  })

  it('survives a gateway signOut failure: local state is still signed out', async () => {
    const gateway = new FakeAuthGateway()
    gateway.signOut = async () => Promise.reject(new Error('network down'))
    installAuthGateway(gateway)
    await initSession()
    await signIn('user@quil.dev', 'hunter22')
    const result = await signOut()
    expect(result.ok).toBe(false)
    expect(getAuthState().status).toBe('signed-out')
  })

  it('treats a server-side session loss (auth change to null) as sign-out', async () => {
    const gateway = new FakeAuthGateway()
    installAuthGateway(gateway)
    await initSession()
    await signIn('user@quil.dev', 'hunter22')
    // Simulate expiry: the provider reports a null user while signed in.
    await (gateway as unknown as { signOut: () => Promise<void> }).signOut()
    await new Promise((r) => setTimeout(r, 0))
    expect(getAuthState().status).toBe('signed-out')
  })
})

describe('engine session: BYOK exclusion from persistence', () => {
  it('never serializes provider keys into project state', () => {
    setStoredProviderConfig({ provider: 'openai', model: 'gpt-test', baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-test-key' } as never)
    const json = JSON.stringify(serializeProjectState(referenceProject()))
    expect(json).not.toContain('apiKey')
    expect(json).not.toContain('sk-')
    expect(json).not.toContain('gpt')
  })

  it('sync errors never carry credential material', () => {
    const error = new SyncError('REMOTE_FAILURE', 'request failed', 'proj-1')
    expect(JSON.stringify(error)).not.toContain('sk-')
  })
})
