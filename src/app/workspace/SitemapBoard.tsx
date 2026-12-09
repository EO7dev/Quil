// src/app/workspace/SitemapBoard.tsx
// Step 2: Questions and Stack — SitemapBoard
// List of screens with select, reorder (Alt+Up/Down), and coverage dots.
// Drag-and-drop via dnd-kit can be added later.

import * as React from 'react'

interface ScreenItem {
  id: string
  name: string
  coverage: 'full' | 'half' | 'empty'
}

interface SitemapBoardProps {
  screens: ScreenItem[]
  onReorder: (ids: string[]) => void
  onSelect: (id: string) => void
  activeScreenId: string | null
}

function ScreenRow({ screen, active, onSelect, onMoveUp, onMoveDown }: { screen: ScreenItem; active: boolean; onSelect: (id: string) => void; onMoveUp: (id: string) => void; onMoveDown: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', padding: 'var(--space-1) var(--space-3)', background: active ? 'var(--accent)' : 'transparent', borderRadius: 'var(--radius-control)', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)', fontWeight: active ? 'var(--weight-control)' : 'var(--weight-body)', color: active ? 'var(--accent-on-accent)' : 'var(--text)' }} onClick={() => onSelect(screen.id)}>
      <span className={active ? 'quil-accent-text' : undefined} style={{ fontSize: 'var(--type-data)', color: active ? 'var(--accent-on-accent)' : 'var(--text-muted)' }}>{screen.coverage[0]}</span>
      <span className={active ? 'quil-accent-text' : undefined}>{screen.name}</span>
      <button className={active ? 'quil-accent-text' : undefined} style={{ marginLeft: 'auto', padding: 'var(--space-1)', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 'var(--type-data)' }} onClick={() => onMoveUp(screen.id)}>↑</button>
      <button className={active ? 'quil-accent-text' : undefined} style={{ padding: 'var(--space-1)', background: 'transparent', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 'var(--type-data)' }} onClick={() => onMoveDown(screen.id)}>↓</button>
    </div>
  )
}

export function SitemapBoard({ screens, onReorder, activeScreenId }: SitemapBoardProps): React.ReactElement {
  const handleMoveUp = (id: string) => {
    const idx = screens.findIndex((s) => s.id === id)
    if (idx <= 0) return
    const newScreens = [...screens]
    ;[newScreens[idx - 1]!, newScreens[idx]!] = [newScreens[idx]!, newScreens[idx - 1]!]
    onReorder(newScreens.map((s) => s.id))
  }

  const handleMoveDown = (id: string) => {
    const idx = screens.findIndex((s) => s.id === id)
    if (idx < 0 || idx >= screens.length - 1) return
    const newScreens = [...screens]
    ;[newScreens[idx]!, newScreens[idx + 1]!] = [newScreens[idx + 1]!, newScreens[idx]!]
    onReorder(newScreens.map((s) => s.id))
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      {screens.map((screen) => (
        <ScreenRow
          key={screen.id}
          screen={screen}
          active={activeScreenId === screen.id}
          onSelect={() => {}}
          onMoveUp={handleMoveUp}
          onMoveDown={handleMoveDown}
        />
      ))}
    </div>
  )
}
