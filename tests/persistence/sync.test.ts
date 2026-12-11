import { describe, expect, it, vi } from 'vitest'
import { referenceProject, type ProjectState } from '../../src/core'
import type { CommittedOp } from '../../src/persistence/repository'
import type { RemoteAppendResult, SupabaseRemoteGateway } from '../../src/persistence/supabase-remote'
import { SupabaseRemoteError } from '../../src/persistence/supabase-remote'
import { CloudSyncCoordinator, SyncError } from '../../src/persistence/sync'

function op(id: string, baseRev = 0): CommittedOp {
  return {
    commandId: id,
    baseRev,
    command: { type: 'set_brief', commandId: id, baseRev, brief: 'A product brief' } as never,
    timestamp: Date.now(),
  }
}

/** Fake remote gateway: scriptable success/failure per call. */
function fakeRemote(overrides: Partial<SupabaseRemoteGateway> = {}): SupabaseRemoteGateway {
  return {
    isConfigured: () => true,
    hasSession: async () => true,
    create: async () => {},
    load: async () => null,
    listProjects: async () => [],
    appendOps: async (_projectId: string, expectedRev: number, ops: CommittedOp[]): Promise<RemoteAppendResult> => ({
      projectId: 'proj-1',
      newRev: expectedRev + ops.length,
      acceptedCommandIds: ops.map((o) => o.commandId),
    }),
    delete: async () => {},
    ...overrides,
  }
}

function stateWith(rev: number): ProjectState {
  const state = referenceProject()
  ;(state as unknown as { rev: number }).rev = rev
  return state
}

describe('CloudSyncCoordinator: queueing and drain', () => {
  it('uploads a queued create and then reports synced', async () => {
    const coordinator = new CloudSyncCoordinator()
    const create = vi.fn()
    const remote = fakeRemote({ create })
    coordinator.bind(remote)
    coordinator.queueCreate('proj-1', stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))
    expect(create).toHaveBeenCalledWith('proj-1', expect.anything())
    expect(coordinator.getStatus('proj-1').ackedRev).toBe(0)
  })

  it('uploads committed ops in bounded batches and tracks the acknowledged revision', async () => {
    const coordinator = new CloudSyncCoordinator()
    const batches: number[][] = []
    const remote = fakeRemote({
      appendOps: async (_pid, expectedRev, ops) => {
        batches.push(ops.map((o) => o.commandId.length))
        return { projectId: 'proj-1', newRev: expectedRev + ops.length, acceptedCommandIds: ops.map((o) => o.commandId) }
      },
    })
    coordinator.bind(remote)
    coordinator.queueCreate('proj-1', stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))
    coordinator.queueOps('proj-1', [op('cmd-1'), op('cmd-2')], stateWith(2))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))
    expect(coordinator.getStatus('proj-1').ackedRev).toBe(2)
    expect(batches.length).toBe(1)
  })

  it('drops only ops the server accepted (idempotent dedupe)', async () => {
    const coordinator = new CloudSyncCoordinator()
    const remote = fakeRemote({
      appendOps: async (_pid, expectedRev, ops) => {
        // The server permanently accepted cmd-1 (dedupe by command id); a
        // retry batch containing cmd-2 alone is rejected wholesale.
        const accepted = ops.filter((o) => o.commandId === 'cmd-1')
        return {
          projectId: 'proj-1',
          newRev: expectedRev + accepted.length,
          acceptedCommandIds: accepted.map((o) => o.commandId),
        }
      },
    })
    coordinator.bind(remote)
    coordinator.queueOps('proj-1', [op('cmd-1'), op('cmd-2')], stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('pending'))
    expect(coordinator.getStatus('proj-1').pendingOps).toBe(1)
    expect(coordinator.getStatus('proj-1').ackedRev).toBe(1)
  })
})

