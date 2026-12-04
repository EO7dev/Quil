// src/ui/primitives/Textarea.tsx
// Multiline text input: length-capped, renders untrusted text as text nodes only.

import * as React from 'react'

interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  maxLength?: number
  error?: string
  rows?: number
  className?: string
}

export function Textarea({
  maxLength = 4096,
  error,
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
        style={{
          minHeight: 'var(--hit-area-standard)',
          padding: 'var(--space-3)',
          borderRadius: 'var(--radius-control)',
          border: `1px solid ${error ? 'var(--danger)' : 'var(--border)'}`,
          background: 'var(--panel)',
          color: 'var(--text)',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-body)',
          resize: 'vertical',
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
