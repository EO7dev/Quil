// src/ui/primitives/Collapsible.tsx (CMP-018 ExpandCollapse base)
// Section disclosure. The chevron is a lucide Icon (expand/collapse semantic
// names) next to the label — the unicode ▴/▾ glyph pair is retired (S6:
// no mixed unicode glyphs; the icon marks state that the label also states).
import * as React from 'react'
import { Icon } from '../Icon'

interface CollapsibleProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultOpen?: boolean
  /** accessible section label (rendered in the trigger) */
  label: string
  children: React.ReactNode
}

export function Collapsible({
  defaultOpen = true,
  label,
  children,
  className,
  ...props
}: CollapsibleProps): React.ReactElement {
  const [open, setOpen] = React.useState(defaultOpen)

  return (
    <div className={className} {...props}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-1)',
          background: 'transparent',
          border: 'none',
          color: 'var(--text-secondary)',
          cursor: 'pointer',
          fontFamily: 'var(--font-sans)',
          fontSize: 'var(--type-control)',
          fontWeight: 'var(--weight-control)',
          textTransform: 'uppercase',
          letterSpacing: 'var(--tracking-label)',
          padding: `var(--space-1) var(--space-3)`,
          borderRadius: 'var(--radius-control)',
        }}
      >
        {label}
        <Icon name={open ? 'expand' : 'collapse'} dense={true} aria-hidden="true" />
      </button>
      {open && (
        <div
          style={{
            marginTop: 'var(--space-2)',
            borderTop: 'var(--border-width) solid var(--border)',
            paddingTop: 'var(--space-2)',
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}
