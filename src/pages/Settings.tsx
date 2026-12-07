// src/pages/Settings.tsx
// SCR-008 — Settings: provider configuration and honest capabilities.
//
// BYOK per DEC-010: the key lives in MEMORY for this session only (src/app/byok.ts).
// It is never written to localStorage, never shown as persistent or "safe",
// and must be re-entered in a new session. The non-secret parts (provider
// kind, endpoint, model) ARE persisted so they survive a reload.
//
// The Test-connection button is real: it sends a tiny request through the same
// transport (src/app/llm-transport.ts) the adapters use and reports the mapped
// error verbatim — nothing is faked (DEC-005: no fake controls).
//
// The key field is type="password" and is never logged or echoed anywhere
// else (grep-tested in tests/ui/phase11-rules.test.tsx).
//
// Layout (mobile-first redesign): the page runs in the .quil-page
// comfortable-density scope (src/ui/tokens.css) and is composed from the
// primitives in src/ui/primitives (Card, Input, Select, Button, Chip,
// Collapsible) — one left edge, 640px container, sections --space-6 apart,
// rows --space-4. Type roles: h1 = --type-page-title (NOT --type-display,
// which is landing-hero-only), section titles = --type-heading, field labels
// = --type-label at --text (sentence case, never uppercase), helpers =
// --type-secondary at --text-secondary.

import React from 'react'
import {
  DEFAULT_BASE_URLS,
  getPersistedProviderPrefs,
  getStoredProviderConfig,
  setStoredProviderConfig,
  validateProviderConfig,
} from '../app/byok'
import { complete, type ProviderKind } from '../app/llm-transport'
import { ModelCombobox } from '../app/settings/ModelCombobox'
import { VERIFIED_MODELS } from '../app/verified-models'
import { KEYMAP, type KeymapEntry } from '../app/keymap'
import { Button } from '../ui/primitives/Button'
import { Card } from '../ui/primitives/Card'
import { Chip } from '../ui/primitives/Chip'
import { Collapsible } from '../ui/primitives/Collapsible'
import { Input } from '../ui/primitives/Input'
import { Select } from '../ui/primitives/Select'
import { Icon } from '../ui/Icon'

const PROVIDER_LABELS: Array<{ kind: ProviderKind; label: string }> = [
  { kind: 'anthropic', label: 'Anthropic' },
  { kind: 'openai', label: 'OpenAI-compatible' },
]

const MODEL_PLACEHOLDERS: Record<ProviderKind, string> = {
  anthropic: 'claude-sonnet-5-5',
  openai: 'model id from your provider dashboard',
}

/** Shortcut rows come from the keymap source of truth (src/app/keymap.ts) —
 * the same table docs/KEYMAP.md is generated from. Display strings show the
 * modifier honestly: meta bindings read "Ctrl/Cmd+K" (the keymap itself is
 * platform-neutral Mac glyphs, matching is by e.key). */
function displayKeys(entry: KeymapEntry): string {
  if (entry.meta) {
    return entry.shift
      ? `Ctrl/Cmd+Shift+${entry.key.toUpperCase()}`
      : `Ctrl/Cmd+${entry.key.toUpperCase()}`
  }
  return entry.keys
}

/** Section title ABOVE its card (16px/600 in the .quil-page scope). */
function SectionTitle({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <h2
      style={{
        fontSize: 'var(--type-heading)',
        lineHeight: 'var(--type-heading-lh)',
        fontWeight: 'var(--weight-heading)',
        color: 'var(--text)',
        margin: 0,
      }}
    >
      {children}
    </h2>
  )
}

function FieldLabel({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }): React.ReactElement {
  return (
    <label
      htmlFor={htmlFor}
      style={{
        fontSize: 'var(--type-label)',
        lineHeight: 'var(--type-label-lh)',
        fontWeight: 'var(--weight-label)',
        color: 'var(--text)',
      }}
    >
      {children}
    </label>
  )
}

function FieldHelper({ children }: { children: React.ReactNode }): React.ReactElement {
  return (
    <span
      style={{
        fontSize: 'var(--type-secondary)',
        lineHeight: 'var(--type-secondary-lh)',
        color: 'var(--text-secondary)',
      }}
    >
      {children}
    </span>
  )
}

