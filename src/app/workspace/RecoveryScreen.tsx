// src/app/workspace/RecoveryScreen.tsx
// SCR-008 recovery screen. Optional real actions:
// - onRetry: reruns the actual load (store.init()) — the gate requires that
//   Retry demonstrably re-runs the loader, and a failure keeps the screen up
//   with the mapped message.
// - onProjects: explicit navigation to the Projects list (the documented
//   recovery exit — §11: RecoveryScreen → /projects, explicit action only).

import * as React from 'react'
import { Card } from '../../ui/primitives/Card'
import { Button } from '../../ui/primitives/Button'

export function RecoveryScreen({
  title,
  body,
  testId,
  onRetry,
  onProjects,
}: {
  title: string
  body: string
  testId: string
  /** Rerun the real loader. Absent → the control is not shown (DEC-005). */
  onRetry?: () => Promise<void>
  onProjects?: () => void
}): React.ReactElement {
  const [retrying, setRetrying] = React.useState(false)
  const [retryError, setRetryError] = React.useState<string | null>(null)

  const retry = async (): Promise<void> => {
    if (!onRetry || retrying) return
    setRetrying(true)
    setRetryError(null)
    try {
      await onRetry()
      // Success flips the lifecycle outside; the parent stops rendering this screen.
    } catch (err) {
      setRetryError(
        err instanceof Error
          ? `Retry failed — ${err.message}. Remedy: try again, or go to Projects.`
          : 'Retry failed. Remedy: try again, or go to Projects.'
      )
    } finally {
      setRetrying(false)
    }
  }

  return (
    <div
      role="alert"
      data-testid={testId}
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <Card padded style={{ maxWidth: 480 }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>
          {title}
        </h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text)', margin: '0 0 var(--space-4)' }}>
          {body}
        </p>
        {retryError && (
          <p data-testid="recovery-retry-error" role="alert" style={{ fontSize: 'var(--type-data)', color: 'var(--text)', margin: '0 0 var(--space-3)' }}>
            {retryError}
          </p>
        )}
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          {onRetry && (
            <Button variant="accent" data-testid="recovery-retry" onClick={() => void retry()} disabled={retrying}>
              {retrying ? 'Retrying…' : 'Retry'}
            </Button>
          )}
          {onProjects && (
            <Button variant="solid" data-testid="recovery-projects" onClick={onProjects}>
              Go to Projects
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
