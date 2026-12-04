// src/ui/primitives/Select.tsx
// Dropdown select for target chip / kind picker.

import * as React from 'react'

interface SelectProps<T = string> {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: string }>
  isDisabled?: boolean
  className?: string
}

export function Select<T = string>({
  value,
  onChange,
  options,
  isDisabled = false,
  className,
}: SelectProps<T>): React.ReactElement {
  return (
    <select
      className={className}
      value={value as unknown as string}
      onChange={(e) => onChange(e.target.value as T)}
      disabled={isDisabled}
      style={{
        minHeight: 'var(--hit-area-standard)',
        padding: `0 var(--space-3)`,
        borderRadius: 'var(--radius-control)',
        border: `1px solid var(--border)`,
        background: 'var(--panel)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
        fontSize: 'var(--type-control)',
        outline: 'none',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  )
}
