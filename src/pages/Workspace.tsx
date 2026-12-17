// Route shell for /p/:projectId. The URL param is the only source of the
// project id: it is parsed with the core projectIdSchema (parse, don't
// validate) and an invalid id fails closed with a typed error screen.
// `key` forces a fresh Shell (and therefore a fresh store) per project id.
//
// SCR-003 revised: the workspace only starts when BYOK has been set. Without
// a stored provider config the Shell never mounts — the route renders the
// Connect-a-model state instead, so no AI surface can run (and nothing can
// silently fake work) before the user brings their own key.

import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { projectIdSchema, type ProjectId } from '../core'
import { isByokConfigured } from '../engine'
import { Shell } from '../app/workspace'
import { Card } from '../ui/primitives/Card'
import { Button } from '../ui/primitives/Button'

export function Workspace(): React.ReactElement {
  const params = useParams()
  const parsed = projectIdSchema.safeParse(params.projectId ?? '')

  if (!parsed.success) {
    return (
      <div
        role="alert"
        data-testid="workspace-invalid-id"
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
            Invalid project link
          </h1>
          <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-4)' }}>
            The project id in the URL does not match the expected format, so nothing was loaded.
          </p>
          <Link to="/projects">
            <Button variant="accent">Back to projects</Button>
          </Link>
        </Card>
      </div>
    )
  }

  const projectId: ProjectId = parsed.data

  // BYOK gate (SCR-003 revised): no stored provider config, no workspace.
  // The saved project is untouched — it opens as soon as a provider is
  // configured and this route is revisited. Nothing runs or changes in the
  // meantime; there is no demo mode and no offline fallback.
  if (!isByokConfigured()) {
    return (
      <div
        data-testid="workspace-byok-gate"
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
          <h1
            data-testid="connect-model"
            style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}
          >
            Connect a model
          </h1>
          <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', margin: '0 0 var(--space-4)' }}>
            The workspace runs on your own AI provider. No key is configured in this browser, so it has not started — add
            your Anthropic or OpenAI-compatible key in Settings, then reopen this project. Nothing was generated or
            changed in the meantime.
          </p>
          <Link to="/settings" state={{ from: '/p/' + projectId }}>
            <Button variant="accent">
              <span data-testid="connect-model-settings">Open Settings</span>
            </Button>
          </Link>
        </Card>
      </div>
    )
  }

  return <Shell key={projectId} projectId={projectId} />
}
