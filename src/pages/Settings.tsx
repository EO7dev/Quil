// src/pages/Settings.tsx
// SCR-008 — Settings: provider configuration and honest capabilities.
//
// BYOK per DEC-010: the key lives in MEMORY for this session only (src/app/byok.ts).
// It is never written to localStorage, never shown as persistent or "secure",
// and must be re-entered in a new session. No connection test exists, so none
// is offered (DEC-005: unavailable controls are hidden, not faked). No theme
// switcher — dark-only launch (DEC-018). The model is whatever the configured
// endpoint serves (the adapters send no model parameter), stated as such.
//
// The key field is type="password" and is never logged or echoed anywhere
// else (grep-tested in tests/ui/phase11-rules.test.tsx).

import React from 'react'
import { getStoredProviderConfig, setStoredProviderConfig } from '../app/byok'

/** The keyboard shortcuts that actually exist in the workspace (Shell.tsx).
 * Listed read-only: they are facts, not preferences with fake toggles. */
const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: 'V', action: 'Select tool (clears selection)' },
  { keys: 'H', action: 'Pan tool (clears selection)' },
  { keys: '/', action: 'Insert a text element' },
  { keys: 'Z', action: 'Undo' },
  { keys: 'Shift+Z', action: 'Redo' },
]

export default function Settings(): React.ReactElement {
  const stored = getStoredProviderConfig()
  const [apiKey, setApiKey] = React.useState(stored?.apiKey ?? '')
  const [baseUrl, setBaseUrl] = React.useState(stored?.baseUrl ?? '')
  const [saved, setSaved] = React.useState(stored !== null)

  const trimmedKey = apiKey.trim()
  const trimmedUrl = baseUrl.trim()
  const urlValid = /^https?:\/\/[^\s]+$/.test(trimmedUrl)
  const canSave = trimmedKey.length > 0 && urlValid
  const disabledReason = trimmedKey.length === 0
    ? 'Enter an API key to enable saving.'
    : 'Enter a valid http(s) endpoint to enable saving.'

  const handleSave = (): void => {
    if (!canSave) return
    setStoredProviderConfig({ apiKey: trimmedKey, baseUrl: trimmedUrl })
    setSaved(true)
  }

  const handleClear = (): void => {
    setStoredProviderConfig(null)
    setApiKey('')
    setBaseUrl('')
    setSaved(false)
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

        {/* Provider configuration */}
        <section style={sectionStyle}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Provider
          </span>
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
              placeholder="https://your-provider.example.com"
              style={inputStyle}
            />
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
              {trimmedUrl.length > 0 && !urlValid ? 'Must be an absolute http(s) URL.' : 'A full URL, e.g. https://… — no path needed.'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              data-testid="settings-save"
              onClick={handleSave}
              disabled={!canSave}
              title={canSave ? 'Store the key for this session' : disabledReason}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-4)',
                background: canSave ? 'var(--accent)' : 'var(--elevated)',
                color: canSave ? 'var(--accent-on-accent)' : 'var(--text-secondary)',
                border: canSave ? 'var(--border-width) solid var(--border)' : '1px dashed var(--border)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--type-control)',
                fontWeight: 'var(--weight-control)',
                cursor: canSave ? 'pointer' : 'not-allowed',
              }}
            >
              Save
            </button>
            <button
              data-testid="settings-clear"
              onClick={handleClear}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-3)',
                background: 'transparent',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--type-control)',
                color: 'var(--danger)',
                cursor: 'pointer',
              }}
            >
              Clear
            </button>
            <span aria-live="polite" data-testid="settings-status" style={{ fontSize: 'var(--type-data)', color: saved ? 'var(--text)' : 'var(--text-secondary)' }}>
              {saved ? 'Provider configured for this session' : 'Not configured — using the mock provider'}
            </span>
          </div>
          {!canSave && trimmedKey.length + trimmedUrl.length > 0 && (
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
              {disabledReason}
            </span>
          )}
        </section>

        {/* Model — the honest situation: the adapters send no model parameter. */}
        <section style={sectionStyle}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Model
          </span>
          <span data-testid="settings-model" style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>
            provider default
          </span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Quil sends no model parameter — the endpoint's default model answers. Configure the model on the provider side.
          </span>
        </section>

        {/* Storage — what is kept, and where (no "secure", no "persistent"). */}
        <section style={sectionStyle}>
          <span style={{ fontSize: 'var(--type-label)', color: 'var(--text)', fontWeight: 'var(--weight-label)' }}>
            Storage
          </span>
          <span data-testid="settings-storage" style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>
            API key: memory for this session only — never written to browser storage, cleared when the tab closes. Re-enter it next session.
          </span>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
            Projects: saved in this browser (IndexedDB) so they reopen here. They are not synced anywhere.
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
