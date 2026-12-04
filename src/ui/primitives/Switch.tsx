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
          width: 'var(--control-height-lg)',
          height: 'var(--space-5)',
          background: checked ? 'var(--accent)' : 'var(--border)',
          borderRadius: 'var(--space-5)',
          transition:
            'background-color var(--duration-fast) var(--ease-out)',
          position: 'relative',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: 2,
            // knob travel: track(--control-height-lg) - knob(--icon-size) - 2px inset
            left: checked ? 18 : 2,
            width: 'var(--icon-size)',
            height: 'var(--icon-size)',
            background: checked
              ? 'var(--accent-on-accent)'
              : 'var(--text-secondary)',
            borderRadius: '50%',
            transition:
              'left var(--duration-fast) var(--ease-out)',
          }}
        />
      </span>
    </label>
  )
}
