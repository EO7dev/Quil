// src/pages/RequireAuth.tsx
// Route guard: authentication is mandatory before workspace functionality.
// Unauthenticated users cannot create a workspace or project, open or edit a
// project, generate pages or candidates, or persist anything — they are
// redirected to /auth. Public surfaces (Landing, Auth) are excluded.
// Reads auth state through the engine barrel only; restores the session
// once per mount while it is still loading.

import * as React from 'react'
import { consume, destination, remember } from './destination'
import { Navigate, useLocation } from 'react-router-dom'
import { getAuthState, initSession, subscribeAuth, type AuthState } from '../engine'

export function RequireAuth({ children }: { children: React.ReactElement }): React.ReactElement | null {
  const location = useLocation()
  const [auth, setAuth] = React.useState<AuthState>(getAuthState())

  React.useEffect(() => {
    void initSession()
    return subscribeAuth(setAuth)
  }, [])

  const from = destination(location.pathname + location.search + location.hash)
  React.useLayoutEffect(() => {
    if (auth.status === 'signed-out') remember(from)
    if (auth.status === 'signed-in') consume()
  }, [auth.status, from])

  if (auth.status === 'loading') {
    return (
      <div
        aria-busy="true"
        data-testid="auth-loading"
        style={{
          minHeight: '100vh',
          background: 'var(--shell)',
          color: 'var(--text-secondary)',
          fontFamily: 'var(--font-sans)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <span role="status">Loading your session…</span>
      </div>
    )
  }

  if (auth.status !== 'signed-in') {
    return <Navigate to="/auth" replace state={{ from }} />
  }

  return <React.Fragment key={auth.provider + auth.user?.id}>{children}</React.Fragment>
}
