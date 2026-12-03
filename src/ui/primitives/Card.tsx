// src/ui/primitives/Card.tsx
// Card: surface elevation, small radius. Depth comes from surface step,
// not shadow — shadows are reserved for the user's canvas design.

import * as React from 'react'

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padded?: boolean
  level?: 1 | 2 | 3
}

export function Card({
  padded = false,
  level = 1,
  className,
  children,
  style,
  ...props
}: CardProps): React.ReactElement {
  const bg = level === 1 ? 'var(--surface-1)' : level === 2 ? 'var(--surface-2)' : 'var(--surface-3)'
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 'var(--radius-panel)',
        background: bg,
        border: 'var(--border-1) solid var(--line)',
        padding: padded ? 'var(--space-4)' : undefined,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
}
