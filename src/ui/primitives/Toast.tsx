// Toast — transient notification surface using --toast-bg (card surface colour).
// Auto-dismisses after a timeout; announces via aria-live for async status.
//
// Usage: <Toast open={status === 'saving'} message="Saving…" onClose={() => setOpen(false)} />
//
import * as React from 'react'

interface ToastProps {
  open: boolean
  message: string
  onClose: () => void
  timeoutMs?: number
}

export function Toast({
  open,
  message,
  onClose,
  timeoutMs = 3000,
}: ToastProps): React.ReactElement {
  const [visible, setVisible] = React.useState(false)
  const [timer, setTimer] = React.useState<ReturnType<typeof setTimeout> | null>(null)

  React.useEffect(() => {
    if (open && !visible) {
      setVisible(true)
      const t = setTimeout(() => {
        setVisible(false)
        onClose()
      }, timeoutMs)
      setTimer(t)
    } else if (!open && visible) {
      setVisible(false)
      onClose()
    }
    return () => {
      if (timer) clearTimeout(timer)
    }
  }, [open, visible, timeoutMs, onClose])

  if (!open && !visible) return null as unknown as React.ReactElement

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        bottom: 'var(--space-7)',
        left: '50%',
        transform: 'translateX(-50%)',
        background: 'var(--elevated)',
        border: `1px solid var(--border)`,
        borderRadius: 'var(--radius-dialog)',
        boxShadow: 'var(--shadow-2)',
        color: 'var(--text)',
        padding: `var(--space-2) var(--space-4)`,
        fontSize: 'var(--type-control)',
        fontFamily: 'var(--font-sans)',
        fontWeight: 'var(--weight-control)',
        zIndex: 'var(--z-popover)',
        minHeight: 'var(--hit-area-standard)',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        opacity: visible ? 1 : 0,
        transition: `opacity var(--duration-fast) var(--ease-out)`,
      }}
      onMouseEnter={() => {
        if (timer) clearTimeout(timer)
        setTimer(null)
      }}
      onMouseLeave={() => {
        const t = setTimeout(() => {
          setVisible(false)
          onClose()
        }, timeoutMs)
        setTimer(t)
      }}
    >
      {message}
      <button
        onClick={() => {
          setVisible(false)
          onClose()
        }}
        style={{
          background: 'none',
          border: 'none',
          color: 'var(--text-muted)',
          cursor: 'pointer',
          padding: 0,
          fontSize: 'var(--type-control)',
          minWidth: 'var(--hit-area)',
          minHeight: 'var(--hit-area)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        ✕
      </button>
    </div>
  )
}
