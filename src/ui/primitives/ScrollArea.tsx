// src/ui/primitives/ScrollArea.tsx
// Simple scrollable region with custom scrollbar styling.

import * as React from 'react'

type ScrollAreaProps = React.HTMLAttributes<HTMLDivElement>

export function ScrollArea({ className, children, ...props }: ScrollAreaProps): React.ReactElement {
  return (
    <div
      className={className}
      style={{
        overflowY: 'auto',
        scrollbarWidth: 'thin',
        scrollbarColor: 'var(--line) var(--surface-1)',
        ...props,
      }}
    >
      {children}
    </div>
  )
}
