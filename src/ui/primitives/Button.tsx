// src/ui/primitives/Button.tsx
// Solid-fill button per UI contract: primary uses accent fill with accent-ink
// label; secondary uses surface-2 with text-2 label. Mechanical press is a
// hard 3px edge that collapses on :active with translateY(3px) — handled in
// base.css — never an outline or ghost style.
//
import * as React from 'react'

export type ButtonVariant = 'accent' | 'solid'

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  isDisabled?: boolean
  isPressed?: boolean
  className?: string
  children?: React.ReactNode
  style?: React.CSSProperties
}

export function Button({
  variant = 'accent',
  isDisabled = false,
  isPressed = false,
  className,
  children,
  style,
  ...props
}: ButtonProps): React.ReactElement {
  const bg =
    variant === 'accent' ? 'var(--accent)' : 'var(--elevated)'
  const color =
    variant === 'accent' ? 'var(--accent-on-accent)' : 'var(--text)'

  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-disabled={isDisabled}
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        minHeight: 'var(--hit-area-standard)',
        minWidth: 'var(--hit-area-standard)',
        padding: `0 var(--space-3)`,
        background: bg,
        color,
        border: `var(--border-width) solid var(--border)`,
        borderRadius: 'var(--radius-control)',
        fontFamily: 'var(--font-sans)',
        fontSize: 'var(--type-control)',
        lineHeight: 'var(--type-control-lh)',
        fontWeight: 'var(--weight-control)',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        outline: 'none',
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  )
}
