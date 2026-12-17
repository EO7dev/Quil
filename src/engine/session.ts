// src/engine/session.ts — the UI-facing authenticated session contract.
//
// The frontend NEVER imports Supabase or persistence internals. It talks to
// this module through the engine barrel only and receives typed results and
// errors. Auth is MANDATORY: there is no guest workspace, no anonymous
// project creation and no local-only editing mode (product decision, see
// docs/features/FEATURE-SUPABASE-PERSISTENT-MEMORY-PLAN.md).
//
// Sign-out / session-expiry semantics (all tested):
// 1. Remote writes stop immediately (sync coordinator pauses; outbox kept).
// 2. Sensitive in-memory project state is cleared: every registered store is
//    disposed and the BYOK provider key is dropped from memory.
// 3. Cloud projects are untouched — signing back in recovers everything.

import { createClient } from '@supabase/supabase-js'
import {
  AuthError,
  ClerkAuthGateway,
  FakeAuthGateway,
  SupabaseAuthGateway,
  type AuthGateway,
  type AuthUser,
} from '../persistence/auth-gateway'
import { selectRepository } from '../persistence/indexeddb-repository'
import { cloudSyncCoordinator, startSync } from '../persistence/sync'
import { createSupabaseRemote, type SupabaseRemoteGateway } from '../persistence/supabase-remote'
import { setStoredProviderConfig } from './ai/byok'
import type { QuilStore } from './store'

export type AuthStatus = 'loading' | 'signed-out' | 'signed-in'
export type AuthProviderKind = 'clerk' | 'supabase' | 'fake' | 'none'

export interface AuthState {
  readonly exitFailed?: boolean
  readonly status: AuthStatus
  /** Null unless status === 'signed-in'. Never carries provider secrets. */
  readonly user: AuthUser | null
  /** Which gateway backs the session ('none' when auth cannot be provided). */
  readonly provider: AuthProviderKind
}

export type AuthResult<T> = { ok: true; value: T } | { ok: false; error: AuthError }

export function authOk<T>(value: T): AuthResult<T> {
  return { ok: true, value }
}

export function authFail(error: AuthError): AuthResult<never> {
  return { ok: false, error }
}

// Issue a separate remote client for each sign-in. A delayed request from
// an older coordinator must never borrow the new subject's token.
function clerkRemoteFactory(clerk: ClerkAuthGateway, url?: string, anonKey?: string) {
  return (subject: string): SupabaseRemoteGateway | null => {
    if (!url || !anonKey) return null
    return createSupabaseRemote({ url, anonKey, getToken: async () => {
      if (state.user?.id !== subject) return null
      const token = await clerk.getToken()
      return getAuthState().user?.id === subject ? token : null
    } })
  }
}

let forUser: ReturnType<typeof clerkRemoteFactory> | null = null

function resolveGateway(): { gateway: AuthGateway | null; provider: AuthProviderKind; remote: SupabaseRemoteGateway | null } {
  const fake = import.meta.env.VITE_TEST_FAKE_AUTH
  const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()
  const url = import.meta.env.VITE_SUPABASE_URL
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (clerkPublishableKey) {
    const clerkGateway = new ClerkAuthGateway()
    forUser = clerkRemoteFactory(clerkGateway, url, anonKey)
    return { gateway: clerkGateway, provider: 'clerk', remote: null }
  }
  if (url && anonKey) {
    // The anon key is public by design; RLS is the security boundary. There
    // is no service-role key anywhere in the browser bundle.
    const client = createClient(url, anonKey)
    forUser = subject => createSupabaseRemote({ url, anonKey, getToken: async () => {
      const { data } = await client.auth.getSession()
      return state.user?.id === subject && data.session?.user.id === subject ? data.session.access_token : null
    } })
    return {
      gateway: new SupabaseAuthGateway(client),
      provider: 'supabase',
      remote: null,
    }
  }
  if (fake === 'true') {
    // Explicitly-labelled demo identity (SCR-003). Never a silent fallback:
    // it is only selected when this env var is set on purpose.
    return { gateway: new FakeAuthGateway(), provider: 'fake', remote: null }
  }
  return { gateway: null, provider: 'none', remote: null }
}

