// src/ui/primitives/Switch.tsx
// Toggle switch (CMP-032 ToggleControl base). States: checked / unchecked /
// disabled-with-reason (DEC-019 dashed treatment on the track, never dimmed) /
// keyboard (space toggles via the native checkbox). Geometry is token-derived:
// track --control-height-lg x --space-5, knob --icon-size, inset --space-1/2,
// travel = track - knob - 2*inset (no raw px).
import * as React from 'react'

interface SwitchProps {
  checked?: boolean
  onChange?: (checked: boolean) => void
  isDisabled?: boolean
  /** stated reason for the disabled state (DEC-019) */
  reason?: string
  className?: string
}

export function Switch({
  checked = false,
  onChange,
  isDisabled = false,
  reason,
  className,
  ...props
}: SwitchProps): React.ReactElement {
  const knobSize = 'var(--icon-size)'
  const trackW = 'var(--control-height-lg)'
  const trackH = 'var(--space-5)'
  const inset = 'calc(var(--space-1) / 2)' // 2px from token space
  const travel = 'calc(var(--control-height-lg) - var(--icon-size) - var(--space-1))'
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
        aria-checked={checked}
        onChange={(e) => onChange?.(e.target.checked)}
        disabled={isDisabled}
        title={reason}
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
          width: trackW,
          height: trackH,
          background: checked ? 'var(--accent)' : 'var(--border)',
          border: `1px ${isDisabled ? 'dashed' : 'solid'} ${checked ? 'transparent' : 'var(--border)'}`,
          boxSizing: 'border-box',
          borderRadius: 'var(--space-5)',
          transition:
            'background-color var(--duration-fast) var(--ease-out)',
          position: 'relative',
        }}
      >
        <span
          style={{
            position: 'absolute',
            top: inset,
            left: checked ? travel : inset,
            width: knobSize,
            height: knobSize,
            background: checked
              ? 'var(--accent-on-accent)'
              : 'var(--text-secondary)',
            borderRadius: '50%',
            transition:
              'left var(--duration-fast) var(--ease-out)',
          }}
        />
      </span>
      {isDisabled && reason && (
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          {reason}
        </span>
      )}
    </label>
  )
}