describe('CloudSyncCoordinator: failures never lose committed changes', () => {
  it('keeps the outbox and reports a typed error when the upload fails', async () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote({
      appendOps: async () => { throw new SupabaseRemoteError('REMOTE_FAILURE', 'boom', 'proj-1') },
    }))
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('error'))
    const status = coordinator.getStatus('proj-1')
    expect(status.pendingOps).toBe(1)
    expect(status.error).toBeInstanceOf(SyncError)
    expect((status.error as SyncError).code).toBe('REMOTE_FAILURE')
  })

  it('maps a stale base to a conflict and never clears the outbox', async () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote({
      appendOps: async () => { throw new SupabaseRemoteError('STALE_BASE', 'stale base revision', 'proj-1') },
    }))
    coordinator.queueOps('proj-1', [op('cmd-1'), op('cmd-2')], stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('conflict'))
    const status = coordinator.getStatus('proj-1')
    expect(status.pendingOps).toBe(2)
    expect(status.conflict).toEqual({ projectId: 'proj-1', remoteRev: 0, pendingOps: 2 })
  })

  it('recovers on a later successful retry', async () => {
    let failing = true
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote({
      appendOps: async (_pid, expectedRev, ops) => {
        if (failing) throw new SupabaseRemoteError('TIMEOUT', 'timed out', 'proj-1')
        return { projectId: 'proj-1', newRev: expectedRev + ops.length, acceptedCommandIds: ops.map((o) => o.commandId) }
      },
    }))
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('error'))
    failing = false
    await coordinator.retry('proj-1')
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))
    expect(coordinator.getStatus('proj-1').pendingOps).toBe(0)
  })
})

describe('CloudSyncCoordinator: session loss and sign-out', () => {
  it('stops remote writes and marks projects paused on sign-out', async () => {
    const coordinator = new CloudSyncCoordinator()
    const appendOps = vi.fn(async (_pid: string, expectedRev: number, ops: CommittedOp[]) =>
      ({ projectId: 'proj-1', newRev: expectedRev + ops.length, acceptedCommandIds: ops.map((o) => o.commandId) }))
    const remote = fakeRemote({ appendOps })
    coordinator.bind(remote)
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))

    coordinator.stop()
    expect(coordinator.isActive()).toBe(false)
    coordinator.queueOps('proj-1', [op('cmd-2')], stateWith(1))
    expect(coordinator.getStatus('proj-1').status).toBe('paused')
    // The upload was never attempted after stop().
    expect(appendOps).toHaveBeenCalledTimes(1)
    expect(coordinator.getStatus('proj-1').pendingOps).toBe(1)
  })

  it('pauses when the session expired mid-flight (hasSession false)', async () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote({ hasSession: async () => false }))
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('paused'))
    expect(coordinator.isActive()).toBe(false)
    expect(coordinator.getStatus('proj-1').pendingOps).toBe(1)
  })

  it('drains the outbox after a later sign-in (bind)', async () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(null) // signed out first
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    expect(coordinator.getStatus('proj-1').status).toBe('paused')
    coordinator.bind(fakeRemote())
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))
  })
})

describe('CloudSyncCoordinator: notifications and bookkeeping', () => {
  it('notifies subscribers only on meaningful transitions', async () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote())
    const listener = vi.fn()
    coordinator.subscribe('proj-1', listener)
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    await vi.waitFor(() => expect(listener.mock.lastCall![0] as { status: string }).toMatchObject({ status: 'synced' }))
    expect(listener.mock.calls.length).toBeGreaterThan(0)
  })

  it('unsubscribes cleanly', () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(null)
    const listener = vi.fn()
    const off = coordinator.subscribe('proj-1', listener)
    off()
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    expect(listener).not.toHaveBeenCalled()
  })

  it('forgets bookkeeping for a deleted project', async () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote())
    coordinator.queueCreate('proj-1', stateWith(0))
    await vi.waitFor(() => expect(coordinator.getStatus('proj-1').status).toBe('synced'))
    coordinator.forget('proj-1')
    expect(coordinator.getStatus('proj-1').status).toBe('synced') // default for active, ackedRev null
    expect(coordinator.getStatus('proj-1').ackedRev).toBeNull()
  })

  it('records a remote deletion so a stale outbox cannot resurrect it', () => {
    const coordinator = new CloudSyncCoordinator()
    coordinator.bind(fakeRemote())
    coordinator.queueOps('proj-1', [op('cmd-1')], stateWith(0))
    coordinator.noteRemoteDeleted('proj-1')
    expect(coordinator.getStatus('proj-1').pendingOps).toBe(0)
  })
})
