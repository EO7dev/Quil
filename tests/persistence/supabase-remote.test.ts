import { describe, expect, it } from 'vitest'
import { referenceProject } from '../../src/core'
import { SupabaseRemote, SupabaseRemoteError, createSupabaseRemote } from '../../src/persistence/supabase-remote'
import type { CommittedOp } from '../../src/persistence/repository'

function fakeClient(overrides: Record<string, unknown> = {}) {
  return {
    from: () => ({
      select: () => ({
        eq: () => ({ abortSignal: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
        order: () => ({ abortSignal: async () => ({ data: [], error: null }) }),
      }),
      delete: () => ({ eq: () => ({ abortSignal: async () => ({ error: null }) }) }),
    }),
    rpc: () => ({
      abortSignal: async () => ({
        data: { project_id: 'proj-1', new_rev: 1, accepted_command_ids: ['cmd-1'] },
        error: null,
      }),
    }),
    ...overrides,
  }
}

const token = async () => 'clerk-session-token'

const validOp: CommittedOp = {
  commandId: 'cmd-1',
  baseRev: 0,
  command: {
    type: 'set_brief',
    commandId: 'cmd-1' as never,
    baseRev: 0,
    brief: 'A product brief',
  },
  timestamp: Date.now(),
}

describe('Clerk-backed Supabase remote persistence gateway', () => {
  it('reports an authenticated Clerk session without using Supabase Auth', async () => {
    const remote = new SupabaseRemote(fakeClient() as never, token)
    await expect(remote.hasSession()).resolves.toBe(true)
  })

  it('reports no session when Clerk has no active token', async () => {
    const remote = new SupabaseRemote(fakeClient() as never, async () => null)
    await expect(remote.hasSession()).resolves.toBe(false)
  })

  it('maps a valid atomic append response', async () => {
    const remote = new SupabaseRemote(fakeClient() as never, token)
    const result = await remote.appendOps('proj-1', 0, [validOp], referenceProject())
    expect(result).toEqual({ projectId: 'proj-1', newRev: 1, acceptedCommandIds: ['cmd-1'] })
  })

  it('rejects malformed commands before any network call', async () => {
    let calls = 0
    const client = fakeClient({
      rpc: () => ({
        abortSignal: async () => {
          calls += 1
          return { data: null, error: null }
        },
      }),
    })
    const remote = new SupabaseRemote(client as never, token)
    const malformed = { ...validOp, command: { type: 'unknown' } as never }

    await expect(remote.appendOps('proj-1', 0, [malformed], referenceProject())).rejects.toThrow()
    expect(calls).toBe(0)
  })

  it('rejects batches above the bounded operation limit', async () => {
    const remote = new SupabaseRemote(fakeClient() as never, token)
    const tooMany = Array.from({ length: 101 }, (_, index) => ({ ...validOp, commandId: `cmd-${index}` }))

    await expect(remote.appendOps('proj-1', 0, tooMany, referenceProject())).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
    } satisfies Partial<SupabaseRemoteError>)
  })

  it('maps server stale-base errors to a typed conflict', async () => {
    const remote = new SupabaseRemote(fakeClient({
      rpc: () => ({ abortSignal: async () => ({ data: null, error: { message: 'stale base revision' } }) }),
    }) as never, token)

    await expect(remote.appendOps('proj-1', 0, [validOp], referenceProject())).rejects.toMatchObject({
      code: 'STALE_BASE',
      target: 'proj-1',
    })
  })

  it('returns null when Supabase browser configuration is absent', () => {
    expect(createSupabaseRemote(null)).toBeNull()
  })
})
