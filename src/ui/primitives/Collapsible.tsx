// src/ui/primitives/Collapsible.tsx
// Collapsible section header + content. Used for design tree header.

import * as React from 'react'

interface CollapsibleProps extends React.HTMLAttributes<HTMLDivElement> {
  defaultOpen?: boolean
  children: React.ReactNode
}

export function Collapsible({
  defaultOpen = true,
  children,
  className,
  ...props
}: CollapsibleProps): React.ReactElement {
  const [open, setOpen] = React.useState(defaultOpen)

  return (
    <div className={className} style={{ ...props }}>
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
        {children}
        <span style={{ fontSize: 'var(--type-data)' }}>
          {open ? '▴' : '▾'}
        </span>
      </button>
      {open && (
        <div
          style={{
            marginTop: 'var(--space-2)',
            borderTop: 'var(--border-width) solid var(--border)',
            paddingTop: 'var(--space-2)',
          }}
        >
          {React.Children.toArray(children).slice(1)}
        </div>
      )}
    </div>
  )
}
