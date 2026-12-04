// src/ui/primitives/Dialog.tsx
// Modal dialog on the Radix Dialog primitive: focus trap, Escape handling and
// focus restoration are Radix behaviours. Styled to Deep Obsidian: elevated
// surface, 8px dialog radius, 200ms entry (DEC-014), backdrop dim, dark-only.
//
import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'

interface DialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children?: React.ReactNode
}

export function Dialog({ open, onOpenChange, title, description, children }: DialogProps): React.ReactElement {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          style={{
            position: 'fixed',
            inset: 0,
            background: 'var(--backdrop)',
            zIndex: 'var(--z-modal)',
          }}
        />
        <DialogPrimitive.Content
          style={{
            position: 'fixed',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            width: '100%',
            maxWidth: 400,
            background: 'var(--elevated)',
            color: 'var(--text)',
            border: 'var(--border-width) solid var(--border)',
            borderRadius: 'var(--radius-dialog)',
            padding: 'var(--space-5)',
            boxShadow: 'var(--shadow-2)',
            zIndex: 'var(--z-modal)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
            animationDuration: 'var(--duration-slow)',
          }}
        >
          <DialogPrimitive.Title
            style={{
              margin: 0,
              fontSize: 'var(--type-heading)',
              lineHeight: 'var(--type-heading-lh)',
              fontWeight: 'var(--weight-heading)',
              color: 'var(--text)',
            }}
          >
            {title}
          </DialogPrimitive.Title>
          {description && (
            <DialogPrimitive.Description
              style={{
                margin: 0,
                fontSize: 'var(--type-body)',
                lineHeight: 'var(--type-body-lh)',
                color: 'var(--text-secondary)',
              }}
            >
              {description}
            </DialogPrimitive.Description>
          )}
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
