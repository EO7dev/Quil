// src/ui/primitives/Switch.tsx
// Toggle switch for storage/session choices.

import * as React from 'react'

interface SwitchProps {
  checked?: boolean
  onChange?: (checked: boolean) => void
  isDisabled?: boolean
  className?: string
}

export function Switch({
  checked = false,
  onChange,
  isDisabled = false,
  className,
  ...props
}: SwitchProps): React.ReactElement {
  return (
    <label
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        ...props,
      }}
    >
      <input
        type="checkbox"
        role="switch"
        checked={checked}
        onChange={(e) => onChange?.(e.target.checked)}
        disabled={isDisabled}
        style={{
          width: 0,
          height: 0,
          appearance: 'none',
          position: 'absolute',
        }}
      />
      <span
        style={{
          display: 'inline-block',
          width: 36,
          height: 20,
          background: checked ? 'var(--accent)' : 'var(--border)',
          borderRadius: 20,
          transition:
            'background-color var(--duration-fast) var(--ease-out)',
          position: 'relative',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            left: checked ? 16 : 2,
            width: 16,
            height: 16,
            background: 'var(--text)',
            borderRadius: '50%',
            transition:
              'transform var(--duration-fast) var(--ease-out), left var(--duration-fast) var(--ease-out)',
          }}
        />
      </span>
    </label>
  )
}
