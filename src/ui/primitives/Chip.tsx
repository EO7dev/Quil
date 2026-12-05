// src/ui/primitives/Chip.tsx
// Small status/category pill (CMP-033 StatusBadge base). Status is ALWAYS
// icon + text + colour — never colour alone (WSL-05/07/09 class of violations).
// Filled status pairs are contrast-verified (scripts/contrast-check.mjs):
// accent-on-accent on success 10.71 · warning 11.55 · danger 9.92 · accent 7.91.
import * as React from 'react'
import { Icon, type IconName } from '../Icon'

interface ChipProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'accent' | 'ok' | 'warn' | 'danger'
  /** approved icon name marking the status (renders before the text) */
  icon?: IconName
  className?: string
  children?: React.ReactNode
}

export function Chip({
  variant = 'default',
  icon,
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
        gap: 'var(--space-1)',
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
      {icon && <Icon name={icon} dense={true} selected={true} aria-hidden="true" />}
      {children}
    </span>
  )
}
