import { describe, expect, it } from 'vitest'
import { referenceProject } from '../../src/core'
import { SupabaseRemote, SupabaseRemoteError, createSupabaseRemote } from '../../src/persistence/supabase-remote'
import type { CommittedOp } from '../../src/persistence/repository'

function fakeClient(overrides: Record<string, unknown> = {}) {
  return {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'user-1' } } }, error: null }),
    },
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

describe('Supabase remote persistence gateway', () => {
  it('reports an authenticated session without exposing the client', async () => {
    const remote = new SupabaseRemote(fakeClient() as never)
    await expect(remote.hasSession()).resolves.toBe(true)
  })

  it('uses the Clerk JWT provider instead of Supabase Auth session storage', async () => {
    const getToken = async () => 'clerk-session-jwt'
    const remote = new SupabaseRemote(fakeClient() as never, 10_000, getToken)
    await expect(remote.hasSession()).resolves.toBe(true)
  })

  it('refuses cloud access when Clerk has no active token', async () => {
    const remote = new SupabaseRemote(fakeClient() as never, 10_000, async () => null)
    await expect(remote.hasSession()).resolves.toBe(false)
  })

  it('maps a valid atomic append response', async () => {
    const remote = new SupabaseRemote(fakeClient() as never)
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
    const remote = new SupabaseRemote(client as never)
    const malformed = { ...validOp, command: { type: 'unknown' } as never }

    await expect(remote.appendOps('proj-1', 0, [malformed], referenceProject())).rejects.toThrow()
    expect(calls).toBe(0)
  })

  it('rejects batches above the bounded operation limit', async () => {
    const remote = new SupabaseRemote(fakeClient() as never)
    const tooMany = Array.from({ length: 101 }, (_, index) => ({ ...validOp, commandId: `cmd-${index}` }))

    await expect(remote.appendOps('proj-1', 0, tooMany, referenceProject())).rejects.toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
    } satisfies Partial<SupabaseRemoteError>)
  })

  it('maps server stale-base errors to a typed conflict', async () => {
    const remote = new SupabaseRemote(fakeClient({
      rpc: () => ({ abortSignal: async () => ({ data: null, error: { message: 'stale base revision' } }) }),
    }) as never)

    await expect(remote.appendOps('proj-1', 0, [validOp], referenceProject())).rejects.toMatchObject({
      code: 'STALE_BASE',
      target: 'proj-1',
    })
  })

  it('returns null when Supabase browser configuration is absent', () => {
    expect(createSupabaseRemote(null)).toBeNull()
  })
})
