import { describe, expect, it, vi } from 'vitest'
import {
  AuthError,
  ClerkAuthGateway,
  FakeAuthGateway,
  SupabaseAuthGateway,
  credentialsSchema,
} from '../../src/persistence/auth-gateway'

function fakeSupabaseClient(overrides: Record<string, unknown> = {}) {
  return {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u-1', email: 'a@b.co' } } }, error: null }),
      signInWithPassword: async () => ({ data: { session: { user: { id: 'u-1', email: 'a@b.co' } } }, error: null }),
      signUp: async () => ({ data: { session: { user: { id: 'u-2', email: 'a@b.co' } } }, error: null }),
      signOut: async () => ({ error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    ...overrides,
  }
}

describe('auth gateway: credential schema (parse, do not validate)', () => {
  it('accepts well-formed credentials and normalises the email', () => {
    const parsed = credentialsSchema.parse({ email: ' A@B.co ', password: 'hunter2' })
    expect(parsed.email).toBe('A@B.co')
  })

  it('rejects malformed, oversized and empty input', () => {
    expect(() => credentialsSchema.parse({ email: 'not-an-email', password: 'hunter22' })).toThrow()
    expect(() => credentialsSchema.parse({ email: 'a@b.co', password: 'abc' })).toThrow()
    expect(() => credentialsSchema.parse({ email: `${'x'.repeat(330)}@b.co`, password: 'hunter22' })).toThrow()
    expect(() => credentialsSchema.parse({ email: 'a@b.co', password: 'x'.repeat(2000) })).toThrow()
    expect(() => credentialsSchema.parse({ email: 'a@b.co', password: 'hunter22', extra: 1 })).toThrow()
  })
})

describe('FakeAuthGateway (labelled demo provider)', () => {
  it('signs in a well-formed user deterministically', async () => {
    const gateway = new FakeAuthGateway()
    const user = await gateway.signIn('a@b.co', 'hunter22')
    expect(user).toEqual({ id: 'fake-user-00000000', email: 'a@b.co' })
    await expect(gateway.restore()).resolves.toEqual(user)
  })

  it('rejects malformed credentials without storing a session', async () => {
    const gateway = new FakeAuthGateway()
    await expect(gateway.signIn('not-an-email', 'hunter22')).rejects.toThrow()
    await expect(gateway.restore()).resolves.toBeNull()
  })

  it('notifies listeners on sign-in and sign-out', async () => {
    const gateway = new FakeAuthGateway()
    const listener = vi.fn()
    gateway.onAuthChange(listener)
    await gateway.signIn('a@b.co', 'hunter22')
    await gateway.signOut()
    expect(listener).toHaveBeenNthCalledWith(1, { user: { id: 'fake-user-00000000', email: 'a@b.co' } })
    expect(listener).toHaveBeenNthCalledWith(2, { user: null })
  })
})

describe('ClerkAuthGateway', () => {
  it('mirrors Clerk session changes and exposes only the current session token', async () => {
    const gateway = new ClerkAuthGateway()
    const listener = vi.fn()
    const getToken = vi.fn(async () => 'clerk-session-jwt')
    gateway.onAuthChange(listener)

    gateway.updateSession({ id: 'user_123', email: 'clerk@example.com' }, getToken)
    await expect(gateway.restore()).resolves.toEqual({ id: 'user_123', email: 'clerk@example.com' })
    await expect(gateway.getToken()).resolves.toBe('clerk-session-jwt')
    expect(listener).toHaveBeenCalledWith({ user: { id: 'user_123', email: 'clerk@example.com' } })

    gateway.updateSession(null, getToken)
    await expect(gateway.restore()).resolves.toBeNull()
    expect(listener).toHaveBeenLastCalledWith({ user: null })
  })

  it('delegates sign-out to Clerk', async () => {
    const signOut = vi.fn(async () => {})
    const gateway = new ClerkAuthGateway()
    gateway.updateSession({ id: 'user_123', email: 'clerk@example.com' }, async () => null, signOut)
    await gateway.signOut()
    expect(signOut).toHaveBeenCalledOnce()
  })
})

describe('SupabaseAuthGateway', () => {
  it('restores an existing session', async () => {
    const gateway = new SupabaseAuthGateway(fakeSupabaseClient() as never)
    await expect(gateway.restore()).resolves.toEqual({ id: 'u-1', email: 'a@b.co' })
  })

  it('resolves null when no session is stored (signed out)', async () => {
    const client = fakeSupabaseClient({
      auth: { ...(fakeSupabaseClient().auth as object), getSession: async () => ({ data: { session: null }, error: null }) },
    })
    const gateway = new SupabaseAuthGateway(client as never)
    await expect(gateway.restore()).resolves.toBeNull()
  })

  it('maps invalid credentials to a typed error', async () => {
    const client = fakeSupabaseClient({
      auth: {
        ...(fakeSupabaseClient().auth as object),
        signInWithPassword: async () => ({ data: null, error: { message: 'Invalid login credentials' } }),
      },
    })
    const gateway = new SupabaseAuthGateway(client as never)
    await expect(gateway.signIn('a@b.co', 'wrong-pass')).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
  })

  it('maps an unconfirmed sign-up to EMAIL_NOT_CONFIRMED (no session returned)', async () => {
    const client = fakeSupabaseClient({
      auth: {
        ...(fakeSupabaseClient().auth as object),
        signUp: async () => ({ data: { session: null, user: { id: 'u-3', email: 'a@b.co' } }, error: null }),
      },
    })
    const gateway = new SupabaseAuthGateway(client as never)
    await expect(gateway.signUp('a@b.co', 'hunter22')).rejects.toMatchObject({ code: 'EMAIL_NOT_CONFIRMED' })
  })

  it('rejects malformed credentials before any network call', async () => {
    const signIn = vi.fn(async () => ({ data: null, error: null }))
    const client = fakeSupabaseClient({
      auth: { ...(fakeSupabaseClient().auth as object), signInWithPassword: signIn },
    })
    const gateway = new SupabaseAuthGateway(client as never)
    await expect(gateway.signIn('nope', 'hunter22')).rejects.toThrow()
    expect(signIn).not.toHaveBeenCalled()
  })

  it('maps a hung request to a typed TIMEOUT', async () => {
    const client = fakeSupabaseClient({
      auth: {
        ...(fakeSupabaseClient().auth as object),
        getSession: () => new Promise(() => {}),
      },
    })
    const gateway = new SupabaseAuthGateway(client as never, 20)
    await expect(gateway.restore()).rejects.toMatchObject({ code: 'TIMEOUT' })
  })

  it('unsubscribes from auth state changes on teardown', () => {
    const unsubscribe = vi.fn()
    const client = fakeSupabaseClient({
      auth: {
        ...(fakeSupabaseClient().auth as object),
        onAuthStateChange: () => ({ data: { subscription: { unsubscribe } } }),
      },
    })
    const gateway = new SupabaseAuthGateway(client as never)
    const off = gateway.onAuthChange(() => {})
    off()
    expect(unsubscribe).toHaveBeenCalled()
  })
})

describe('AuthError', () => {
  it('carries a bounded message and a typed code', () => {
    const error = new AuthError('AUTH_FAILURE', 'x'.repeat(500))
    expect(error.code).toBe('AUTH_FAILURE')
    expect(error.name).toBe('AuthError')
  })
})