let gateway: AuthGateway | null = null
let provider: AuthProviderKind = 'none'
let remoteGateway: SupabaseRemoteGateway | null = null
let state: AuthState = { status: 'loading', user: null, provider: 'none' }
let initPromise: Promise<AuthState> | null = null
let signOutInFlight: Promise<AuthResult<null>> | null = null
const listeners = new Set<(state: AuthState) => void>()
const stores = new Set<QuilStore>()
let detachAuthChanges: (() => void) | null = null

function setState(next: AuthState): void {
  state = next
  for (const listener of listeners) listener(state)
}

export function getAuthState(): AuthState {
  return state
}

export function subscribeAuth(listener: (state: AuthState) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Restore a persisted session at startup. Idempotent and single-flight, so
 * every surface can await it without double network calls.
 */
export function initSession(): Promise<AuthState> {
  if (!initPromise) {
    // A gateway installed via installAuthGateway (tests, deterministic stubs)
    // takes precedence over environment resolution.
    if (gateway === null) {
      const resolved = resolveGateway()
      gateway = resolved.gateway
      provider = resolved.provider
      remoteGateway = resolved.remote
    }
    initPromise = doInit()
  }
  return initPromise
}

async function doInit(): Promise<AuthState> {
  attachAuthChangeListener()
  if (!gateway) {
    setState({ status: 'signed-out', user: null, provider })
    return state
  }
  try {
    const user = await gateway.restore()
    // A provider event (notably Clerk's React bridge) may establish a session
    // while restore is still resolving. Never let an older null restore win.
    if (state.status === 'signed-in') return state
    if (user) {
      activateSession(user)
    } else {
      // No persisted session: remote writes must be refused until sign-in.
      cloudSyncCoordinator.stop()
      setState({ status: 'signed-out', user: null, provider })
    }
  } catch (error) {
    // A failed restore still leaves the app usable: the user can sign in again.
    cloudSyncCoordinator.stop()
    setState({ status: 'signed-out', user: null, provider })
    if (!(error instanceof AuthError)) throw error
  }
  return state
}

function attachAuthChangeListener(): void {
  if (detachAuthChanges || !gateway) return
  detachAuthChanges = gateway.onAuthChange(({ user }) => {
    if (user) activateSession(user)
    else if (state.status === 'signed-in') void handleSessionLost()
  })
}

/** Called only by the Clerk React bridge; all other UI auth uses engine methods. */
export function syncClerkSession(
  user: AuthUser | null,
  getToken: () => Promise<string | null>,
  signOut: () => Promise<void>,
): void {
  if (!gateway && import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()) {
    const resolved = resolveGateway()
    gateway = resolved.gateway
    provider = resolved.provider
    remoteGateway = resolved.remote
  }
  if (!(gateway instanceof ClerkAuthGateway)) return
  attachAuthChangeListener()
  gateway.updateSession(user, getToken, signOut)
}

function activateSession(user: AuthUser): void {
  if (signOutInFlight) return
  if (state.user?.id === user.id && state.provider === provider && state.user.email === user.email &&
    (cloudSyncCoordinator.isActive() || !remoteGateway)) return
  if (state.user) void handleSessionLost()
  const subject = provider === 'fake' ? user.email : user.id
  const repo = selectRepository(provider + '/' + subject)
  if (forUser) remoteGateway = forUser(user.id)
  startSync(repo, remoteGateway)
  setState({ status: 'signed-in', user, provider })
}

/** Internal (engine/cloud.ts): the active session's remote gateway, or null.
 * Fails closed on the session status, not only on the coordinator flag. */
export function remoteGatewayIfActive(): SupabaseRemoteGateway | null {
  if (state.status !== 'signed-in') return null
  return cloudSyncCoordinator.isActive() ? remoteGateway : null
}

/**
 * Sign in. Validates credentials locally first (bounded, no network on
 * malformed input) and returns a typed result — no throwing across the UI
 * boundary.
 */
export async function signIn(email: string, password: string): Promise<AuthResult<AuthUser>> {
  if (!gateway) return authFail(new AuthError('NOT_CONFIGURED', 'Authentication is not configured in this environment'))
  try {
    const user = await gateway.signIn(email, password)
    activateSession(user)
    return authOk(user)
  } catch (error) {
    return authFail(toAuthError(error))
  }
}

/** Create an account and open a session. Same contract as signIn. */
export async function signUp(email: string, password: string): Promise<AuthResult<AuthUser>> {
  if (!gateway) return authFail(new AuthError('NOT_CONFIGURED', 'Authentication is not configured in this environment'))
  try {
    const user = await gateway.signUp(email, password)
    activateSession(user)
    return authOk(user)
  } catch (error) {
    return authFail(toAuthError(error))
  }
}

/**
 * Sign out. Order matters:
 * 1. Flip local state to signed-out — remote writes are refused from now on.
 * 2. Pause the sync coordinator (outbox retained; cloud projects untouched).
 * 3. Dispose every registered store — clears in-memory project state.
 * 4. Drop the BYOK provider key from memory (DEC-010).
 * 5. Invalidate the session server-side.
 */
export async function signOut(): Promise<AuthResult<null>> {
  if (signOutInFlight) return signOutInFlight
  signOutInFlight = doSignOut().finally(() => {
    signOutInFlight = null
  })
  return signOutInFlight
}

async function doSignOut(): Promise<AuthResult<null>> {
  try {
    await Promise.all([...stores].map(store => store.drain()))
  } catch {
    return authFail(new AuthError('TIMEOUT', 'Local save failed. Retry before signing out.'))
  }
  setState({ status: 'signed-out', user: null, provider })
  cloudSyncCoordinator.stop()
  for (const store of stores) {
    try {
      store.dispose()
    } catch {
      // Disposal never blocks sign-out; local caches stay recoverable.
    }
  }
  stores.clear()
  setStoredProviderConfig(null)
  if (gateway) {
    try {
      await gateway.signOut()
    } catch (error) {
      setState({ ...state, exitFailed: true })
      return authFail(toAuthError(error))
    }
  }
  return authOk(null)
}

/** Session expired server-side: same cleanup as an explicit sign-out. */
async function handleSessionLost(): Promise<void> {
  setState({ status: 'signed-out', user: null, provider })
  cloudSyncCoordinator.stop()
  for (const store of stores) {
    try {
      store.dispose()
    } catch {
      // Same tolerance as sign-out.
    }
  }
  stores.clear()
  setStoredProviderConfig(null)
}

/** Internal: engine project functions call this before any project work. */
export function requireSessionUser(): AuthUser {
  if (state.status !== 'signed-in' || !state.user) {
    throw new AuthError('UNAUTHENTICATED', 'Sign in to access your projects')
  }
  return state.user
}

/** True when remote persistence is wired for the active session. */
export function hasCloudPersistence(): boolean {
  return remoteGateway !== null && cloudSyncCoordinator.isActive()
}

/** Internal: attach a gateway without env resolution (tests, deterministic stubs). */
export function installAuthGateway(installed: AuthGateway, remote: SupabaseRemoteGateway | null = null): void {
  cloudSyncCoordinator.stop()
  detachAuthChanges?.()
  detachAuthChanges = null
  forUser = null
  gateway = installed
  provider = installed.kind
  remoteGateway = remote
  initPromise = null
  setState({ status: 'signed-out', user: null, provider })
  attachAuthChangeListener()
}

/** Internal: engine store factories register every live store here. */
export function registerStore(store: QuilStore): void {
  stores.add(store)
}
export function unregisterStore(store: QuilStore): void {
  stores.delete(store)
}

function toAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error
  const message = error instanceof Error ? error.message.slice(0, 200) : 'Authentication failed'
  return new AuthError('AUTH_FAILURE', message)
}
