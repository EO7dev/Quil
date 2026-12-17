// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Privacy, Waitlist, WaitlistProvider } from '../src/Waitlist'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json' },
})
const config = () => json({ enabled: true, privacyUrl: '/privacy' })
const address = 'designer@example.test'
const mount = () => render(<WaitlistProvider><Waitlist /><Privacy /></WaitlistProvider>)
const email = () => screen.getByRole('textbox', { name: 'Email address' }) as HTMLInputElement
const consent = () => screen.getByRole('checkbox') as HTMLInputElement
const submit = () => screen.getByRole('button', { name: /Join the waitlist/i }) as HTMLButtonElement
const status = () => screen.getByRole('status')
const form = () => submit().closest('form')!
function install(post: () => Promise<Response>, getConfig: () => Promise<Response> = async () => config()) {
  const fetcher = vi.fn((path: RequestInfo | URL) => {
    if (path === '/api/waitlist/config') return getConfig()
    if (path === '/api/waitlist') return post()
    return Promise.reject(new Error('Unexpected request'))
  })
  vi.stubGlobal('fetch', fetcher)
  return fetcher
}
async function ready() { await waitFor(() => expect(submit().disabled).toBe(false)) }
function fill() { fireEvent.change(email(), { target: { value: address } }); fireEvent.click(consent()) }
afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('waitlist form states (synthetic DOM, no real signup)', () => {
  it('fails closed when offline and rechecks configuration on explicit retry', async () => {
    const post = vi.fn(async () => json({ status: 'accepted' }, 202))
    const getConfig = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(config())
    install(post, getConfig)
    mount()
    await screen.findByText(/Registration is not open yet/)
    expect(email().disabled).toBe(true)
    expect(consent().disabled).toBe(true)
    expect(submit().disabled).toBe(true)
    fireEvent.submit(form())
    expect(post).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Check availability again' }))
    await ready()
    expect(getConfig).toHaveBeenCalledTimes(2)
    expect(screen.getByRole('link', { name: /full privacy notice/i }).getAttribute('href')).toBe('/privacy')
  })
  it('does not send when consent is absent or email is invalid, even if native validation is bypassed', async () => {
    const post = vi.fn(async () => json({ status: 'accepted' }, 202))
    install(post); mount(); await ready()
    fireEvent.change(email(), { target: { value: address } })
    fireEvent.submit(form())
    expect(status().textContent).toContain('Enter a valid email')
    fireEvent.click(consent())
    fireEvent.change(email(), { target: { value: 'not-an-email' } })
    fireEvent.submit(form())
    expect(post).not.toHaveBeenCalled()
  })
  it('guards repeated submissions during a delayed acknowledgement and clears fields only on acceptance', async () => {
    let complete: ((response: Response) => void) | undefined
    const post = vi.fn(() => new Promise<Response>(resolve => { complete = resolve }))
    install(post); mount(); await ready(); fill()
    const currentForm = form()
    const button = submit()
    fireEvent.submit(currentForm)
    fireEvent.submit(currentForm)
    expect(post).toHaveBeenCalledTimes(1)
    expect(button.disabled).toBe(true)
    expect(currentForm.getAttribute('aria-busy')).toBe('true')
    expect(status().getAttribute('aria-live')).toBe('polite')
    expect(status().textContent).toContain('Submitting')
    expect(email().value).toBe(address)
    await act(async () => { complete?.(json({ status: 'accepted' }, 202)) })
    await waitFor(() => expect(status().textContent).toContain('If this address can join'))
    expect(email().value).toBe('')
    expect(consent().checked).toBe(false)
    expect(button.disabled).toBe(true)
    expect(post).toHaveBeenCalledTimes(1)
  })
  it('preserves input on offline failure and sends only after an explicit retry', async () => {
    const post = vi.fn().mockRejectedValueOnce(new TypeError('offline')).mockResolvedValueOnce(json({ status: 'accepted' }, 202))
    install(post); mount(); await ready(); fill()
    fireEvent.submit(form())
    await waitFor(() => expect(status().textContent).toContain('temporarily unavailable'))
    expect(post).toHaveBeenCalledTimes(1)
    expect(email().value).toBe(address)
    expect(consent().checked).toBe(true)
    expect(submit().disabled).toBe(false)
    fireEvent.submit(form())
    await waitFor(() => expect(status().textContent).toContain('If this address can join'))
    expect(post).toHaveBeenCalledTimes(2)
  })
  it('announces rate limiting without leaking server messages', async () => {
    const post = vi.fn(async () => json({ message: 'private-provider-message' }, 429))
    install(post); mount(); await ready(); fill()
    fireEvent.submit(form())
    await waitFor(() => expect(status().textContent).toContain('Too many requests'))
    expect(status().textContent).not.toContain('private-provider-message')
    expect(post).toHaveBeenCalledTimes(1)
    expect(submit().disabled).toBe(false)
  })
})
