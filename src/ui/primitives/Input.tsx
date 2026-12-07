// src/ui/primitives/Input.tsx
// Text input (CMP-030 TextInput base): length-capped, renders untrusted text
// as text nodes only. States: default / error (danger border + role=alert
// remedy) / disabled-with-reason (DEC-019: dashed border + stated reason,
// never dimmed) / focus-visible ring (base.css).
import * as React from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  maxLength?: number
  error?: string
  /** stated reason for the disabled state (DEC-019) */
  reason?: string
  className?: string
}

export function Input({
  maxLength = 256,
  error,
  reason,
  disabled,
  className,
  ...props
}: InputProps): React.ReactElement {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-1)',
      }}
    >
      <input
        type="text"
        maxLength={maxLength}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoCapitalize="none"
        disabled={disabled}
        title={reason}
        style={{
          minHeight: 'var(--control-height-lg)',
          padding: `0 var(--space-3)`,
          borderRadius: 'var(--radius-control)',
          borderWidth: 'var(--border-width)',
          borderStyle: disabled ? 'dashed' : 'solid',
          borderColor: error ? 'var(--danger)' : 'var(--border)',
          background: 'var(--input-bg, var(--panel))',
          color: disabled ? 'var(--text-secondary)' : 'var(--text)',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-control)',
          cursor: disabled ? 'not-allowed' : undefined,
        }}
        {...props}
      />
      {error && (
        <span role="alert" style={{ fontSize: 'var(--type-data)', color: 'var(--danger)' }}>
          {error}
        </span>
      )}
      {disabled && reason && (
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          {reason}
        </span>
      )}
    </div>
  )
}
