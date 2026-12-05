// src/ui/primitives/ToggleGroup.tsx
// Segmented control (CMP-003 ModeSwitch engine; scope picker today). RadioGroup
// semantics with full keyboard support: ArrowLeft/Right (and Up/Down) move
// selection, Home/End jump to the ends (roving tabindex).
// Selection indicator (HIERARCHY rule): --selected fill + --text + 2px --accent
// left edge — never colour alone, never accent-dimming.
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
  /** stated reason for the disabled state (DEC-019) */
  reason?: string
  className?: string
}

export function ToggleGroup({
  items,
  value,
  onChange,
  isDisabled = false,
  reason,
  className,
}: ToggleGroupProps): React.ReactElement {
  const refs = React.useRef<Array<HTMLButtonElement | null>>([])
  const currentIndex = Math.max(0, items.findIndex((i) => i.value === value))

  const move = (next: number) => {
    const wrapped = (next + items.length) % items.length
    const target = items[wrapped]
    if (!target) return
    onChange(target.value)
    refs.current[wrapped]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={reason ? `Scope — ${reason}` : 'Scope'}
      className={className}
      style={{
        display: 'inline-flex',
        border: `1px ${isDisabled ? 'dashed' : 'solid'} var(--border)`,
        borderRadius: 'var(--radius-control)',
        background: 'var(--panel)',
        padding: 'var(--space-1)',
      }}
    >
      {items.map((item, idx) => {
        const isActive = item.value === value
        return (
          <button
            key={item.value}
            ref={(el) => { refs.current[idx] = el }}
            role="radio"
            aria-checked={isActive}
            tabIndex={idx === currentIndex ? 0 : -1}
            type="button"
            onClick={() => onChange(item.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); move(currentIndex + 1) }
              else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); move(currentIndex - 1) }
              else if (e.key === 'Home') { e.preventDefault(); move(0) }
              else if (e.key === 'End') { e.preventDefault(); move(items.length - 1) }
            }}
            disabled={isDisabled}
            title={reason}
            style={{
              position: 'relative',
              flex: 1,
              padding: `var(--space-1) var(--space-3)`,
              paddingLeft: isActive ? 'calc(var(--space-3) + var(--focus-width))' : 'var(--space-3)',
              border: 'none',
              borderRadius: 'var(--radius-control)',
              background: isActive ? 'var(--selected)' : 'transparent',
              color: isActive ? 'var(--text)' : 'var(--text-secondary)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--type-control)',
              fontWeight: 'var(--weight-control)',
              cursor: isDisabled ? 'not-allowed' : 'pointer',
            }}
          >
            {isActive && (
              <span
                data-testid="selection-edge"
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  bottom: 0,
                  width: 'var(--focus-width)',
                  background: 'var(--accent)',
                  borderRadius: 'var(--radius-control) 0 0 var(--radius-control)',
                }}
              />
            )}
            {item.label}
          </button>
        )
      })}
      {isDisabled && reason && (
        <span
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
    </div>
  )
}
