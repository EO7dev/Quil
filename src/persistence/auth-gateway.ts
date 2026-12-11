// src/persistence/auth-gateway.ts
// Identity boundary for Quil. Authentication is MANDATORY: there is no guest
// workspace, no anonymous project creation and no local-only editing mode.
// The UI never talks to Supabase directly — it goes through the engine, and
// the engine only ever sees this gateway interface plus typed errors.
//
// Two implementations:
// - ClerkAuthGateway: production identity (Clerk session/JWT).
// - SupabaseAuthGateway: alternate production identity (email + password).
// - FakeAuthGateway: deterministic, in-memory, explicitly-labelled demo
//   provider (SCR-003: mocks are never a silent fallback) enabled only when
//   VITE_TEST_FAKE_AUTH=true. It exists so the UI contract can be built and
//   tested without network credentials.
//
// A service-role key must never appear here or anywhere client-side; the
// browser receives the public URL + anon key only, and RLS enforces ownership.

import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'

export type AuthErrorCode =
  | 'NOT_CONFIGURED'
  | 'UNAUTHENTICATED'
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_TAKEN'
  | 'EMAIL_NOT_CONFIRMED'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'AUTH_FAILURE'

/** Typed auth failure. Carries a machine-readable code for the UI. */
export class AuthError extends Error {
  readonly code: AuthErrorCode
  constructor(code: AuthErrorCode, message: string) {
    super(message)
    this.name = 'AuthError'
    this.code = code
  }
}

export interface AuthUser {
  readonly id: string
  readonly email: string
}

export type AuthChange = { user: AuthUser | null }

export type AuthChangeListener = (change: AuthChange) => void

/** Hard input bounds (AGENTS.md: bound everything; parse, don't validate). */
export const MAX_EMAIL_LENGTH = 320
export const MAX_PASSWORD_LENGTH = 1024

export const credentialsSchema = z
  .object({
    email: z.string().trim().min(3).max(MAX_EMAIL_LENGTH).email(),
    password: z.string().min(6).max(MAX_PASSWORD_LENGTH),
  })
  .strict()

export interface AuthGateway {
  /** Which implementation is behind the engine session (diagnostics only). */
  readonly kind: 'clerk' | 'supabase' | 'fake'
  /** Restore a persisted session at startup. Resolves null when signed out. */
  restore(): Promise<AuthUser | null>
  signIn(email: string, password: string): Promise<AuthUser>
  signUp(email: string, password: string): Promise<AuthUser>
  /** Invalidate the session server-side. Local cleanup is the engine's job. */
  signOut(): Promise<void>
  /** Fires when the session is established, replaced, lost or expiring. */
  onAuthChange(listener: AuthChangeListener): () => void
}

function toUser(raw: { id: string; email?: string | null }): AuthUser | null {
  if (typeof raw?.id !== 'string' || raw.id.length === 0 || raw.id.length > 128) return null
  const email = typeof raw.email === 'string' ? raw.email : ''
  if (email.length === 0 || email.length > MAX_EMAIL_LENGTH) return null
  return { id: raw.id, email }
}

/**
 * Deterministic in-memory provider for tests and the explicitly-labelled demo
 * mode. Never selected by default: only VITE_TEST_FAKE_AUTH=true enables it.
 * Credentials are accepted when well-formed; exactly one demo user exists, so
 * behaviour is reproducible across runs and devices-in-tests.
 */
export class FakeAuthGateway implements AuthGateway {
  readonly kind = 'fake' as const
  private user: AuthUser | null = null
  private readonly listeners = new Set<AuthChangeListener>()

  async restore(): Promise<AuthUser | null> {
    return this.user
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const creds = credentialsSchema.parse({ email, password })
    this.user = { id: 'fake-user-00000000', email: creds.email }
    this.emit(this.user)
    return this.user
  }

  async signUp(email: string, password: string): Promise<AuthUser> {
    return this.signIn(email, password)
  }

  async signOut(): Promise<void> {
    this.user = null
    this.emit(null)
  }

  onAuthChange(listener: AuthChangeListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit(user: AuthUser | null): void {
    for (const listener of this.listeners) listener({ user })
  }
}

/**
 * Adapter for Clerk's React-owned session. The React bridge supplies session
 * changes and token access; the persistence layer never imports Clerk hooks.
 */
export class ClerkAuthGateway implements AuthGateway {
  readonly kind = 'clerk' as const
  private user: AuthUser | null = null
  private tokenProvider: (() => Promise<string | null>) | null = null
  private signOutProvider: (() => Promise<void>) | null = null
  private readonly listeners = new Set<AuthChangeListener>()

