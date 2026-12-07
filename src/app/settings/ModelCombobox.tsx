// src/app/settings/ModelCombobox.tsx
// Model picker for Settings: a searchable dropdown of verified provider model
// ids (src/app/verified-models.ts) composed as a shadcn-style combobox —
// Popover (trigger + portal overlay) wrapping a Command (cmdk search list).
//
// Custom entry is ALWAYS available: the visible field is a plain editable
// text input, so any model id the provider serves can be typed even when it
// is not in the verified snapshot (X2: no hard-coded allowlist; the snapshot
// is a convenience, not a gate). Picking a list item fills the input.
import * as React from 'react'
import { Popover } from '../../ui/primitives/Popover'
import { Command } from '../../ui/primitives/Command'
import { VERIFIED_MODELS } from '../verified-models'
import type { ProviderKind } from '../llm-transport'

interface ModelComboboxProps {
  value: string
  onChange: (model: string) => void
  provider: ProviderKind
  placeholder: string
  inputId: string
  inputTestId: string
}

export function ModelCombobox({
  value,
  onChange,
  provider,
  placeholder,
  inputId,
  inputTestId,
}: ModelComboboxProps): React.ReactElement {
  const [open, setOpen] = React.useState(false)
  const [search, setSearch] = React.useState('')

  const models = VERIFIED_MODELS[provider]

  const pick = (id: string): void => {
    onChange(id)
    setOpen(false)
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      content={
        <Command value={search} onValueChange={setSearch}>
          <Command.Input
            data-testid="settings-model-search"
            placeholder="Search verified models…"
          />
          <Command.List data-testid="settings-model-list">
            <Command.Empty data-testid="settings-model-empty">
              No verified model matches — type any model id your provider serves.
            </Command.Empty>
            <Command.Group>
              {models.map((m) => (
                <Command.Item
                  key={m.id}
                  value={m.id}
                  data-testid="settings-model-option"
                  data-model-id={m.id}
                  onSelect={() => pick(m.id)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'flex-start',
                    gap: 0,
                    background: m.id === value.trim() ? 'var(--elevated)' : 'transparent',
                  }}
                >
                  <span style={{ fontFamily: 'var(--font-mono)' }}>{m.id}</span>
                  <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                    {m.name}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      }
    >
      <div style={{ display: 'flex', gap: 'var(--space-1)', width: '100%' }}>
        <input
          id={inputId}
          data-testid={inputTestId}
          type="text"
          autoComplete="off"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          style={{
            minHeight: 'var(--control-height-lg)',
            padding: '0 var(--space-3)',
            borderRadius: 'var(--radius-control)',
            border: 'var(--border-width) solid var(--border)',
            background: 'var(--input-bg, var(--panel))',
            color: 'var(--text)',
            fontFamily: 'var(--font-mono)',
            fontSize: 'var(--type-control)',
            flex: 1,
            minWidth: 0,
            boxSizing: 'border-box',
          }}
        />
        <button
          type="button"
          data-testid="settings-model-browse"
          aria-label="Browse verified models"
          aria-expanded={open}
          onClick={() => {
            setSearch('')
            setOpen((current) => !current)
          }}
          style={{
            minHeight: 'var(--button-min-h, var(--control-height-lg))',
            padding: '0 var(--space-3)',
            borderRadius: 'var(--radius-control)',
            border: 'var(--border-width) solid var(--border)',
            background: 'var(--input-bg, var(--panel))',
            color: 'var(--text)',
            fontSize: 'var(--type-control)',
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          {open ? 'Close' : 'Browse'}
        </button>
      </div>
    </Popover>
  )
}
