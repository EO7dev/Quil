// src/app/workspace/ScreenTabs.tsx
import * as React from 'react'
import { Chip } from '../../ui/primitives/Chip'

interface Screen { id: string; name: string; coverage: 'full' | 'half' | 'empty' }
interface ScreenTabsProps { screens: Screen[]; activeScreenId: string | null; onScreenChange: (id: string | null) => void }

function CoverageDot({ status }: { status: Screen['coverage'] }) {
  const color = status === 'full' ? 'var(--success)' : status === 'half' ? 'var(--accent)' : 'var(--border)'
  return <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: color }} />
}

function ScreenTab({ screen, active, onClick }: { screen: Screen; active: boolean; onClick: () => void }) {
  return (
    <button className={active ? 'quil-accent-text' : undefined} onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: 'var(--space-1)',
      padding: 'var(--space-2) var(--space-3)',
      background: active ? 'var(--accent)' : 'transparent',
      color: active ? 'var(--accent-on-accent)' : 'var(--text-secondary)',
      border: 'none', borderRadius: 'var(--radius-control)',
      fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)', fontWeight: 'var(--weight-control)',
      letterSpacing: 'var(--tracking-label)', textTransform: 'uppercase', cursor: 'pointer',
    }}>
      <CoverageDot status={screen.coverage} />
      <span>{screen.name}</span>
    </button>
  )
}

export function ScreenTabs({ screens, activeScreenId, onScreenChange }: ScreenTabsProps): React.ReactElement {
  const [overflowOpen, setOverflowOpen] = React.useState(false)
  const visibleScreens = screens.slice(0, 6)
  const overflowScreens = screens.slice(6)
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', padding: 'var(--space-2) var(--space-4)', background: 'var(--panel)', borderBottom: '1px solid var(--border)', overflowX: 'auto' }}>
      {visibleScreens.map((screen) => (
        <ScreenTab key={screen.id} screen={screen} active={activeScreenId === screen.id} onClick={() => onScreenChange(screen.id)} />
      ))}
      {visibleScreens.length < screens.length && (
        <button onClick={() => setOverflowOpen(!overflowOpen)} style={{ minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-2)', background: 'transparent', border: '1px solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', cursor: 'pointer', fontSize: 'var(--type-control)', fontFamily: 'var(--font-mono)' }}>…</button>
      )}
      <button className="quil-accent-text" style={{ minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-2)', background: 'var(--accent)', color: 'var(--accent-on-accent)', border: 'none', borderRadius: 'var(--radius-control)', cursor: 'pointer', fontSize: 'var(--type-control)', fontFamily: 'var(--font-mono)', fontWeight: 'var(--weight-control)' }}>+</button>
      {overflowOpen && (
        <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, background: 'var(--panel)', border: '1px solid var(--border)', zIndex: 'var(--z-popover)', maxHeight: '200px', overflowY: 'auto', marginTop: 'var(--space-1)' }}>
          {overflowScreens.map((screen) => (
            <button key={screen.id} className={activeScreenId === screen.id ? 'quil-accent-text' : undefined} onClick={() => { setOverflowOpen(false); onScreenChange(screen.id) }} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', width: '100%', padding: `var(--space-1) var(--space-3)`, background: activeScreenId === screen.id ? 'var(--accent)' : 'transparent', color: activeScreenId === screen.id ? 'var(--accent-on-accent)' : 'var(--text-secondary)', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)' }}>
              <CoverageDot status={screen.coverage} />
              <span>{screen.name}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
