// src/app/workspace/ScopePicker.tsx
// Step 5: Scope and inheritance — ScopePicker
// Shows the scope of a decision: Instance / Screen / Global
// with live affected-element counts.

import * as React from 'react'
import { ToggleGroup } from '../../ui/primitives/ToggleGroup'

interface ScopePickerProps {
  elementId: string
  property: string
}

export function ScopePicker({ store, elementId, property }: { store: any; elementId: string; property: string }): React.ReactElement {
  const [scope, setScope] = React.useState<'instance' | 'screen' | 'global'>('instance')

  return (
    <div style={{ padding: 'var(--space-4)' }}>
      <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-sans)', marginBottom: 'var(--space-2)' }}>
        Apply <b style={{ color: 'var(--text)' }}>{property}</b> to:
      </div>
      <ToggleGroup
        items={[
          { value: 'instance', label: 'Instance' },
          { value: 'screen', label: 'Screen' },
          { value: 'global', label: 'Global' }
        ]}
        value={scope}
        onChange={(v: string) => setScope(v as 'instance' | 'screen' | 'global')}
      />
    </div>
  )
}
