// src/ui/primitives/Chip.tsx
// Small status/category pill. Text + optional dot, never colour alone.

import * as React from 'react'

interface ChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'accent' | 'ok' | 'warn' | 'danger'
  className?: string
  children?: React.ReactNode
}

export function Chip({
  variant = 'default',
  className,
  children,
  style,
  ...props
}: ChipProps): React.ReactElement {
  let bg: string
  let color: string

  if (variant === 'accent') {
    bg = 'var(--accent)'
    color = 'var(--accent-on-accent)'
  } else if (variant === 'ok') {
    bg = 'var(--success)'
    color = 'var(--accent-on-accent)'
  } else if (variant === 'warn') {
    bg = 'var(--warning)'
    color = 'var(--accent-on-accent)'
  } else if (variant === 'danger') {
    bg = 'var(--danger)'
    color = 'var(--accent-on-accent)'
  } else {
    bg = 'var(--elevated)'
    color = 'var(--text-secondary)'
  }

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: `0 var(--space-2)`,
        minHeight: 'var(--hit-area-standard)',
        borderRadius: 'var(--radius-control)',
        background: bg,
        color,
        fontSize: 'var(--type-label)',
        fontFamily: 'var(--font-sans)',
        fontWeight: 'var(--weight-label)',
        letterSpacing: 'var(--tracking-label)',
        textTransform: 'uppercase',
        ...style,
      }}
      {...props}
    >
      {children}
    </span>
  )
}
