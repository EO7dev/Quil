// src/pages/Settings.tsx
// BYOK configuration: API key + provider endpoint.
//
// Both are required for the real adapters. A key alone is not enough — the
// endpoint must be an absolute http(s) origin serving Quil's provider
// contract. Nothing here is a secret in a screenshot: the key field is
// type="password" and is never logged, echoed, or sent anywhere but the
// configured endpoint.

import React from 'react'
import { getStoredProviderConfig, setStoredProviderConfig } from '../app/byok'

export default function Settings(): React.ReactElement {
  const stored = getStoredProviderConfig()
  const [apiKey, setApiKey] = React.useState(stored?.apiKey ?? '')
  const [baseUrl, setBaseUrl] = React.useState(stored?.baseUrl ?? '')
  const [saved, setSaved] = React.useState(stored !== null)

  const trimmedKey = apiKey.trim()
  const trimmedUrl = baseUrl.trim()
  const urlValid = /^https?:\/\/[^\s]+$/.test(trimmedUrl)
  const canSave = trimmedKey.length > 0 && urlValid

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

      <div style={{ padding: 'var(--space-7)', maxWidth: 640 }}>
        <h1 style={{ fontSize: 'var(--type-display)', fontFamily: 'var(--font-sans)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>
          Settings
        </h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-7)' }}>
          Bring your own provider. Quil stores the key in this browser only and sends it just to the endpoint below.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-key" style={{ fontSize: 'var(--type-label)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)' }}>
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
              style={{
                minHeight: 'var(--hit-area-standard)',
                background: 'var(--panel)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text)',
                padding: '0 var(--space-3)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--type-body)',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-url" style={{ fontSize: 'var(--type-label)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)' }}>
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
              style={{
                minHeight: 'var(--hit-area-standard)',
                background: 'var(--panel)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text)',
                padding: '0 var(--space-3)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--type-body)',
              }}
            />
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>
              {trimmedUrl.length > 0 && !urlValid ? 'Must be an absolute http(s) URL.' : 'A full URL, e.g. https://… — no path needed.'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
            <button
              data-testid="settings-save"
              onClick={handleSave}
              disabled={!canSave}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-4)',
                background: canSave ? 'var(--accent)' : 'var(--elevated)',
                color: canSave ? 'var(--accent-on-accent)' : 'var(--text-muted)',
                border: 'var(--border-width) solid var(--border)',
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
            <span aria-live="polite" data-testid="settings-status" style={{ fontSize: 'var(--type-data)', color: saved ? 'var(--success)' : 'var(--text-muted)' }}>
              {saved ? 'Provider configured' : 'Not configured — using the mock provider'}
            </span>
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginLeft: 'var(--space-3)' }}>
              Key is kept for this session only — memory, never written to disk (DEC-010).
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}