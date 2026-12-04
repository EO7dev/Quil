// src/ui/primitives/ToggleGroup.tsx
// Segmented control for scope picker: instance / page / global.
// Uses RadioGroup semantics for accessibility.

import * as React from 'react'

export interface SegmentItem {
  value: string
  label: string
}

interface ToggleGroupProps {
  items: SegmentItem[]
  value: string
  onChange: (value: string) => void
  isDisabled?: boolean
  className?: string
}

export function ToggleGroup({
  items,
  value,
  onChange,
  isDisabled = false,
  className,
}: ToggleGroupProps): React.ReactElement {
  return (
    <div
      role="radiogroup"
      aria-label="Scope"
      className={className}
      style={{
        display: 'inline-flex',
        border: `1px solid var(--border)`,
        borderRadius: 'var(--radius-control)',
        background: 'var(--panel)',
        padding: 'var(--space-1)',
      }}
    >
      {items.map((item) => {
        const isActive = item.value === value
        return (
          <button
            key={item.value}
            role="radio"
            aria-checked={isActive}
            type="button"
            onClick={() => onChange(item.value)}
            disabled={isDisabled}
            style={{
              flex: 1,
              padding: `var(--space-1) var(--space-3)`,
              border: 'none',
              borderRadius: 'var(--radius-control)',
              background: isActive ? 'var(--accent)' : 'transparent',
              color: isActive ? 'var(--accent-on-accent)' : 'var(--text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--type-control)',
              fontWeight: 'var(--weight-control)',
              cursor: isDisabled ? 'not-allowed' : 'pointer',
            }}
          >
            {item.label}
          </button>
        )
      })}
    </div>
  )
}
