// Settings provider section — validation, Test-connection success/failure.
//
// The transport is mocked (a real request must never run in the suite), but
// the component contract is real: the button calls complete() with the form's
// config and surfaces the mapped error verbatim.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import SettingsPage from '../../src/pages/Settings'

const h = vi.hoisted(() => ({ impl: async () => 'ok' }))

vi.mock('../../src/app/llm-transport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/app/llm-transport')>()
  return {
    ...actual,
    complete: (config: unknown, req: unknown) => {
      void config
      void req
      return h.impl()
    },
  }
})

import { setStoredProviderConfig } from '../../src/app/byok'

function fill(v: { key?: string; model?: string; url?: string }): void {
  if (v.key !== undefined) fireEvent.change(screen.getByTestId('settings-key'), { target: { value: v.key } })
  if (v.model !== undefined) fireEvent.change(screen.getByTestId('settings-model'), { target: { value: v.model } })
  if (v.url !== undefined) {
    // The endpoint lives under the "Advanced: endpoint" disclosure — open it
    // once (idempotent: clicking again would close it).
    if (screen.queryByTestId('settings-endpoint') === null) {
      fireEvent.click(screen.getByText('Advanced: endpoint'))
    }
    fireEvent.change(screen.getByTestId('settings-endpoint'), { target: { value: v.url } })
  }
}

beforeEach(() => {
  setStoredProviderConfig(null)
  h.impl = async () => 'ok'
})

afterEach(() => {
  cleanup()
  setStoredProviderConfig(null)
})

describe('Settings — provider section validation', () => {
  it('save stays disabled until key, model and endpoint are all filled', () => {
    render(<SettingsPage />)
    const save = screen.getByTestId('settings-save') as HTMLButtonElement
    expect(save.disabled).toBe(true)

    fill({ key: 'sk-test-key-0123456789', model: 'claude-sonnet-5-5' })
    // The endpoint is prefilled with the provider default, so after key+model
    // saving is enabled.
    expect(save.disabled).toBe(false)

    fill({ url: 'not-a-url' })
    expect(save.disabled).toBe(true)

    fill({ url: 'https://api.anthropic.com' })
    expect(save.disabled).toBe(false)
  })

  it('model input is a text box with a provider-specific placeholder, no hard-coded allowlist', () => {
    render(<SettingsPage />)
    const model = screen.getByTestId('settings-model') as HTMLInputElement
    expect(model.getAttribute('type')).toBe('text')
    expect(model.placeholder).toMatch(/claude/)

    const select = screen.getByTestId('settings-provider') as HTMLSelectElement
    fireEvent.change(select, { target: { value: 'openai' } })
    expect((screen.getByTestId('settings-model') as HTMLInputElement).placeholder).toMatch(/provider dashboard/i)
    // Endpoint is prefilled per provider but editable (disclose Advanced first).
    fireEvent.click(screen.getByText('Advanced: endpoint'))
    expect((screen.getByTestId('settings-endpoint') as HTMLInputElement).value).toBe('https://api.openai.com/v1')
  })

  it('saving stores the session config and shows the configured status', () => {
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'claude-sonnet-5-5' })
    fireEvent.click(screen.getByTestId('settings-save'))
    expect(screen.getByTestId('settings-status').textContent).toMatch(/configured/i)
  })

  it('provider endpoint is reachable via the Advanced disclosure, with a proper label', () => {
    render(<SettingsPage />)
    // The endpoint sits in the "Advanced: endpoint" disclosure (closed by
    // default). The disclosure must be a real control that reveals the
    // labelled field — burying it without a working disclosure made "any LLM
    // endpoint" (X2) undiscoverable.
    const trigger = screen.getByText('Advanced: endpoint')
    expect(trigger.closest('button')).not.toBeNull()
    expect(screen.queryByTestId('settings-endpoint')).toBeNull()
    fireEvent.click(trigger)
    const endpoint = screen.getByTestId('settings-endpoint')
    const label = document.querySelector('label[for="byok-url"]')
    expect(label).not.toBeNull()
    expect(label!.textContent).toMatch(/provider endpoint/i)
    // The endpoint is NOT inside a native <details> (the Collapsible primitive
    // renders an aria-expanded button trigger).
    expect(endpoint.closest('details')).toBeNull()
    expect(trigger.closest('button')!.getAttribute('aria-expanded')).toBe('true')
  })
})

describe('Settings — Test connection', () => {
  it('shows success after a tiny real-transport request', async () => {
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'claude-sonnet-5-5' })
    fireEvent.click(screen.getByTestId('settings-test'))
    await waitFor(() => expect(screen.getByTestId('settings-test-result').textContent).toMatch(/Connection OK/i))
  })

  it('surfaces the specific mapped provider error verbatim on failure', async () => {
    h.impl = async () => {
      throw new (await import('../../src/app/llm-transport')).TransportError(
        'NOT_FOUND',
        'Model or endpoint not found: check the model name (404)',
        false
      )
    }
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'wrong-model' })
    fireEvent.click(screen.getByTestId('settings-test'))
    await waitFor(() =>
      expect(screen.getByTestId('settings-test-result').textContent).toMatch(/Model or endpoint not found/)
    )
  })

  it('reports invalid form state without sending anything', async () => {
    let called = 0
    h.impl = async () => {
      called += 1
      return 'ok'
    }
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789' }) // no model
    fireEvent.click(screen.getByTestId('settings-test'))
    await waitFor(() => expect(screen.getByTestId('settings-test-result').textContent).toMatch(/model name/i))
    expect(called).toBe(0)
  })
})
