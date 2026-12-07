// src/ui/primitives/Button.tsx
// Solid-fill button (DEC-016: pressed state is a fill change, never a transform
// or mechanical edge). Variants (Phase 2): 'primary' (accent fill, 36px),
// 'secondary' (elevated fill, 32px), 'tertiary' (text-only, 32px), 'danger'
// (danger wash fill, 32px), 'ghost-danger' (transparent fill, danger text —
// destructive actions that must not look filled, e.g. Settings Clear).
// 'accent'/'solid' remain as legacy aliases so the public API keeps working
// (accent→primary, solid→secondary).
//
// States: default / hover / active(pressed) / focus-visible (base.css 2px
// --focus ring) / disabled-with-reason (DEC-019 — never dimmed) / loading.
// Contrast-verified pairs (scripts/contrast-check.mjs): accent-on-accent on
// accent 7.91 · text on hover 14.14 · text on selected 12.91 · danger on
// danger-bg 7.72 · accent-on-accent on danger 9.92 · text-secondary on panel 9.80
// · danger on panel 7.94 (ghost-danger text on card surfaces).
import * as React from 'react'
import { Icon } from '../Icon'

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger' | 'ghost-danger'
  | 'accent' | 'solid' // legacy aliases (accent→primary, solid→secondary)

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  isDisabled?: boolean
  isPressed?: boolean
  /** shown as the disabled/loading reason (title + visually-hidden text) */
  reason?: string
  isLoading?: boolean
  className?: string
  children?: React.ReactNode
  style?: React.CSSProperties
}

export function Button({
  variant = 'primary',
  isDisabled = false,
  isPressed = false,
  reason,
  isLoading = false,
  className,
  children,
  style,
  ...props
}: ButtonProps): React.ReactElement {
  const [hovered, setHovered] = React.useState(false)
  const isAccent = variant === 'accent' || variant === 'primary'
  const isDanger = variant === 'danger'
  const isGhostDanger = variant === 'ghost-danger'
  const isTertiary = variant === 'tertiary'
  const inactive = isDisabled || isLoading

  // DEC-016: pressed = fill change, no transform. All pairs ≥ 7:1 (verified).
  const bg = inactive
    ? 'var(--panel)'
    : isAccent
      ? isPressed
        ? 'var(--hover)'      // pressed primary darkens; text goes bright
        : 'var(--accent)'
      : isDanger
        ? 'var(--danger-bg)'
        : isGhostDanger
          ? hovered ? 'var(--danger-bg)' : 'transparent'
          : isPressed
            ? 'var(--selected)'
            : isTertiary
              ? hovered ? 'var(--hover)' : 'transparent'
              : hovered ? 'var(--hover)' : 'var(--elevated)'
  const color = inactive
    ? 'var(--text-secondary)'
    : isAccent
      ? isPressed
        ? 'var(--text)'       // readable pressed pair (was accent-on-accent 1.18:1)
        : 'var(--accent-on-accent)'
      : isDanger || isGhostDanger
        ? 'var(--danger)'
        : isTertiary
          ? hovered ? 'var(--text)' : 'var(--text-secondary)'
          : 'var(--text)'
  // DEC-019 disabled: solid --text-secondary + 1px dashed --border, never dimmed
  // (bg/color handled by the inactive branch above).
  const disabledStyle = inactive
    ? { borderStyle: 'dashed' as const, borderColor: 'var(--border)' }
    : {}
  const reasonId = React.useId()
  const describedBy = reason ? `${reasonId}-reason` : props['aria-describedby']

  return (
    <button
      type="button"
      disabled={inactive}
      aria-disabled={inactive || undefined}
      aria-busy={isLoading || undefined}
      aria-pressed={isPressed || undefined}
      title={reason ?? (props as { title?: string }).title}
      className={className}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 'var(--space-2)',
        // Content pages (.quil-page) raise every button to the comfortable
        // height via --button-min-h; the workspace keeps the dense scale via
        // the per-variant fallback.
        minHeight: isAccent
          ? 'var(--button-min-h, var(--control-height-lg))'
          : 'var(--button-min-h, var(--control-height))',
        minWidth: 'var(--hit-area)',
        padding: '0 var(--space-3)',
        background: bg,
        color,
        borderWidth: 'var(--border-width)',
        borderStyle: 'solid',
        borderColor: 'var(--border)',
        ...disabledStyle,
        borderRadius: 'var(--radius-control)',
        fontFamily: 'var(--font-sans)',
        fontSize: 'var(--type-control)',
        lineHeight: 'var(--type-control-lh)',
        fontWeight: 'var(--weight-control)',
        cursor: inactive ? 'not-allowed' : 'pointer',
        ...style,
      }}
      {...props}
      aria-describedby={describedBy}
    >
      {isLoading && <Icon name="loading" data-testid="icon-loading" aria-hidden="true" />}
      {children}
      {reason && (
        <span
          id={`${reasonId}-reason`}
          style={{
            position: 'absolute',
            width: 1,
            height: 1,
            margin: -1,
            overflow: 'hidden',
            clip: 'rect(0 0 0 0)',
            whiteSpace: 'nowrap',
          }}
        >
          {reason}
        </span>
      )}
    </button>
  )
}
