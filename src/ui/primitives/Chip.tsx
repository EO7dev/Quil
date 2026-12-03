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
    color = 'var(--accent-text)'
  } else if (variant === 'ok') {
    bg = 'var(--ok)'
    color = 'var(--accent-text)'
  } else if (variant === 'warn') {
    bg = 'var(--warn)'
    color = 'var(--accent-text)'
  } else if (variant === 'danger') {
    bg = 'var(--danger)'
    color = 'var(--accent-text)'
  } else {
    bg = 'var(--surface-2)'
    color = 'var(--text-2)'
  }

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        padding: `0 var(--space-2)`,
        minHeight: 'var(--target-min)',
        borderRadius: 'var(--radius-control)',
        background: bg,
        color,
        fontSize: 'var(--type-label)',
        fontFamily: 'var(--font-grotesk)',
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
