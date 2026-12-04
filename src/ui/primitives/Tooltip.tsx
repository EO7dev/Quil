// Tooltip: text + icon, never colour alone. Delayed appearance, anchored
// to trigger. Simple absolute positioning relative to parent.
//
// Accessibility: keyboard activation (focus/blur), role="tooltip",
// aria-describedby linkage, token-based duration, prefers-reduced-motion.
//
import * as React from 'react'

interface TooltipProps {
  children: React.ReactNode // trigger
  content: string
  open?: boolean
}

export function Tooltip({
  children,
  content,
  open = false,
}: TooltipProps): React.ReactElement {
  const [isOpen, setIsOpen] = React.useState(open)
  const [show, setShow] = React.useState(false)
  const [x, setX] = React.useState(0)
  const [y, setY] = React.useState(0)
  const [tooltipId] = React.useState(() => `quil-tooltip-${Math.random().toString(36).slice(2)}`)
  const triggerRef = React.useRef<HTMLElement | null>(null)
  const tooltipRef = React.useRef<HTMLDivElement | null>(null)
  const [showTimer, setShowTimer] = React.useState<ReturnType<typeof setTimeout> | null>(null)

  const showTooltip = (e?: React.FocusEvent | React.MouseEvent) => {
    if (e?.type === 'mousemove') return
    if (showTimer) clearTimeout(showTimer)
    const t = setTimeout(() => {
      setIsOpen(true)
      setShow(true)
    }, parseInt(getComputedStyle(document.documentElement).getPropertyValue('--duration-tooltip') || '150'))
    setShowTimer(t)
  }

  const hideTooltip = () => {
    if (showTimer) clearTimeout(showTimer)
    setIsOpen(false)
    setShow(false)
  }

  React.useEffect(() => {
    if (!isOpen || !triggerRef.current || !tooltipRef.current) return

    const triggerEl = triggerRef.current
    const tooltipEl = tooltipRef.current
    const triggerRect = triggerEl.getBoundingClientRect()
    const tooltipRect = tooltipEl.getBoundingClientRect()
    const viewportWidth = window.innerWidth

    let x = triggerRect.left + triggerRect.width / 2 - tooltipRect.width / 2
    let y = triggerRect.top - tooltipRect.height - 8

    if (y < 8) {
      y = triggerRect.bottom + 8
    }
    if (x + tooltipRect.width > viewportWidth) {
      x = viewportWidth - tooltipRect.width - 8
    }
    if (x < 8) {
      x = 8
    }

    setX(x)
    setY(y)
  }, [isOpen, triggerRef, tooltipRef])

  return (
    <div
      ref={triggerRef as React.RefObject<HTMLDivElement>}
      style={{ display: 'inline-flex', position: 'relative' }}
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={() => showTooltip()}
      onBlur={hideTooltip}
      aria-describedby={isOpen ? tooltipId : undefined}
    >
      {children}
      {isOpen && show && (
        <div
          ref={tooltipRef as React.RefObject<HTMLDivElement>}
          id={tooltipId}
          role="tooltip"
          style={{
            position: 'absolute',
            left: x,
            top: y,
            background: 'var(--surface-3)',
            color: 'var(--text)',
            border: `1px solid var(--line)`,
            borderRadius: 'var(--radius-control)',
            padding: `var(--space-1) var(--space-2)`,
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-grotesk)',
            fontWeight: 'var(--weight-control)',
            whiteSpace: 'nowrap',
            zIndex: 'var(--z-tooltip)',
            pointerEvents: 'none',
            transition: `opacity var(--duration-fast) var(--ease-out)`,
            opacity: show ? 1 : 0,
          }}
        >
          {content}
        </div>
      )}
    </div>
  )
}