export default function Settings(): React.ReactElement {
  const stored = getStoredProviderConfig()
  const prefs = getPersistedProviderPrefs()

  const [provider, setProvider] = React.useState<ProviderKind>(stored?.provider ?? prefs?.provider ?? 'anthropic')
  const [apiKey, setApiKey] = React.useState(stored?.apiKey ?? '')
  const [model, setModel] = React.useState(stored?.model ?? prefs?.model ?? '')
  const [baseUrl, setBaseUrl] = React.useState(
    stored?.baseUrl ?? prefs?.baseUrl ?? DEFAULT_BASE_URLS[provider]
  )
  const [saved, setSaved] = React.useState(stored !== null)
  const [showKey, setShowKey] = React.useState(false)
  const [testState, setTestState] = React.useState<'idle' | 'testing' | 'ok' | 'fail'>('idle')
  const [testMessage, setTestMessage] = React.useState('')

  // The keyboard section is a desktop affordance: render only for precision
  // pointers. matchMedia is unavailable in some embeds/tests — default to
  // visible there (fail open on a capability probe, never on data).
  const [pointerFine] = React.useState(() =>
    typeof window.matchMedia === 'function' ? window.matchMedia('(pointer: fine)').matches : true
  )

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
    setShowKey(false)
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
          maxTokens: 16,
        }
      )
      setTestState('ok')
      setTestMessage(`Connection OK — ${trimmedModel} replied.`)
    } catch (err) {
      setTestState('fail')
      setTestMessage(err instanceof Error ? err.message : 'Connection failed')
    }
  }

  return (
    <div
      className="quil-page"
      style={{
        minHeight: '100vh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <header
        style={{
          padding: 'var(--space-3) var(--space-4)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        {/* Wordmark doubles as the back/home link (the workspace is the app's
            home surface). Anchor keeps the page router-independent. */}
        <a
          href="/"
          aria-label="Quil — back to start"
          style={{
            fontSize: 'var(--type-heading)',
            lineHeight: 'var(--type-heading-lh)',
            fontWeight: 'var(--weight-heading)',
            color: 'var(--text)',
            textDecoration: 'none',
            borderRadius: 'var(--radius-control)',
          }}
        >
          Quil
        </a>
      </header>

      <main className="quil-page-container">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <h1>Settings</h1>
          <p
            style={{
              fontSize: 'var(--type-secondary)',
              lineHeight: 'var(--type-secondary-lh)',
              color: 'var(--text-secondary)',
              margin: 0,
            }}
          >
            Connect a model to generate pages.
          </p>
        </div>

        {/* ---------- Model connection ---------- */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <SectionTitle>Model connection</SectionTitle>
          <Card padded style={{ gap: 'var(--space-4)' }}>
            {/* Status pill: the loudest status element — icon + text + colour
                (never colour alone). Replaces the loose status text that used
                to sit beside the action buttons. */}
            <Chip
              variant={saved ? 'ok' : 'warn'}
              icon={saved ? 'check' : 'warning'}
              data-testid="settings-status"
              aria-live="polite"
              style={{ alignSelf: 'flex-start' }}
            >
              {saved ? 'Provider configured for this session' : 'Not connected — connect a model to enable generation'}
            </Chip>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <FieldLabel htmlFor="byok-provider">Provider</FieldLabel>
              <Select<ProviderKind>
                id="byok-provider"
                data-testid="settings-provider"
                value={provider}
                onChange={handleProviderChange}
                options={PROVIDER_LABELS.map((p) => ({ value: p.kind, label: p.label }))}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <FieldLabel htmlFor="byok-model">Model</FieldLabel>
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
              <FieldHelper>
                {provider === 'anthropic'
                  ? `A Claude model id — pick from the verified list or type any model your provider serves (${VERIFIED_MODELS.anthropic.length} verified).`
                  : `The model id exactly as your provider dashboard lists it — browse the verified OpenAI snapshot or type any id, e.g. an OpenRouter or local-server model (${VERIFIED_MODELS.openai.length} verified).`}
              </FieldHelper>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              <FieldLabel htmlFor="byok-key">API key</FieldLabel>
              <div style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'stretch' }}>
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
                  <Input
                    id="byok-key"
                    data-testid="settings-key"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    value={apiKey}
                    maxLength={512}
                    onChange={(e) => {
                      setApiKey(e.target.value)
                      setSaved(false)
                    }}
                    placeholder="sk-…"
                  />
                </div>
                <Button
                  variant="secondary"
                  data-testid="settings-key-toggle"
                  aria-pressed={showKey}
                  aria-label={showKey ? 'Hide API key' : 'Show API key'}
                  title={showKey ? 'Hide API key' : 'Show API key'}
                  onClick={() => setShowKey((s) => !s)}
                >
                  <Icon name={showKey ? 'previewOff' : 'preview'} aria-hidden="true" />
                </Button>
              </div>
              {/* Field-level helper replaces the old blanket "Enter an API key
                  to enable saving." beside the buttons. */}
              {trimmedKey.length === 0 ? (
                <FieldHelper>Enter an API key to enable saving.</FieldHelper>
              ) : (
                <FieldHelper>Held in memory for this session only — re-enter it next session.</FieldHelper>
              )}
            </div>

            {/* Provider endpoint under Advanced: prefilled per provider,
                editable so any OpenAI-compatible or Anthropic-compatible
                endpoint works (OpenRouter, local servers, gateways). X2. */}
            <Collapsible label="Advanced: endpoint" defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                <FieldLabel htmlFor="byok-url">Provider endpoint</FieldLabel>
                <Input
                  id="byok-url"
                  data-testid="settings-endpoint"
                  type="text"
                  autoComplete="off"
                  value={baseUrl}
                  maxLength={256}
                  onChange={(e) => {
                    setBaseUrl(e.target.value)
                    setSaved(false)
                  }}
                  placeholder={DEFAULT_BASE_URLS[provider]}
                  error={trimmedUrl.length > 0 && !urlValid ? 'Must be an absolute http(s) URL.' : undefined}
                />
                <FieldHelper>
                  {provider === 'anthropic'
                    ? 'An Anthropic Messages-compatible origin. Any compatible gateway works by changing this.'
                    : 'A chat-completions base URL, e.g. https://api.openai.com/v1 or your OpenRouter / local-server URL.'}
                </FieldHelper>
              </div>
            </Collapsible>

            <div className="quil-page-actions">
              <Button
                variant="primary"
                data-testid="settings-save"
                isDisabled={!canSave}
                reason={canSave ? 'Store the key for this session' : disabledReason}
                onClick={handleSave}
              >
                Save
              </Button>
              <Button
                variant="secondary"
                data-testid="settings-test"
                isDisabled={testState === 'testing'}
                reason="Send a tiny request through the real transport"
                onClick={() => void handleTest()}
              >
                {testState === 'testing' ? 'Testing…' : 'Test connection'}
              </Button>
              <Button variant="ghost-danger" data-testid="settings-clear" onClick={handleClear}>
                Clear
              </Button>
            </div>

            <span
              aria-live="polite"
              data-testid="settings-test-result"
              style={{
                fontSize: 'var(--type-secondary)',
                lineHeight: 'var(--type-secondary-lh)',
                color:
                  testState === 'ok'
                    ? 'var(--text)'
                    : testState === 'fail'
                      ? 'var(--danger)'
                      : 'var(--text-secondary)',
              }}
            >
              {testMessage}
            </span>
          </Card>
        </section>

        {/* ---------- Privacy: one short note, details disclosed ---------- */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <SectionTitle>Privacy</SectionTitle>
          <Card padded style={{ gap: 'var(--space-3)' }}>
            <span
              data-testid="settings-storage"
              style={{
                fontSize: 'var(--type-body)',
                lineHeight: 'var(--type-body-lh)',
                color: 'var(--text)',
              }}
            >
              Your API key stays in this tab's memory and is sent only to the endpoint above. Projects are saved in this browser.
            </span>
            <Collapsible label="Details" defaultOpen={false}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <FieldHelper>
                  API key: memory for this session only — never written to browser storage, cleared when the tab closes. Re-enter it next session.
                </FieldHelper>
                <FieldHelper>
                  Provider, endpoint and model name: saved in this browser (localStorage) so you do not retype them. They are not secret.
                </FieldHelper>
                <FieldHelper>
                  Projects: saved in this browser (IndexedDB) so they reopen here. They are not synced anywhere.
                </FieldHelper>
                <FieldHelper>
                  Panel layout: saved in this browser (localStorage). The key never goes there.
                </FieldHelper>
              </div>
            </Collapsible>
          </Card>
        </section>

        {/* ---------- Keyboard shortcuts: a precision-pointer affordance —
            on touch devices there is no hardware keyboard to list. ---------- */}
        {pointerFine && (
          <section style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <SectionTitle>Keyboard shortcuts</SectionTitle>
            <Card padded style={{ gap: 'var(--space-3)' }}>
              <Collapsible label="All shortcuts" defaultOpen={false}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  {KEYMAP.map((entry) => (
                    <span
                      key={entry.id}
                      style={{
                        display: 'flex',
                        gap: 'var(--space-3)',
                        fontSize: 'var(--type-secondary)',
                        lineHeight: 'var(--type-secondary-lh)',
                      }}
                    >
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--text)',
                          minWidth: 88,
                        }}
                      >
                        {displayKeys(entry)}
                      </span>
                      <span style={{ color: 'var(--text-secondary)' }}>{entry.runs}</span>
                    </span>
                  ))}
                </div>
              </Collapsible>
            </Card>
          </section>
        )}
      </main>
    </div>
  )
}
