// src/pages/Settings.tsx
// SCR-008 — Settings: provider configuration and honest capabilities.
//
// BYOK per DEC-010: the key lives in MEMORY for this session only (src/app/byok.ts).
// It is never written to localStorage, never shown as persistent or "secure",
// and must be re-entered in a new session. The non-secret parts (provider
// kind, endpoint, model) ARE persisted so they survive a reload.
//
// The Test-connection button is real: it sends a tiny request through the same
// transport (src/app/llm-transport.ts) the adapters use and reports the mapped
// error verbatim — nothing is faked (DEC-005: no fake controls).
//
// The key field is type="password" and is never logged or echoed anywhere
// else (grep-tested in tests/ui/phase11-rules.test.tsx).

import React from 'react'
import { useLocation, useNavigate, useInRouterContext } from 'react-router-dom'
import { destination } from './destination'
import {
  complete, signOut, getAuthState,
  DEFAULT_BASE_URLS,
  getPersistedProviderPrefs,
  getStoredProviderConfig,
  setStoredProviderConfig,
  validateProviderConfig,
  VERIFIED_MODELS,
  type ProviderKind,
} from '../engine'
import { ModelCombobox } from '../app/settings/ModelCombobox'
const PROVIDER_LABELS: Array<{ kind: ProviderKind; label: string }> = [
  { kind: 'anthropic', label: 'Anthropic' },
  { kind: 'openai', label: 'OpenAI-compatible' },
]

const MODEL_PLACEHOLDERS: Record<ProviderKind, string> = {
  anthropic: 'claude-sonnet-5-5',
  openai: 'model id from your provider dashboard',
}

/** The keyboard shortcuts that actually exist in the workspace (Shell.tsx).
 * Listed read-only: they are facts, not preferences with fake toggles. */
const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: 'V', action: 'Select tool (clears selection)' },
  { keys: 'H', action: 'Pan tool (clears selection)' },
  { keys: '/', action: 'Insert a text element' },
  { keys: 'Z', action: 'Undo' },
  { keys: 'Shift+Z', action: 'Redo' },
]

function Account({ saved }: { saved: boolean }): React.ReactElement {
  const location = useLocation()
  const navigate = useNavigate()
  const resume = destination(location.state?.from)
  const [busy, setBusy] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  const exit = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const result = await signOut()
      if (!result.ok) setFailed(true)
      else navigate('/auth', { replace: true })
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return <section aria-label="Account">
    <p>{getAuthState().user?.email}</p>
    {saved && (resume.startsWith('/p/') || resume.startsWith('/new')) &&
      <button onClick={() => { navigate(resume, { replace: true }) }}>Continue to {resume.startsWith('/p/') ? 'project' : 'intake'}</button>}
    <button disabled={busy} onClick={() => { void exit() }}>Sign out</button>
    {failed && <p role="alert">Could not sign out. Check your connection and retry.</p>}
  </section>
}

