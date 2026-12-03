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
        background: 'var(--bg)',
        color: 'var(--text)',
        fontFamily: 'var(--font-grotesk)',
      }}
    >
      <header
        style={{
          padding: 'var(--space-4) var(--space-8)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          borderBottom: 'var(--border-1) solid var(--line)',
        }}
      >
        <span style={{ fontSize: 'var(--type-title)', fontWeight: 'var(--weight-title)' }}>Quil</span>
        <span style={{ flex: 1 }} />
      </header>

      <div style={{ padding: 'var(--space-8)', maxWidth: 640 }}>
        <h1 style={{ fontSize: 'var(--type-display)', fontFamily: 'var(--font-grotesk)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>
          Settings
        </h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-3)', margin: '0 0 var(--space-8)' }}>
          Bring your own provider. Quil stores the key in this browser only and sends it just to the endpoint below.
        </p>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-key" style={{ fontSize: 'var(--type-label)', color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)' }}>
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
                minHeight: 'var(--target-min)',
                background: 'var(--surface-1)',
                border: 'var(--border-1) solid var(--line)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text)',
                padding: '0 var(--space-3)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--type-body)',
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
            <label htmlFor="byok-url" style={{ fontSize: 'var(--type-label)', color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)' }}>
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
                minHeight: 'var(--target-min)',
                background: 'var(--surface-1)',
                border: 'var(--border-1) solid var(--line)',
                borderRadius: 'var(--radius-control)',
                color: 'var(--text)',
                padding: '0 var(--space-3)',
                fontFamily: 'var(--font-mono)',
                fontSize: 'var(--type-body)',
              }}
            />
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-3)' }}>
              {trimmedUrl.length > 0 && !urlValid ? 'Must be an absolute http(s) URL.' : 'A full URL, e.g. https://… — no path needed.'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
            <button
              data-testid="settings-save"
              onClick={handleSave}
              disabled={!canSave}
              style={{
                minHeight: 'var(--target-min)',
                padding: '0 var(--space-4)',
                background: canSave ? 'var(--accent)' : 'var(--surface-2)',
                color: canSave ? 'var(--accent-text)' : 'var(--text-3)',
                border: 'var(--border-1) solid var(--line)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-grotesk)',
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
                minHeight: 'var(--target-min)',
                padding: '0 var(--space-3)',
                background: 'transparent',
                border: 'var(--border-1) solid var(--line)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-grotesk)',
                fontSize: 'var(--type-control)',
                color: 'var(--danger)',
                cursor: 'pointer',
              }}
            >
              Clear
            </button>
            <span aria-live="polite" data-testid="settings-status" style={{ fontSize: 'var(--type-data)', color: saved ? 'var(--ok)' : 'var(--text-3)' }}>
              {saved ? 'Provider configured' : 'Not configured — using the mock provider'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}