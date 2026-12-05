// src/ui/primitives/Textarea.tsx
// Multiline text input: length-capped, renders untrusted text as text nodes
// only. States: default / error (danger border + role=alert remedy) /
// disabled-with-reason (DEC-019 dashed treatment) / focus ring (base.css).
import * as React from 'react'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  maxLength?: number
  error?: string
  /** stated reason for the disabled state (DEC-019) */
  reason?: string
  rows?: number
  className?: string
}

export function Textarea({
  maxLength = 4096,
  error,
  reason,
  disabled,
  rows = 4,
  className,
  ...props
}: TextareaProps): React.ReactElement {
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-1)',
      }}
    >
      <textarea
        maxLength={maxLength}
        rows={rows}
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        autoCapitalize="none"
        disabled={disabled}
        title={reason}
        style={{
          minHeight: 'var(--hit-area-standard)',
          padding: 'var(--space-3)',
          borderRadius: 'var(--radius-control)',
          borderWidth: 'var(--border-width)',
          borderStyle: disabled ? 'dashed' : 'solid',
          borderColor: error ? 'var(--danger)' : 'var(--border)',
          background: 'var(--panel)',
          color: disabled ? 'var(--text-secondary)' : 'var(--text)',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-body)',
          resize: 'vertical',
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
