// src/app/workspace/DecisionDock.tsx
// Step 4: Build and decide — DecisionDock
// Variant tray with max 3 candidates: preview, approve, regenerate.
// Stale-base detection: baseRev mismatch shows Rebase/Regenerate instead of Approve.

import * as React from 'react'
import { Button } from '../../ui/primitives/Button'
import { Chip } from '../../ui/primitives/Chip'

interface VariantElement {
  id: string
  name: string
  preview: string
  active: boolean
  stale: boolean
}

interface DecisionDockProps {
  variants: VariantElement[]
  activeVariantId: string | null
  onPreview: (id: string) => void
  onApprove: (id: string) => void
  onReject: (id: string) => void
  onRegenerate: (id: string) => void
  onRebase: (id: string) => void
}

export function DecisionDock({ variants, activeVariantId, onPreview, onApprove, onReject, onRegenerate, onRebase }: DecisionDockProps): React.ReactElement {
  const activeVariant = variants.find(v => v.id === activeVariantId)

  return (
    <div style={{ padding: 'var(--space-4)' }}>
      <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', marginBottom: 'var(--space-2)' }}>
        {variants.length} variant{variants.length !== 1 ? 's' : ''}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {variants.map((variant) => (
          <div key={variant.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2)', background: activeVariant?.id === variant.id ? 'var(--accent-soft)' : 'var(--panel)', borderRadius: 'var(--radius-control)', cursor: 'pointer' }}>
            <span style={{ fontSize: 'var(--type-data)', color: activeVariant?.id === variant.id ? 'var(--accent-on-accent)' : 'var(--text-secondary)' }}>{variant.id}</span>
            <span style={{ fontSize: 'var(--type-body)', color: activeVariant?.id === variant.id ? 'var(--accent-on-accent)' : 'var(--text)' }}>{variant.name}</span>
            {variant.stale && <span title="This candidate predates the current document — approve is disabled; rebase or regenerate." style={{ fontSize: 'var(--type-data)', color: 'var(--text)', marginLeft: 'var(--space-1)' }}>Stale — rebase or regenerate</span>}
            <div style={{ display: 'flex', gap: 'var(--space-1)', marginLeft: 'auto' }}>
              <Button variant={activeVariant?.id === variant.id ? 'accent' : 'solid'} onClick={() => onPreview(variant.id)} disabled={activeVariant?.id === variant.id}>
                Preview
              </Button>
              {activeVariant?.id === variant.id ? (
                <Button variant="solid" onClick={() => onApprove(variant.id)}>Approve</Button>
              ) : (
                <Button variant="solid" onClick={() => onApprove(variant.id)} disabled>Approve</Button>
              )}
              <Button variant="solid" onClick={() => onReject(variant.id)}>Reject</Button>
              {variant.stale ? (
                <Button variant="solid" onClick={() => onRebase(variant.id)}>Rebase</Button>
              ) : (
                <Button variant="solid" onClick={() => onRegenerate(variant.id)}>Regenerate</Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
