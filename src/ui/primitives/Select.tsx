// src/ui/primitives/Select.tsx
// Dropdown select for enum properties (CMP-031 SelectMenu base). Native select
// keeps keyboard/AT behaviour. States: default / disabled-with-reason (DEC-019
// dashed treatment) / focus ring (base.css).
import * as React from 'react'

interface SelectProps<T = string>
  extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'value' | 'onChange' | 'disabled' | 'className'> {
  value: T
  onChange: (value: T) => void
  options: Array<{ value: T; label: string }>
  isDisabled?: boolean
  /** stated reason for the disabled state (DEC-019) */
  reason?: string
  className?: string
}

export function Select<T = string>({
  value,
  onChange,
  options,
  isDisabled = false,
  reason,
  className,
  ...rest
}: SelectProps<T>): React.ReactElement {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-1)',
      }}
    >
      <select
        {...rest}
        value={value as unknown as string}
        onChange={(e) => onChange(e.target.value as T)}
        disabled={isDisabled}
        title={reason}
        style={{
          minHeight: 'var(--control-height-lg)',
          padding: `0 var(--space-3)`,
          borderRadius: 'var(--radius-control)',
          borderWidth: 'var(--border-width)',
          borderStyle: isDisabled ? 'dashed' : 'solid',
          borderColor: 'var(--border)',
          background: 'var(--input-bg, var(--panel))',
          color: isDisabled ? 'var(--text-secondary)' : 'var(--text)',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-control)',
          cursor: isDisabled ? 'not-allowed' : 'pointer',
        }}
      >
        {options.map((o) => (
          <option key={String(o.value)} value={String(o.value)}>
            {o.label}
          </option>
        ))}
      </select>
      {isDisabled && reason && (
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          {reason}
        </span>
      )}
    </div>
  )
}