export default function Settings(): React.ReactElement {
  const routed = useInRouterContext()
  const stored = getStoredProviderConfig()
  const prefs = getPersistedProviderPrefs()

  const [provider, setProvider] = React.useState<ProviderKind>(stored?.provider ?? prefs?.provider ?? 'anthropic')
  const [apiKey, setApiKey] = React.useState(stored?.apiKey ?? '')
  const [model, setModel] = React.useState(stored?.model ?? prefs?.model ?? '')
  const [baseUrl, setBaseUrl] = React.useState(
    stored?.baseUrl ?? prefs?.baseUrl ?? DEFAULT_BASE_URLS[provider]
  )
  const [saved, setSaved] = React.useState(stored !== null)
  const [testState, setTestState] = React.useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const [testMessage, setTestMessage] = React.useState('')

  const trimmedKey = apiKey.trim()
  const trimmedUrl = baseUrl.trim()
  const trimmedModel = model.trim()
  const urlValid = /^https?:\/\/[^\s]+$/.test(trimmedUrl)
  const canSave = trimmedKey.length > 0 && trimmedModel.length > 0 && urlValid
  const disabledReason = trimmedKey.length === 0
    ? 'Enter an API key to enable saving.'
    : trimmedModel.length === 0
      ? 'Enter a model name to enable saving.'
      : 'Enter a valid http(s) endpoint to enable saving.'

  const handleProviderChange = (kind: ProviderKind): void => {
    setProvider(kind)
    setSaved(false)
    // Prefill the endpoint for the chosen provider — but never clobber an
    // endpoint the user typed themselves (OpenRouter, a local server…).
    setBaseUrl((current) =>
      current.trim() === '' || current.trim() === DEFAULT_BASE_URLS[provider]
        ? DEFAULT_BASE_URLS[kind]
        : current
    )
  }

  const handleSave = (): void => {
    if (!canSave) return
    const invalid = validateProviderConfig({ provider, baseUrl: trimmedUrl, model: trimmedModel, apiKey: trimmedKey })
    if (invalid) {
      setTestState('fail')
      setTestMessage(invalid)
      return
    }
    setStoredProviderConfig({ provider, baseUrl: trimmedUrl, model: trimmedModel, apiKey: trimmedKey })
    setSaved(true)
    setTestState('idle')
    setTestMessage('')
  }

  const handleClear = (): void => {
    setStoredProviderConfig(null)
    setApiKey('')
    setModel('')
    setBaseUrl(DEFAULT_BASE_URLS[provider])
    setSaved(false)
    setTestState('idle')
    setTestMessage('')
  }

  const handleTest = async (): Promise<void> => {
    const invalid = validateProviderConfig({ provider, baseUrl: trimmedUrl, model: trimmedModel, apiKey: trimmedKey })
    if (invalid) {
      setTestState('fail')
      setTestMessage(invalid)
      return
    }
    setTestState('testing')
    setTestMessage('Sending a tiny request…')
    try {
      await complete(
        { provider, baseUrl: trimmedUrl, model: trimmedModel, apiKey: trimmedKey },
        {
          system: 'You are a connection test for Quil. Reply with the single word: ok',
          user: 'ping',
          // Generous enough for reasoning models to finish thinking and still
          // write the one-word answer; a tiny budget leaves `content` empty.
          maxTokens: 512,
          // The probe only checks reachability — skip Nemotron-style thinking
          // so it cannot eat the budget. Generation keeps normal reasoning.
          disableThinking: true,
        }
      )
      setTestState('ok')
      setTestMessage(`Connection OK — ${trimmedModel} replied.`)
    } catch (err) {
      setTestState('fail')
      setTestMessage(err instanceof Error ? err.message : 'Connection failed')
    }
  }

  const inputStyle: React.CSSProperties = {
    minHeight: 'var(--hit-area-standard)',
    background: 'var(--panel)',
    border: 'var(--border-width) solid var(--border)',
    borderRadius: 'var(--radius-control)',
    color: 'var(--text)',
    padding: '0 var(--space-3)',
    fontFamily: 'var(--font-mono)',
    fontSize: 'var(--type-body)',
  }
  const labelStyle: React.CSSProperties = {
    fontSize: 'var(--type-label)',
    color: 'var(--text-secondary)',
    textTransform: 'uppercase',
    letterSpacing: 'var(--tracking-label)',
  }
  const sectionStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: 'var(--space-2)',
    padding: 'var(--space-4)',
    background: 'var(--panel)',
    border: 'var(--border-width) solid var(--border)',
    borderRadius: 'var(--radius-dialog)',
  }
  const buttonStyle = (enabled: boolean): React.CSSProperties => ({
    minHeight: 'var(--hit-area-standard)',
    padding: '0 var(--space-4)',
    background: enabled ? 'var(--accent)' : 'var(--elevated)',
    color: enabled ? 'var(--accent-on-accent)' : 'var(--text-secondary)',
    border: enabled ? 'var(--border-width) solid var(--border)' : '1px dashed var(--border)',
    borderRadius: 'var(--radius-control)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--type-control)',
    fontWeight: 'var(--weight-control)',
    cursor: enabled ? 'pointer' : 'not-allowed',
  })
  const ghostButtonStyle: React.CSSProperties = {
    minHeight: 'var(--hit-area-standard)',
    padding: '0 var(--space-3)',
    background: 'transparent',
    border: 'var(--border-width) solid var(--border)',
    borderRadius: 'var(--radius-control)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--type-control)',
    color: 'var(--text-secondary)',
    cursor: 'pointer',
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <header
        style={{
          padding: 'var(--space-4) var(--space-7)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          borderBottom: 'var(--border-width) solid var(--border)',
        }}
      >
        <span style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)' }}>Quil</span>
        <span style={{ flex: 1 }} />
      </header>

      <div style={{ padding: 'var(--space-7)', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
        <h1 style={{ fontSize: 'var(--type-display)', fontFamily: 'var(--font-sans)', fontWeight: 'var(--weight-title)', margin: 0 }}>
          Settings
        </h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text)', margin: 0 }}>
          Bring your own provider. The key is held in memory for this session only and is sent only to the endpoint below.
        </p>

        {routed && <Account saved={saved} />}
        {/* Provider configuration */}
        <section style={sectionStyle}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Provider
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-provider" style={labelStyle}>
              Kind
            </label>
            <select
              id="byok-provider"
              data-testid="settings-provider"
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as ProviderKind)}
              style={{ ...inputStyle, fontFamily: 'var(--font-sans)' }}
            >
              {PROVIDER_LABELS.map((p) => (
                <option key={p.kind} value={p.kind}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-model" style={labelStyle}>
              Model
            </label>
            <ModelCombobox
              value={model}
              onChange={(next) => {
                setModel(next)
                setSaved(false)
              }}
              provider={provider}
              placeholder={MODEL_PLACEHOLDERS[provider]}
              inputId="byok-model"
              inputTestId="settings-model"
            />
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
              {provider === 'anthropic'
                ? `A Claude model id — pick from the verified list or type any model your provider serves (${VERIFIED_MODELS.anthropic.length} verified).`
                : `The model id exactly as your provider dashboard lists it — browse the verified OpenAI snapshot or type any id, e.g. an OpenRouter or local-server model (${VERIFIED_MODELS.openai.length} verified).`}
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-key" style={labelStyle}>
              API key
            </label>
            <input
              id="byok-key"
              data-testid="settings-key"
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => {
                setApiKey(e.target.value)
                setSaved(false)
              }}
              placeholder="sk-…"
              style={inputStyle}
            />
          </div>

          {/* Provider endpoint: a first-class field per PAG-03 / the Settings
              surface spec — prefilled per provider, editable so any
              OpenAI-compatible or Anthropic-compatible endpoint works
              (OpenRouter, local servers, gateways). X2. */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-url" style={labelStyle}>
              Provider endpoint
            </label>
            <input
              id="byok-url"
              data-testid="settings-endpoint"
              value={baseUrl}
              onChange={(e) => {
                setBaseUrl(e.target.value)
                setSaved(false)
              }}
              placeholder={DEFAULT_BASE_URLS[provider]}
              style={inputStyle}
            />
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
              {trimmedUrl.length > 0 && !urlValid
                ? 'Must be an absolute http(s) URL.'
                : provider === 'anthropic'
                  ? 'An Anthropic Messages-compatible origin. Any compatible gateway works by changing this.'
                  : 'A chat-completions base URL, e.g. https://api.openai.com/v1 or your OpenRouter / local-server URL.'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              data-testid="settings-save"
              onClick={handleSave}
              disabled={!canSave}
              title={canSave ? 'Store the key for this session' : disabledReason}
              style={buttonStyle(canSave)}
            >
              Save
            </button>
            <button
              data-testid="settings-test"
              onClick={() => void handleTest()}
              disabled={testState === 'testing'}
              title="Send a tiny request through the real transport"
              style={ghostButtonStyle}
            >
              {testState === 'testing' ? 'Testing…' : 'Test connection'}
            </button>
            <button data-testid="settings-clear" onClick={handleClear} style={{ ...ghostButtonStyle, color: 'var(--danger)' }}>
              Clear
            </button>
            <span aria-live="polite" data-testid="settings-status" style={{ fontSize: 'var(--type-data)', color: saved ? 'var(--text)' : 'var(--text-secondary)' }}>
              {saved ? 'Provider configured for this session' : 'Not configured — connect a model to enable generation'}
            </span>
          </div>
          <span aria-live="polite" data-testid="settings-test-result" style={{ fontSize: 'var(--type-data)', color: testState === 'ok' ? 'var(--text)' : testState === 'fail' ? 'var(--danger)' : 'var(--text-secondary)' }}>
            {testMessage}
          </span>
          {!canSave && trimmedKey.length + trimmedModel.length + trimmedUrl.length > 0 && (
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
              {disabledReason}
            </span>
          )}
        </section>

        {/* Storage — what is kept, and where (no "secure", no "persistent" key). */}
        <section style={sectionStyle}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Storage
          </span>
          <span data-testid="settings-storage" style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>
            API key: memory for this session only — never written to browser storage, cleared when the tab closes. Re-enter it next session.
          </span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Provider, endpoint and model name: saved in this browser (localStorage) so you do not retype them. They are not secret.
          </span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Projects save locally in this browser. Cloud sync requires a connected account and network. Wait for “Cloud synced” before switching devices.
          </span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Panel layout: saved in this browser (localStorage). The key never goes there.
          </span>
        </section>

        {/* Keyboard preferences — the shortcuts that actually exist. */}
        <section style={sectionStyle}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Keyboard
          </span>
          {SHORTCUTS.map((s) => (
            <span key={s.keys} style={{ display: 'flex', gap: 'var(--space-2)', fontSize: 'var(--type-data)' }}>
              <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text)', minWidth: 72 }}>{s.keys}</span>
              <span style={{ color: 'var(--text-secondary)' }}>{s.action}</span>
            </span>
          ))}
        </section>
      </div>
    </div>
  )
}
