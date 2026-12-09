// src/app/workspace/Lock.tsx
// Step 4: Build and decide — Lock
// Lock/unlock a decision so it can/cannot be changed.
// Locked decisions cannot be modified until unlocked.

import * as React from 'react'
import { Button } from '../../ui/primitives/Button'
import { Chip } from '../../ui/primitives/Chip'

interface LockProps {
  locked: boolean
  onToggle: () => void
}

export function Lock({ locked, onToggle }: LockProps): React.ReactElement {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontWeight: 'var(--weight-label)' }}>Decision lock</div>
      <Button variant="solid" onClick={onToggle} disabled={false} style={{ minWidth: 'var(--hit-area)', minHeight: 'var(--hit-area)', padding: '0 var(--space-2)' }}>
        <span className={locked ? 'quil-accent-text' : undefined} style={{ width: 40, height: 40, borderRadius: 'var(--radius-control)', background: locked ? 'var(--accent)' : 'var(--elevated)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: locked ? 'var(--accent-on-accent)' : 'var(--text-secondary)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)' }}>
          {locked ? '🔒' : '🔓'}
        </span>
      </Button>
      <span style={{ fontSize: 'var(--type-data)', color: locked ? 'var(--accent)' : 'var(--text-muted)' }}>{locked ? 'Locked' : 'Unlocked'}</span>
    </div>
  )
}
