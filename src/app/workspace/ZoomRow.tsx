import * as React from 'react'
import { ZoomIn, ZoomOut, Maximize2 } from 'lucide-react'
import { Button } from '../../ui/primitives/Button'

/** Zoom row: −/+/Fit/100%. The zoom % uses tabular numerals so the value
 * does not jitter while stepping. Fit is computed by the owner (CanvasCol)
 * and passed in — this row never guesses layout. */
export function ZoomRow({ zoom, onZoomChange, fitZoom }: { zoom: number; onZoomChange: (z: number) => void; fitZoom?: number }): React.ReactElement {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', padding: 'var(--space-2) var(--space-4)', background: 'var(--panel)', borderBottom: 'var(--border-width) solid var(--border)' }}>
      <Button variant="solid" onClick={() => onZoomChange(Math.max(25, zoom - 25))} title="Zoom out" data-testid="zoom-out">
        <ZoomOut size={14} strokeWidth={1.75} aria-hidden="true" />
      </Button>
      <span data-testid="zoom-display" style={{ minWidth: '48px', textAlign: 'center', fontSize: 'var(--type-control)', fontFamily: 'var(--font-mono)', fontVariantNumeric: 'tabular-nums', color: 'var(--text)' }} aria-live="polite">{zoom}%</span>
      <Button variant="solid" onClick={() => onZoomChange(Math.min(200, zoom + 25))} title="Zoom in" data-testid="zoom-in">
        <ZoomIn size={14} strokeWidth={1.75} aria-hidden="true" />
      </Button>
      {typeof fitZoom === 'number' && (
        <Button variant="solid" onClick={() => onZoomChange(fitZoom)} title="Fit to screen" data-testid="zoom-fit">
          <Maximize2 size={14} strokeWidth={1.75} aria-hidden="true" />
        </Button>
      )}
      <Button variant="solid" onClick={() => onZoomChange(100)} title="Reset zoom to 100%" data-testid="zoom-100">
        100%
      </Button>
    </div>
  )
}
