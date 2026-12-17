import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { getWaitlistConfig, isValidEmail, joinWaitlist, type WaitlistConfig } from './api'

type Availability = { loading: boolean; config: WaitlistConfig | null; retry: () => void }
const ConfigContext = createContext<Availability>({ loading: true, config: null, retry: () => undefined })

export function WaitlistProvider({ children }: { children: ReactNode }) {
  const [revision, setRevision] = useState(0)
  const [config, setConfig] = useState<WaitlistConfig | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const controller = new AbortController()
    void getWaitlistConfig(controller.signal).then(value => {
      if (!controller.signal.aborted) { setConfig(value); setLoading(false) }
    })
    return () => { controller.abort() }
  }, [revision])
  function retry() { setLoading(true); setConfig(null); setRevision(n => n + 1) }
  return <ConfigContext.Provider value={{ config, loading, retry }}>{children}</ConfigContext.Provider>
}

export function Waitlist() {
  const { config, loading, retry } = useContext(ConfigContext)
  const [email, setEmail] = useState('')
  const [consent, setConsent] = useState(false)
  const [state, setState] = useState<'idle' | 'pending' | 'accepted' | 'invalid' | 'rate-limited' | 'unavailable'>('idle')
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => { pending.current?.abort() }, [])
  const enabled = config?.enabled === true && !loading
  const busy = state === 'pending'
  const done = state === 'accepted'
  const locked = !enabled || busy || done
  const messages = {
    idle: '',
    pending: 'Submitting…',
    accepted: 'If this address can join, look for a confirmation email. If you are already registered, no further action is needed.',
    invalid: 'Enter a valid email address and agree to receive updates.',
    'rate-limited': 'Too many requests. Please wait and try again.',
    unavailable: 'Registration is temporarily unavailable. Your email has not been confirmed. Please try again later.',
  }
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked || pending.current) return
    if (!isValidEmail(email) || !consent) { setState('invalid'); return }
    const controller = new AbortController()
    pending.current = controller
    setState('pending')
    const result = await joinWaitlist(email, consent, controller.signal)
    if (!controller.signal.aborted) {
      setState(result)
      if (result === 'accepted') { setEmail(''); setConsent(false) }
    }
    pending.current = null
  }
  return <div className="waitlist-card">
    <h3>Be among the first.</h3>
    <p>Join the waitlist for launch updates and early-access invitations. The full studio is still in development.</p>
    <form id="waitlist-form" onSubmit={event => { void onSubmit(event) }} aria-busy={busy} aria-describedby="waitlist-notice">
      <label htmlFor="waitlist-email">Email address</label>
      <div className="waitlist-fields">
        <input id="waitlist-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" maxLength={254} required disabled={locked} value={email} onChange={event => { setEmail(event.target.value) }} />
        <button id="waitlist-submit" type="submit" className="btn btn-primary" disabled={locked}>{busy ? 'Submitting…' : done ? 'Request received' : 'Join the waitlist'} <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"><use href="/assets/icons/quil.svg#arrow-up-right" /></svg></button>
      </div>
      <label className="waitlist-consent"><input type="checkbox" name="consent" required disabled={locked} checked={consent} onChange={event => { setConsent(event.target.checked) }} /><span>I agree to receive Quil early-access invitations and launch updates. I can unsubscribe at any time.</span></label>
      <p id="waitlist-notice" className="waitlist-note">{loading ? 'Checking registration availability.' : enabled ? 'Confirm your email to join.' : 'Registration is not open yet.'} <a href="#privacy">Privacy notice</a></p>
      {!enabled && !loading && <button type="button" className="btn btn-ghost" onClick={retry}>Check availability again</button>}
      <p id="waitlist-status" role="status" aria-live="polite" aria-atomic="true" data-kind={['invalid','rate-limited','unavailable'].includes(state) ? 'error' : undefined}>{messages[state]}</p>
    </form>
  </div>
}

export function Privacy() {
  const { config } = useContext(ConfigContext)
  return <section id="privacy" className="container waitlist-privacy" aria-labelledby="privacy-heading">
    <h2 id="privacy-heading">Waitlist privacy</h2>
    <p>Quil uses email addresses to confirm waitlist registration and communicate early-access invitations and launch updates. You can unsubscribe from those updates at any time.</p>
    {config?.privacyUrl ? <p><a href={config.privacyUrl}>Read Quil’s full privacy notice</a></p> : <p>The full privacy notice will be available before registration opens.</p>}
  </section>
}
