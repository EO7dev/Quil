// src/pages/Auth.tsx
// SCR-AUTH — Sign in / Sign up `/auth`. Authentication is mandatory before
// any workspace functionality: unauthenticated users may visit public
// marketing pages and this screen only. All engine interaction goes through
// the engine barrel — typed results, typed errors, no Supabase imports.
// Errors render as bounded, human copy per code (never raw provider text);
// every status change is announced via aria-live. Tokens only, WCAG AA.

import * as React from 'react'
import { consume, destination } from './destination'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { SignIn as ClerkSignIn, SignUp as ClerkSignUp } from '@clerk/react'
import { initSession, signIn, signUp, signOut, type AuthState } from '../engine'
import { subscribeAuth, getAuthState } from '../engine'
import { Button } from '../ui/primitives/Button'
import { Card } from '../ui/primitives/Card'
import { Input } from '../ui/primitives/Input'

const MAX_EMAIL_LENGTH = 320
const MAX_PASSWORD_LENGTH = 1024

/** Bounded, human copy per typed error code (UI owner decides wording). */
function describeAuthError(code: string): string {
  switch (code) {
    case 'INVALID_CREDENTIALS':
      return 'Email or password is incorrect.'
    case 'EMAIL_TAKEN':
      return 'An account with this email already exists. Sign in instead.'
    case 'EMAIL_NOT_CONFIRMED':
      return 'Confirm your email first, then sign in.'
    case 'RATE_LIMITED':
      return 'Too many attempts. Wait a moment and try again.'
    case 'NOT_CONFIGURED':
      return 'Authentication is not available in this environment.'
    case 'TIMEOUT':
      return 'The request timed out. Try again.'
    default:
      return 'Sign-in failed. Try again.'
  }
}

function useReturnAfterAuth(): void {
  const location = useLocation()
  const navigate = useNavigate()
  const [auth, setAuth] = React.useState<AuthState>(getAuthState())
  const returned = React.useRef(false)
  React.useEffect(() => subscribeAuth(setAuth), [])
  React.useEffect(() => {
    if (auth.status !== 'signed-in' || returned.current) return
    returned.current = true
    const saved = consume()
    navigate(destination(location.state?.from ?? saved), { replace: true })
  }, [auth.status, location.state, navigate])
}

function ClerkAuthScreen(): React.ReactElement {
  const location = useLocation()
  useReturnAfterAuth()
  const signUpMode = new URLSearchParams(location.search).get('mode') === 'sign-up'
  return (
    <div style={{ minHeight: '100vh', background: 'var(--shell)', color: 'var(--text)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: 'var(--space-6)' }}>
      <Card padded style={{ width: 420, maxWidth: '100%' }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', margin: '0 0 var(--space-4)' }}>
          {signUpMode ? 'Create your Quil account' : 'Sign in to Quil'}
        </h1>
        <p>AI features require your own Anthropic or OpenAI-compatible API key. Only synced changes follow you across devices.</p>
        {signUpMode
          ? <ClerkSignUp forceRedirectUrl="/auth" signInUrl="/auth" />
          : <ClerkSignIn forceRedirectUrl="/auth" signUpUrl="/auth?mode=sign-up" />}
        <p style={{ margin: 'var(--space-4) 0 0' }}>
          <Link to="/" style={{ color: 'var(--text-secondary)' }}>Back to home</Link>
        </p>
      </Card>
    </div>
  )
}

export default function Auth(): React.ReactElement {
  React.useEffect(() => { void initSession() }, [])
  const [auth, setAuth] = React.useState(getAuthState)
  React.useEffect(() => subscribeAuth(setAuth), [])
  return <>{auth.exitFailed && <p role="alert">Local session closed. Provider sign-out failed. <button onClick={() => void signOut()}>Retry sign out</button></p>}
    {import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()
    ? <ClerkAuthScreen />
    : <PasswordAuthScreen />}</>
}

function PasswordAuthScreen(): React.ReactElement {
  useReturnAfterAuth()
  const [mode, setMode] = React.useState<'sign-in' | 'sign-up'>('sign-in')
  const [email, setEmail] = React.useState('')
  const [password, setPassword] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)

  const submit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const result = mode === 'sign-in' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (!result.ok) {
      setError(describeAuthError(result.error.code))
    }
    // On success the subscribeAuth effect navigates.
  }

  const switchMode = (): void => {
    setMode((m) => (m === 'sign-in' ? 'sign-up' : 'sign-in'))
    setError(null)
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
        lineHeight: 'var(--type-body-lh)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-6)',
      }}
    >
      <Card padded style={{ width: 380, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', margin: 0 }}>
          {mode === 'sign-in' ? 'Sign in to Quil' : 'Create your Quil account'}
        </h1>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          Projects save in this browser. Only a confirmed cloud sync makes a copy available on other devices.
          AI features require your own Anthropic or OpenAI-compatible API key for each session.
        </p>

        <div aria-live="polite">
          {error && (
            <p role="alert" style={{ margin: 0, color: 'var(--danger)', fontSize: 'var(--type-data)' }}>
              {error}
            </p>
          )}
        </div>

        <form onSubmit={(e) => void submit(e)} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <span>Email</span>
            <Input
              type="email"
              name="email"
              value={email}
              maxLength={MAX_EMAIL_LENGTH}
              autoComplete="email"
              required
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <span>Password</span>
            <Input
              type="password"
              name="password"
              value={password}
              maxLength={MAX_PASSWORD_LENGTH}
              autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
              minLength={6}
              required
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <Button type="submit" isLoading={busy} reason={busy ? 'Signing in…' : undefined}>
            {mode === 'sign-in' ? 'Sign in' : 'Create account'}
          </Button>
        </form>

        <button
          type="button"
          onClick={switchMode}
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            color: 'var(--accent)',
            cursor: 'pointer',
            font: 'inherit',
            textAlign: 'left',
          }}
        >
          {mode === 'sign-in' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
        </button>

        <Link to="/" style={{ color: 'var(--text-secondary)' }}>
          Back to home
        </Link>
      </Card>
    </div>
  )
}
