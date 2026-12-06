// src/app/workspace/StaleBanner.tsx
// DEC-008: a non-leader tab that received a flush broadcast holds stale state.
// The banner warns and offers a MANUAL refresh only — it never reloads on its
// own, never merges, and never overwrites anything. The refresh handler is
// injected by the Shell (one owner for the reload path); this component never
// touches window.location itself.

import * as React from 'react'
import { TriangleAlert, RefreshCcw } from 'lucide-react'
import { Button } from '../../ui/primitives/Button'

export function StaleBanner({ onRefresh }: { onRefresh: () => void }): React.ReactElement {
  return (
    <div
      data-testid="stale-banner"
      role="alert"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-2)',
        padding: 'var(--space-2) var(--space-3)',
        background: 'var(--panel)',
        borderBottom: 'var(--border-width) solid var(--border)',
        borderTop: 'var(--border-width) solid var(--warning)',
      }}
    >
      <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
      <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', flex: 1 }}>
        This tab shows an older version — another tab saved changes. Refresh to load the current state; nothing is merged automatically.
      </span>
      <Button variant="solid" data-testid="stale-refresh" onClick={onRefresh} title="Reload this tab to load the current state">
        <RefreshCcw size={14} strokeWidth={1.75} aria-hidden="true" />
        Refresh
      </Button>
    </div>
  )
}
