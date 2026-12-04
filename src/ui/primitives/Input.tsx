// src/ui/primitives/Input.tsx
// Text input: length-capped, renders untrusted text as text nodes only.

import * as React from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  maxLength?: number
  error?: string
  className?: string
}

export function Input({
  maxLength = 256,
  error,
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
        style={{
          minHeight: 'var(--hit-area-standard)',
          padding: `0 var(--space-3)`,
          borderRadius: 'var(--radius-control)',
          border: `1px solid ${error ? 'var(--danger)' : 'var(--border)'}`,
          background: 'var(--panel)',
          color: 'var(--text)',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-control)',
          outline: 'none',
        }}
        {...props}
      />
      {error && (
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--danger)' }}>
          {error}
        </span>
      )}
    </div>
  )
}
