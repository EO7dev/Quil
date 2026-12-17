import { afterEach, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { demoProject } from '../../src/core'
import { createWorkspaceStore, getSyncStatus, listProjects, signIn, signOut } from '../../src/engine'
import { installAuthGateway } from '../../src/engine/session'
import { QuilStore } from '../../src/engine/store'
import { FakeAuthGateway } from '../../src/persistence/auth-gateway'
import { projectRepository } from '../../src/persistence'
import { type SupabaseRemoteGateway } from '../../src/persistence/supabase-remote'
import { cloudSyncCoordinator } from '../../src/persistence/sync'
import { TopBar, ProjectMenu } from '../../src/app/workspace/TopBar'
import { ActivityStrip } from '../../src/app/workspace/ActivityStrip'
import { CloudStatus } from '../../src/app/workspace/CloudStatus'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import Projects from '../../src/pages/Projects'

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await signOut()
})

async function connect(email: string, overrides: Partial<SupabaseRemoteGateway>) {
  installAuthGateway(new FakeAuthGateway(), {
    isConfigured: () => true, hasSession: async () => true, create: async () => {},
    listProjects: async () => [], load: async () => null, delete: async () => {},
    appendOps: async (projectId, rev, ops) => ({
      projectId, newRev: rev + ops.length, acceptedCommandIds: ops.map(op => op.commandId),
    }), ...overrides,
  })
  await signIn(email, 'fixture-only')
  await projectRepository.init()
}

it('shows an aborted transaction, then local durability and a separate failed receipt until safe retry', async () => {
  const state = demoProject()
  const id = state.projectId
  const attempts: string[][] = []
  await connect('local@example.org', {
    appendOps: async (projectId, rev, ops) => {
      const ids = ops.map(op => op.commandId)
      attempts.push(ids)
      return { projectId, newRev: rev + ids.length, acceptedCommandIds: attempts.length === 1 ? [] : ids }
    },
  })
  await projectRepository.writeSnapshot(id, state, 7)
  const store = createWorkspaceStore(id)
  await store.init()
  render(<MemoryRouter><WorkspaceControllerProvider store={store}>
    <TopBar store={store} /><ActivityStrip store={store} />
  </WorkspaceControllerProvider></MemoryRouter>)
  const cloud = () => screen.getByTestId('cloud-status').textContent
  await waitFor(() => expect(cloud()).toContain('Cloud synced'))
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementationOnce(() => { throw new DOMException('Quota', 'QuotaExceededError') })
  await act(async () => {
    expect(store.dispatch({ type: 'set_brief', commandId: 'cmd-local', baseRev: state.rev, brief: 'Preserve me' }).ok).toBe(true)
    await expect(store.drain()).rejects.toBeDefined()
  })
  expect(screen.getByTestId('save-state').textContent).toContain('Save failed')
  expect(store.getState().brief).toBe('Preserve me')
  expect((await projectRepository.journal(id))?.state.brief).toBe(state.brief)
  expect(attempts).toHaveLength(0)
  expect(cloud()).not.toContain('Cloud synced')
  expect(screen.getByTestId('activity-strip').textContent).not.toMatch(/retrying|automatically/)
  fireEvent.click(screen.getByRole('button', { name: 'Retry save' }))
  await waitFor(() => expect(cloud()).toContain('Cloud sync failed'))
  expect(screen.getByTestId('save-state').textContent).toContain('Saved')
  expect(await projectRepository.journal(id)).toMatchObject({ rev: 7, state: { brief: 'Preserve me' }, ops: [{ commandId: 'cmd-local' }] })
  fireEvent.click(screen.getByRole('button', { name: 'Retry sync' }))
  await waitFor(() => expect(cloud()).toContain('Cloud synced'))
  expect(attempts).toEqual([['cmd-local'], ['cmd-local']])
  expect(await projectRepository.journal(id)).toMatchObject({ rev: 8, ops: [], state: { rev: state.rev + 1 } })
})

it('cannot label a clean cached copy synced when the remote session expired', async () => {
  await connect('expired@example.org', { hasSession: async () => false })
  const state = demoProject()
  await projectRepository.writeSnapshot(state.projectId, state, 4)
  render(<CloudStatus id={state.projectId} />)
  await act(() => cloudSyncCoordinator.refresh(state.projectId))
  expect(screen.getByTestId('cloud-status').textContent).toMatch(/paused|sign in/i)
  expect((await projectRepository.journal(state.projectId))?.rev).toBe(4)
  expect(getSyncStatus(state.projectId).status).toBe('paused')
})

