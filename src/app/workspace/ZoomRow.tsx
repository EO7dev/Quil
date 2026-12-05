import * as React from 'react'
import { Button } from '../../ui/primitives/Button'

export function ZoomRow({ zoom, onZoomChange }: { zoom: number; onZoomChange: (z: number) => void }): React.ReactElement {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-4)', background: 'var(--panel)', borderBottom: 'var(--border-width) solid var(--border)' }}>
      <Button variant="solid" onClick={() => onZoomChange(Math.max(25, zoom - 25))} title="Zoom out">−</Button>
      <span data-testid="zoom-display" style={{ minWidth: '48px', textAlign: 'center', fontSize: 'var(--type-control)', fontFamily: 'var(--font-mono)', color: 'var(--text)' }} aria-live="polite">{zoom}%</span>
      <Button variant="solid" onClick={() => onZoomChange(Math.min(200, zoom + 25))} title="Zoom in">+</Button>
      <Button variant="solid" onClick={() => onZoomChange(100)} title="Fit to screen">Fit</Button>
    </div>
  )
}
