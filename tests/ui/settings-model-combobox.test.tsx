// Settings model combobox — verified-model dropdown search + custom entry.
//
// The combobox composes the in-house Popover primitive with a cmdk Command
// list. The visible field stays a plain editable input: custom model ids are
// ALWAYS accepted (X2 — no allowlist), the verified snapshot is a convenience.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent } from '@testing-library/react'
import SettingsPage from '../../src/pages/Settings'

vi.mock('../../src/app/llm-transport', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/app/llm-transport')>()
  return { ...actual, complete: async () => 'ok' }
})

import { setStoredProviderConfig } from '../../src/app/byok'
import { VERIFIED_MODELS } from '../../src/app/verified-models'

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
})

afterEach(() => {
  cleanup()
  setStoredProviderConfig(null)
})

describe('Settings — model combobox', () => {
  it('shows a browse button that opens a searchable list of verified models for the provider', () => {
    render(<SettingsPage />)
    // No list before it is opened.
    expect(screen.queryByTestId('settings-model-list')).toBeNull()

    fireEvent.click(screen.getByTestId('settings-model-browse'))

    const list = screen.getByTestId('settings-model-list')
    expect(list).not.toBeNull()
    const options = screen.getAllByTestId('settings-model-option')
    // The default provider is anthropic — the verified snapshot ids appear.
    const ids = options.map((o) => o.getAttribute('data-model-id'))
    for (const vm of VERIFIED_MODELS.anthropic) {
      expect(ids).toContain(vm.id)
    }
    expect(screen.getByTestId('settings-model-search')).not.toBeNull()
  })

  it('switching the provider kind switches the verified list', () => {
    render(<SettingsPage />)
    fireEvent.click(screen.getByTestId('settings-model-browse'))
    let ids = screen.getAllByTestId('settings-model-option').map((o) => o.getAttribute('data-model-id'))
    expect(ids).toContain('claude-sonnet-5-5')
    expect(ids).not.toContain('gpt-6.2-astra')

    fireEvent.change(screen.getByTestId('settings-provider'), { target: { value: 'openai' } })
    ids = screen.getAllByTestId('settings-model-option').map((o) => o.getAttribute('data-model-id'))
    expect(ids).toContain('gpt-6.2-astra')
    expect(ids).not.toContain('claude-sonnet-5-5')
  })

  it('picking a verified option fills the model input', () => {
    render(<SettingsPage />)
    fireEvent.click(screen.getByTestId('settings-model-browse'))
    const option = screen
      .getAllByTestId('settings-model-option')
      .find((o) => o.getAttribute('data-model-id') === 'claude-opus-5-5')
    expect(option).toBeDefined()
    fireEvent.click(option!)
    const model = screen.getByTestId('settings-model') as HTMLInputElement
    expect(model.value).toBe('claude-opus-5-5')
    // Selecting closes the list.
    expect(screen.queryByTestId('settings-model-list')).toBeNull()
  })

  it('search filters the verified list and the empty state names the custom-entry escape hatch', () => {
    render(<SettingsPage />)
    fireEvent.click(screen.getByTestId('settings-model-browse'))
    fireEvent.change(screen.getByTestId('settings-model-search'), { target: { value: 'opus' } })
    const ids = screen.getAllByTestId('settings-model-option').map((o) => o.getAttribute('data-model-id'))
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) expect(id).toContain('opus')

    fireEvent.change(screen.getByTestId('settings-model-search'), { target: { value: 'zzz-no-such-model' } })
    expect(screen.getByTestId('settings-model-empty').textContent).toMatch(/type any model id/i)
  })

  it('custom model ids not in the snapshot are accepted and save like any other', () => {
    render(<SettingsPage />)
    fill({ key: 'sk-test-key-0123456789', model: 'my-gateway/custom-model-42', url: 'https://api.anthropic.com' })
    const model = screen.getByTestId('settings-model') as HTMLInputElement
    expect(model.value).toBe('my-gateway/custom-model-42')
    fireEvent.click(screen.getByTestId('settings-save'))
    expect(screen.getByTestId('settings-status').textContent).toMatch(/configured/i)
  })
})
