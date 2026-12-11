import { describe, expect, it, vi } from 'vitest'
import { referenceProject } from '../../src/core'
import { setStoredProviderConfig } from '../../src/engine/ai/byok'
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

const validProjectRow = {
  id: 'proj-1',
  name: 'Project One',
  schema_version: 4,
  rev: 0,
  state: referenceProject(),
  updated_at: '2026-12-11T00:00:00.000Z',
  created_at: '2026-12-10T00:00:00.000Z',
}

describe('Supabase remote persistence gateway', () => {
  it('reports an authenticated session without exposing the client', async () => {
    const remote = new SupabaseRemote(fakeClient() as never)
    await expect(remote.hasSession()).resolves.toBe(true)
  })

  it('configures the Supabase client with a Clerk token provider', async () => {
    const getToken = vi.fn(async () => 'clerk-session-jwt')
    const remote = createSupabaseRemote({
      url: 'https://quil-test.supabase.co',
      anonKey: 'public-anon-key',
      getToken,
    })
    expect(remote?.isConfigured()).toBe(true)
    await expect(remote?.hasSession()).resolves.toBe(true)
    expect(getToken).toHaveBeenCalled()
  })

  it('refuses cloud access when Clerk has no active token', async () => {
    const remote = new SupabaseRemote(fakeClient() as never, 10_000, async () => null)
    await expect(remote.hasSession()).resolves.toBe(false)
  })

  it('uses typed RPCs for create and parses a retrieved project row', async () => {
    const rpc = vi.fn((name: string, args: Record<string, unknown>) => ({
      abortSignal: async () => ({
        data: name === 'append_project_ops'
          ? { project_id: 'proj-1', new_rev: 1, accepted_command_ids: ['cmd-1'] }
          : null,
        error: null,
      }),
      name,
      args,
    }))
    const from = () => ({
      select: () => ({
        eq: () => ({
          abortSignal: () => ({ maybeSingle: async () => ({ data: validProjectRow, error: null }) }),
        }),
        order: () => ({ abortSignal: async () => ({ data: [], error: null }) }),
      }),
    })
    const tokenProvider = vi.fn(async () => 'clerk-session-jwt')
    const remote = new SupabaseRemote(fakeClient({ rpc, from }) as never, 10_000, tokenProvider)

    expect(await remote.hasSession()).toBe(true)
    await remote.create('proj-1', referenceProject())
    const loaded = await remote.load('proj-1')

    expect(rpc).toHaveBeenCalledWith('create_project', expect.objectContaining({
      p_project_id: 'proj-1',
      p_name: referenceProject().name,
      p_schema_version: referenceProject().schemaVersion,
    }))
    expect(loaded).toMatchObject({ id: 'proj-1', name: 'Project One', schemaVersion: 4, rev: 0 })
    expect(tokenProvider).toHaveBeenCalledOnce()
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

  it('rejects an oversized snapshot before sending the RPC', async () => {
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
    const oversized = referenceProject()
    oversized.name = 'x'.repeat(210_000)

    await expect(remote.create('proj-1', oversized)).rejects.toMatchObject({ code: 'PAYLOAD_TOO_LARGE' })
    expect(calls).toBe(0)
  })

  it('aborts an in-flight RPC when its timeout expires', async () => {
    let requestSignal: AbortSignal | undefined
    const client = fakeClient({
      rpc: () => ({
        abortSignal: (signal: AbortSignal) => {
          requestSignal = signal
          return new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () => reject(new Error('request aborted')), { once: true })
          })
        },
      }),
    })
    const remote = new SupabaseRemote(client as never, 5)

    await expect(remote.appendOps('proj-1', 0, [validOp], referenceProject())).rejects.toMatchObject({
      code: 'TIMEOUT',
      target: 'append:proj-1',
    })
    expect(requestSignal?.aborted).toBe(true)
  })

  it('maps malformed project rows and RPC responses to schema-incompatible errors', async () => {
    const malformedRow = { ...validProjectRow, schema_version: -1 }
    const clientWithBadRow = fakeClient({
      from: () => ({
        select: () => ({
          eq: () => ({ abortSignal: () => ({ maybeSingle: async () => ({ data: malformedRow, error: null }) }) }),
        }),
      }),
    })
    const remoteWithBadRow = new SupabaseRemote(clientWithBadRow as never)
    await expect(remoteWithBadRow.load('proj-1')).rejects.toMatchObject({ code: 'SCHEMA_INCOMPATIBLE' })

    const clientWithBadRpc = fakeClient({
      rpc: () => ({ abortSignal: async () => ({
        data: { project_id: 'proj-1', new_rev: -1, accepted_command_ids: ['cmd-1'] },
        error: null,
      }) }),
    })
    const remoteWithBadRpc = new SupabaseRemote(clientWithBadRpc as never)
    await expect(remoteWithBadRpc.appendOps('proj-1', 0, [validOp], referenceProject()))
      .rejects.toMatchObject({ code: 'SCHEMA_INCOMPATIBLE' })
  })

  it('does not include BYOK credentials in an RPC payload', async () => {
    const rpc = vi.fn(() => ({
      abortSignal: async () => ({
        data: { project_id: 'proj-1', new_rev: 1, accepted_command_ids: ['cmd-1'] },
        error: null,
      }),
    }))
    setStoredProviderConfig({
      provider: 'openai',
      model: 'gpt-test',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: 'sk-test-only-secret',
    })
    try {
      const remote = new SupabaseRemote(fakeClient({ rpc }) as never)
      await remote.create('proj-1', referenceProject())
      await remote.appendOps('proj-1', 0, [validOp], referenceProject())
      expect(JSON.stringify(rpc.mock.calls)).not.toContain('sk-test-only-secret')
      expect(JSON.stringify(rpc.mock.calls)).not.toContain('apiKey')
    } finally {
      setStoredProviderConfig(null)
    }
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