  async restore(): Promise<AuthUser | null> {
    return this.user
  }

  async signIn(): Promise<AuthUser> {
    throw new AuthError('AUTH_FAILURE', 'Sign in through the Clerk form')
  }

  async signUp(): Promise<AuthUser> {
    throw new AuthError('AUTH_FAILURE', 'Sign up through the Clerk form')
  }

  async signOut(): Promise<void> {
    if (this.signOutProvider) await this.signOutProvider()
    else this.updateSession(null)
  }

  onAuthChange(listener: AuthChangeListener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  updateSession(
    user: AuthUser | null,
    getToken?: () => Promise<string | null>,
    signOut?: () => Promise<void>,
  ): void {
    this.user = user
    this.tokenProvider = getToken ?? null
    this.signOutProvider = signOut ?? null
    for (const listener of this.listeners) listener({ user })
  }

  async getToken(): Promise<string | null> {
    return this.tokenProvider ? this.tokenProvider() : null
  }
}

const AUTH_TIMEOUT_MS = 10_000

/** Map a raw provider error message to a typed, bounded code. */
function mapAuthError(message: string): AuthError {
  const lower = message.toLowerCase()
  if (lower.includes('invalid login credentials')) {
    return new AuthError('INVALID_CREDENTIALS', 'Email or password is incorrect')
  }
  if (lower.includes('already registered') || lower.includes('already been registered')) {
    return new AuthError('EMAIL_TAKEN', 'An account with this email already exists')
  }
  if (lower.includes('not confirmed') || lower.includes('confirm')) {
    return new AuthError('EMAIL_NOT_CONFIRMED', 'Confirm your email before signing in')
  }
  if (lower.includes('rate') || lower.includes('too many')) {
    return new AuthError('RATE_LIMITED', 'Too many attempts; try again shortly')
  }
  return new AuthError('AUTH_FAILURE', message.slice(0, 200))
}

/**
 * Production adapter over supabase-js auth. Bounded: every call is raced
 * against a fixed timeout so a hung request can never block the UI.
 */
export class SupabaseAuthGateway implements AuthGateway {
  readonly kind = 'supabase' as const
  private readonly client: SupabaseClient

  constructor(client: SupabaseClient, private readonly timeoutMs = AUTH_TIMEOUT_MS) {
    this.client = client
  }

  async restore(): Promise<AuthUser | null> {
    const { data, error } = await this.race(this.client.auth.getSession(), 'restore')
    if (error) throw mapAuthError(error.message)
    const session = data?.session
    if (!session?.user) return null
    return toUser(session.user)
  }

  async signIn(email: string, password: string): Promise<AuthUser> {
    const creds = credentialsSchema.parse({ email, password })
    const { data, error } = await this.race(
      this.client.auth.signInWithPassword(creds),
      'sign-in',
    )
    if (error) throw mapAuthError(error.message)
    const user = data?.session?.user ? toUser(data.session.user) : null
    if (!user) throw new AuthError('AUTH_FAILURE', 'Sign-in returned no usable session')
    return user
  }

  async signUp(email: string, password: string): Promise<AuthUser> {
    const creds = credentialsSchema.parse({ email, password })
    const { data, error } = await this.race(
      this.client.auth.signUp(creds),
      'sign-up',
    )
    if (error) throw mapAuthError(error.message)
    const user = data?.session?.user ? toUser(data.session.user) : null
    if (!user) throw new AuthError('EMAIL_NOT_CONFIRMED', 'Confirm your email before signing in')
    return user
  }

  async signOut(): Promise<void> {
    const { error } = await this.race(this.client.auth.signOut(), 'sign-out')
    if (error) throw mapAuthError(error.message)
  }

  onAuthChange(listener: AuthChangeListener): () => void {
    const { data } = this.client.auth.onAuthStateChange((_event, session) => {
      listener({ user: session?.user ? toUser(session.user) : null })
    })
    return () => {
      data.subscription.unsubscribe()
    }
  }

  private race<T>(operation: PromiseLike<T>, target: string): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        reject(new AuthError('TIMEOUT', `Authentication request timed out (${target})`))
      }, this.timeoutMs)
    })
    return Promise.race([Promise.resolve(operation), timeout]).finally(() => {
      if (timer) clearTimeout(timer)
    })
  }
}
