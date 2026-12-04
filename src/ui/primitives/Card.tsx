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
  const bg = level === 1 ? 'var(--panel)' : level === 2 ? 'var(--elevated)' : 'var(--elevated)'
  return (
    <div
      className={className}
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 'var(--radius-dialog)',
        background: bg,
        border: 'var(--border-width) solid var(--border)',
        padding: padded ? 'var(--space-4)' : undefined,
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  )
}
