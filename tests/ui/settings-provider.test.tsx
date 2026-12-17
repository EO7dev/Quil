// Settings provider section — validation, Test-connection success/failure.
//
// The transport is mocked (a real request must never run in the suite), but
// the component contract is real: the button calls complete() with the form's
// config and surfaces the mapped error verbatim.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import SettingsPage from '../../src/pages/Settings'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import * as engine from '../../src/engine'

const h = vi.hoisted(() => ({ impl: async () => 'ok', lastReq: null as unknown }))

vi.mock('../../src/engine/ai/llm-transport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/engine/ai/llm-transport')>()
  return {
    ...actual,
    complete: (config: unknown, req: unknown) => {
      void config
      h.lastReq = req
      return h.impl()
    },
  }
})

import { setStoredProviderConfig } from '../../src/engine/ai/byok'

function fill(v: { key?: string; model?: string; url?: string }): void {
  if (v.key !== undefined) fireEvent.change(screen.getByTestId('settings-key'), { target: { value: v.key } })
  if (v.model !== undefined) fireEvent.change(screen.getByTestId('settings-model'), { target: { value: v.model } })
  if (v.url !== undefined) fireEvent.change(screen.getByTestId('settings-endpoint'), { target: { value: v.url } })
}

beforeEach(() => {
  setStoredProviderConfig(null)
  h.impl = async () => 'ok'
  h.lastReq = null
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
    // Endpoint is prefilled per provider but editable.
    expect((screen.getByTestId('settings-endpoint') as HTMLInputElement).value).toBe('https://api.openai.com/v1')
  })

  it('saving stores the session config and shows the configured status', () => {
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'claude-sonnet-5-5' })
    fireEvent.click(screen.getByTestId('settings-save'))
    expect(screen.getByTestId('settings-status').textContent).toMatch(/configured/i)
  })

  it('provider endpoint is a visible top-level field, not hidden inside a collapsed <details>', () => {
    render(<SettingsPage />)
    const endpoint = screen.getByTestId('settings-endpoint')
    // PAG-03 / the Settings surface spec pin the endpoint as a first-class
    // form field: burying it in a disclosure made "any LLM endpoint" (X2)
    // undiscoverable.
    expect(endpoint.closest('details')).toBeNull()
    const label = document.querySelector('label[for="byok-url"]')
    expect(label).not.toBeNull()
    expect(label!.textContent).toMatch(/provider endpoint/i)
  })
})

describe('Settings — Test connection', () => {
  it('shows success after a tiny real-transport request', async () => {
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'claude-sonnet-5-5' })
    fireEvent.click(screen.getByTestId('settings-test'))
    await waitFor(() => expect(screen.getByTestId('settings-test-result').textContent).toMatch(/Connection OK/i))
  })

  it('probes with a 512-token budget and thinking disabled so reasoning models can answer', async () => {
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'nvidia/nemotron-3.5-super-vl-120b-a12b' })
    fireEvent.click(screen.getByTestId('settings-test'))
    await waitFor(() => expect(screen.getByTestId('settings-test-result').textContent).toMatch(/Connection OK/i))
    const req = h.lastReq as { maxTokens: number; disableThinking?: boolean }
    expect(req.maxTokens).toBe(512)
    expect(req.disableThinking).toBe(true)
  })

  it('surfaces the specific mapped provider error verbatim on failure', async () => {
    h.impl = async () => {
      throw new (await import('../../src/engine/ai/llm-transport')).TransportError(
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

it('keeps sign-out available after a rejected request and navigates only after retry', async () => {
  const exit = vi.spyOn(engine, 'signOut')
    .mockRejectedValueOnce(new Error('private details'))
    .mockResolvedValueOnce({ ok: true, value: null })
  try {
    render(<MemoryRouter initialEntries={['/settings']}><Routes>
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/auth" element={<p>Signed out</p>} />
    </Routes></MemoryRouter>)
    fireEvent.click(screen.getByText('Sign out'))
    expect(await screen.findByText(/Could not sign out/)).toBeTruthy()
    expect(screen.queryByText('Signed out')).toBeNull()
    fireEvent.click(screen.getByText('Sign out'))
    expect(await screen.findByText('Signed out')).toBeTruthy()
    expect(exit).toHaveBeenCalledTimes(2)
  } finally {
    exit.mockRestore()
  }
})
