// src/ui/primitives/Button.tsx
// Solid-fill button (DEC-016: pressed state is a fill change, never a transform
// or mechanical edge). Variants: 'accent' (primary — accent fill, 36px) and
// 'solid' (secondary — elevated fill, 32px). Hover is a fill change derived
// from approved tokens; focus-visible ring comes from base.css (2px --focus).
// Pressed accent state uses --hover per the approved states rule (no new colours).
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
  const [hovered, setHovered] = React.useState(false)
  const isAccent = variant === 'accent'
  // DEC-016: pressed = --hover fill, no transform. Hover = approved fill change
  // (no filters, no new colours — S2); solid variant hovers to --hover.
  const bg = isAccent
    ? isPressed
      ? 'var(--hover)'
      : 'var(--accent)'
    : isPressed
      ? 'var(--selected)'
      : hovered
        ? 'var(--hover)'
        : 'var(--elevated)'
  const color = isAccent ? 'var(--accent-on-accent)' : 'var(--text)'
  // DEC-019 disabled: solid --text-secondary + 1px dashed --border, never dimmed
  // (base.css opacity dimming was replaced in Phase 1). Style-only; no API change.
  const disabledStyle = isDisabled
    ? {
        background: 'var(--panel)',
        color: 'var(--text-secondary)',
        borderStyle: 'dashed' as const,
        borderColor: 'var(--border)',
      }
    : {}

  return (
    <button
      type="button"
      disabled={isDisabled}
      aria-disabled={isDisabled}
      aria-pressed={isPressed || undefined}
      className={className}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        minHeight: isAccent ? 'var(--control-height-lg)' : 'var(--control-height)',
        minWidth: 'var(--hit-area)',
        padding: '0 var(--space-3)',
        background: bg,
        color,
        border: 'var(--border-width) solid var(--border)',
        ...disabledStyle,
        borderRadius: 'var(--radius-control)',
        fontFamily: 'var(--font-sans)',
        fontSize: 'var(--type-control)',
        lineHeight: 'var(--type-control-lh)',
        fontWeight: 'var(--weight-control)',
        cursor: isDisabled ? 'not-allowed' : 'pointer',
        ...style,
      }}
      {...props}
    >
      {children}
    </button>
  )
}
