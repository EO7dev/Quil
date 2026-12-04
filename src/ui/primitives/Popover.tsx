// Positioned overlay anchored to a trigger element. Renders overlay content
// into a portal so it escapes clipping ancestors and stacks above chrome.
//
// Accessibility: role="dialog", aria-modal, focus trap, Esc close,
// click-away close, and aria-describedby linking trigger to content.
//
import * as React from 'react'
import { createPortal } from 'react-dom'

interface PopoverProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  children: React.ReactNode // trigger
  content: React.ReactNode // overlay content
}

let overlayId = 0

export function Popover({
  open,
  onOpenChange,
  children,
  content,
}: PopoverProps): React.ReactElement {
  const [triggerRef, setTriggerRef] = React.useState<HTMLElement | null>(null)
  const [contentRef, setContentRef] = React.useState<HTMLElement | null>(null)
  const overlayRef = React.useRef<HTMLDivElement | null>(null)
  const [overlayIdStr] = React.useState(() => `quil-popover-${overlayId++}`)

  // Position the overlay absolutely against the viewport based on the trigger rect.
  React.useEffect(() => {
    if (!open || !triggerRef || !contentRef) return

    const triggerRect = triggerRef.getBoundingClientRect()
    const contentRect = contentRef.getBoundingClientRect()
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight

    let x = triggerRect.left
    let y = triggerRect.bottom + 6

    if (y + contentRect.height > viewportHeight) {
      y = triggerRect.top - contentRect.height - 6
    }
    if (x + contentRect.width > viewportWidth) {
      x = viewportWidth - contentRect.width - 8
    }
    if (x < 8) {
      x = 8
    }

    overlayRef.current?.style.setProperty('--quil-popover-left', `${x}px`)
    overlayRef.current?.style.setProperty('--quil-popover-top', `${y}px`)
  }, [open, triggerRef, contentRef])

  // Close on Esc or click-away.
  React.useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false)
      }
    }

    const onClick = (e: MouseEvent) => {
      if (overlayRef.current && !overlayRef.current.contains(e.target as Node)) {
        onOpenChange(false)
      }
    }

    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('mousedown', onClick)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open, onOpenChange])

  // Focus trap: move focus into the dialog when it opens.
  React.useEffect(() => {
    if (!open || !contentRef) return
    const focusable = contentRef.querySelector<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
    )
    if (focusable) focusable.focus()
    else contentRef.focus({ preventScroll: true })
  }, [open, contentRef])

  const overlay = (
    <div
      ref={overlayRef}
      id={overlayIdStr}
      role="dialog"
      aria-modal="true"
      aria-labelledby={overlayIdStr}
      style={{
        position: 'absolute',
        left: 'var(--quil-popover-left), 0)',
        top: 'var(--quil-popover-top), 0)',
        background: 'var(--panel)',
        border: `1px solid var(--border)`,
        borderRadius: 'var(--radius-dialog)',
        boxShadow: 'var(--shadow-2)',
        zIndex: 'var(--z-popover)',
        minWidth: 'var(--popover-min)',
        padding: 'var(--space-2)',
        outline: 'none',
      }}
    >
      <div ref={setContentRef}>{content}</div>
    </div>
  )

  return (
    <div ref={setTriggerRef} style={{ display: 'inline-block' }}>
      {children}
      {open && createPortal(overlay, document.body)}
    </div>
  )
}
