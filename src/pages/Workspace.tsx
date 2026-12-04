// src/pages/Workspace.tsx
// Route shell for /p/:projectId. The URL param is the only source of the
// project id: it is parsed with the core projectIdSchema (parse, don't
// validate) and an invalid id fails closed with a typed error screen.
// `key` forces a fresh Shell (and therefore a fresh store) per project id.

import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { projectIdSchema, type ProjectId } from '../core'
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
  return <Shell key={projectId} projectId={projectId} />
}
