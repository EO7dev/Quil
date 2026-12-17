import { useState } from 'react'

export function Manage({ action }: { action: 'confirm' | 'unsubscribe' }) {
  const [token] = useState(() => window.location.hash.slice(1))
  const [status, setStatus] = useState<'ready' | 'pending' | 'done' | 'invalid' | 'failed'>(token ? 'ready' : 'invalid')
  const confirming = action === 'confirm'
  const title = confirming ? 'Confirm your email' : 'Unsubscribe from Quil'
  async function submit() {
    setStatus('pending')
    try {
      const res = await fetch('/api/waitlist/action', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        redirect: 'error', signal: AbortSignal.timeout(10000), body: JSON.stringify({ action, token }),
      })
      if (res.status === 400 || res.status === 410) setStatus('invalid')
      else if (res.status === 200 && (await res.json())?.status === 'done') {
        window.history.replaceState(null, '', window.location.pathname)
        setStatus('done')
      } else setStatus('failed')
    } catch { setStatus('failed') }
  }
  return <main className="launch-notice">
    <h1>{title}</h1>
    <p role="status">
      {status === 'invalid' ? 'This link is invalid, expired or already used.' :
        status === 'failed' ? 'Could not verify the change. Please try again.' :
        status === 'done' ? (confirming ? 'Your email is confirmed.' : 'You have been unsubscribed.') :
        confirming ? 'Join the waitlist for early-access invitations and launch updates.' :
          'Stop receiving early-access invitations and launch updates.'}
    </p>
    {status !== 'done' && status !== 'invalid' &&
      <button className="btn btn-primary" disabled={status === 'pending'} onClick={() => { void submit() }}>
        {status === 'pending' ? 'Working…' : title}
      </button>}
    <p><a href="/">Back to Quil</a> · <a href="/privacy">Privacy</a></p>
  </main>
}