it('keeps a pending project visible when a create is acknowledged during the list request', async () => {
  const state = demoProject()
  const id = state.projectId
  let acknowledged = false
  await connect('list@example.org', { listProjects: async () => {
    if (acknowledged) return [{ id, name: state.name, schemaVersion: state.schemaVersion, updatedAt: 1 }]
    await cloudSyncCoordinator.refresh(id)
    acknowledged = true
    return []
  } })
  await projectRepository.writeSnapshot(id, state, null)
  render(<MemoryRouter><Projects /></MemoryRouter>)
  await screen.findByTestId('project-row-' + id)
  expect(getSyncStatus(id).status).toBe('synced')
  expect((await listProjects()).map(p => p.id)).toEqual([id])
})

it('clears stale retry feedback when switching projects and when sync later succeeds', async () => {
  let finish!: () => void
  await connect('retry@example.org', { create: () => new Promise((_, reject) => {
    finish = () => reject(new Error('Network'))
  }) })
  const state = demoProject()
  const id = state.projectId
  await projectRepository.writeSnapshot(id, state, null)
  const ui = render(<CloudStatus id={id} />)
  fireEvent.click(screen.getByRole('button', { name: 'Retry sync' }))
  await waitFor(() => expect(finish).toBeDefined())
  ui.rerender(<CloudStatus id="proj-other" />)
  expect(screen.getByRole('button', { name: 'Retry sync' }).hasAttribute('disabled')).toBe(false)
  await act(async () => { finish(); await vi.waitFor(() => expect(getSyncStatus(id).status).toBe('error')) })
  expect(screen.queryByRole('alert')).toBeNull()
  expect((await projectRepository.journal(id))?.rev).toBeNull()
  ui.rerender(<CloudStatus id={id} />)
  fireEvent.click(screen.getByRole('button', { name: 'Retry sync' }))
  await waitFor(() => expect(getSyncStatus(id).status).toBe('syncing'))
  await act(async () => { finish(); await vi.waitFor(() => expect(getSyncStatus(id).status).toBe('error')) })
  await act(async () => {
    await projectRepository.acknowledge(id, null, [], state)
    await cloudSyncCoordinator.refresh(id)
  })
  expect(screen.getByTestId('cloud-status').textContent).toContain('Cloud synced')
  expect(screen.queryByRole('alert')).toBeNull()
})

it('reports a blocked React download, releases the URL and allows retry without changing the design', () => {
  const store = new QuilStore(demoProject())
  const before = store.getState()
  const revoke = vi.fn()
  const create = vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:retry')
  vi.stubGlobal('URL', class extends URL { static override createObjectURL = create; static override revokeObjectURL = revoke })
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click')
    .mockImplementationOnce(() => { throw new DOMException('private detail', 'SecurityError') })
    .mockImplementationOnce(() => {})
  render(<MemoryRouter><ProjectMenu store={store} /></MemoryRouter>)
  fireEvent.click(screen.getByRole('button', { name: 'Demo' }))
  const download = screen.getByRole('menuitem', { name: 'Export React' })
  fireEvent.click(download)
  expect(screen.getByRole('alert').textContent).toMatch(/download.*retry/i)
  expect(screen.getByRole('alert').textContent).not.toContain('private detail')
  expect(revoke).toHaveBeenCalledWith('blob:first')
  expect(store.getState()).toBe(before)
  fireEvent.click(download)
  expect(click).toHaveBeenCalledTimes(2)
  expect(screen.queryByRole('alert')).toBeNull()
  expect(store.getState()).toBe(before)
})

it('reports a delayed drain and retains the edit without double-writing it on retry', async () => {
  const state = demoProject()
  const id = state.projectId
  await connect('slow@example.org', {})
  await projectRepository.writeSnapshot(id, state, 0)
  const store = createWorkspaceStore(id)
  await store.init()
  await cloudSyncCoordinator.refresh(id)
  render(<MemoryRouter><WorkspaceControllerProvider store={store}><TopBar store={store} /></WorkspaceControllerProvider></MemoryRouter>)
  const original = projectRepository.flush.bind(projectRepository)
  let resume!: () => void
  const stalled = new Promise<void>(resolve => { resume = resolve })
  const slow = vi.spyOn(projectRepository, 'flush').mockImplementation(() => stalled.then(() => original(id)))
  vi.useFakeTimers()
  try {
    act(() => { store.dispatch({ type: 'set_brief', commandId: 'cmd-slow', baseRev: 0, brief: 'Recover' }) })
    fireEvent.click(screen.getByRole('link', { name: 'Settings' }))
    await act(() => vi.advanceTimersByTimeAsync(10001))
    expect(screen.getByTestId('save-state').textContent).toMatch(/failed|timed out/i)
    expect(store.getState().brief).toBe('Recover')
    expect(screen.getByRole('button', { name: 'Retry save' })).toBeTruthy()
  } finally {
    vi.useRealTimers()
    slow.mockRestore()
    resume()
    await act(() => store.drain())
  }
  expect((await projectRepository.journal(id))?.state).toMatchObject({ rev: 1, brief: 'Recover' })
  expect(screen.getByTestId('save-state').textContent).toContain('Saved')
})
