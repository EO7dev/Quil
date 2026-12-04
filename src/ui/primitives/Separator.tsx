// src/ui/primitives/Separator.tsx
// Divider line.

import * as React from 'react'

interface SeparatorProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical'
  className?: string
}

export function Separator({
  orientation = 'horizontal',
  className,
  ...props
}: SeparatorProps): React.ReactElement {
  return (
    <div
      className={className}
      style={{
        display: orientation === 'horizontal' ? 'block' : 'inline-block',
        width: orientation === 'horizontal' ? '100%' : 'var(--border-width)',
        height: orientation === 'horizontal' ? 'var(--border-width)' : '100%',
        background: 'var(--border)',
        ...props,
      }}
    />
  )
}
