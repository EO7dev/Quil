import { describe, expect, it, beforeEach, afterEach } from 'vitest'
// The gate exercises the real session module with the deterministic fake
// gateway — no network, no Supabase credentials (SCR-003).
import { render, screen, cleanup, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { FakeAuthGateway } from '../../src/persistence/auth-gateway'
import { installAuthGateway, initSession, signIn, getAuthState } from '../../src/engine/session'
import { AppRoutes } from '../../src/router'

function renderAt(path: string): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>
  )
}

beforeEach(() => {
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {})
  installAuthGateway(new FakeAuthGateway())
})

afterEach(() => {
  cleanup()
})

describe('auth gate (mandatory authentication)', () => {
  it('an unauthenticated user is redirected from workspace surfaces to /auth', async () => {
    await initSession()
    expect(getAuthState().status).toBe('signed-out')
    renderAt('/projects')
    await waitFor(() => expect(screen.getByRole('heading', { name: /sign in to quil/i })).toBeTruthy())
    // The projects content itself is never rendered.
    expect(screen.queryByTestId('projects-loading')).toBeNull()
  })

  it('the landing page stays public', async () => {
    await initSession()
    renderAt('/')
    expect(await screen.findByText(/design a product that grows with you/i)).toBeTruthy()
  })

  it('a signed-in user reaches the projects list', async () => {
    await initSession()
    await signIn('user@quil.dev', 'hunter22')
    renderAt('/projects')
    // Signed in: the projects page loads (its empty/ready state, not the gate).
    await waitFor(() => expect(screen.queryByTestId('auth-loading')).toBeNull())
    expect(screen.queryByText(/sign in to quil/i)).toBeNull()
  })

  it('signing in through the form navigates to the projects list', async () => {
    await initSession()
    renderAt('/auth')
    await userEvent.type(screen.getByLabelText('Email'), 'user@quil.dev')
    await userEvent.type(screen.getByLabelText('Password'), 'hunter22')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(getAuthState().status).toBe('signed-in'))
    await waitFor(() => expect(screen.queryByText(/sign in to quil/i)).toBeNull())
  })

  it('wrong credentials surface bounded human copy, not raw provider text', async () => {
    const gateway = new FakeAuthGateway()
    gateway.signIn = async () => {
      // Pretend the provider rejected the password.
      const error = new (await import('../../src/persistence/auth-gateway')).AuthError('INVALID_CREDENTIALS', 'Invalid login credentials')
      throw error
    }
    installAuthGateway(gateway)
    await initSession()
    renderAt('/auth')
    await userEvent.type(screen.getByLabelText('Email'), 'user@quil.dev')
    await userEvent.type(screen.getByLabelText('Password'), 'hunter22')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    await waitFor(() => expect(screen.getByRole('alert')).toBeTruthy())
    expect(screen.getByRole('alert').textContent).toBe('Email or password is incorrect.')
    expect(getAuthState().status).toBe('signed-out')
  })
})
