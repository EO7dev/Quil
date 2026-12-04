// src/pages/Projects.tsx
// Projects page: list existing projects, start a new one.
// Reads live summaries from persistence (listProjects) so returning users can
// resume saved work — no empty static card.

import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { projectRepository } from '../persistence'
import type { ProjectSummary } from '../persistence/repository'
import { Button, Card, FeatherPen } from '../ui/primitives'

export default function Projects(): React.ReactElement {
  const navigate = useNavigate()
  const [projects, setProjects] = React.useState<ProjectSummary[]>([])
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let mounted = true
    projectRepository.listProjects().then((list) => {
      if (mounted) setProjects(list)
    }, (err) => {
      if (mounted) setError(err instanceof Error ? err.message : 'Failed to load projects')
    })
    return () => { mounted = false }
  }, [])

  const handleNewProject = (): void => {
    navigate('/new')
  }

  const handleOpen = (id: string): void => {
    navigate(`/p/${id}`)
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        color: 'var(--text)',
        fontFamily: 'var(--font-grotesk)',
      }}
    >
      <header
        style={{
          padding: 'var(--space-4) var(--space-8)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          borderBottom: `var(--border-1) solid var(--line)`,
        }}
      >
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <FeatherPen size={24} />
          <span style={{ fontSize: 'var(--type-title)', fontFamily: 'var(--font-grotesk)', fontWeight: 'var(--weight-title)' }}>Quil</span>
        </div>
        <span style={{ flex: 1 }} />
      </header>

      <div style={{ padding: 'var(--space-8)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)' }}>
          <h1 style={{ fontSize: 'var(--type-display)', fontFamily: 'var(--font-grotesk)', fontWeight: 'var(--weight-title)' }}>Projects</h1>
          <Button variant="accent" onClick={handleNewProject}>
            New project
          </Button>
        </div>

        {error && (
          <div
            style={{
              padding: 'var(--space-2) var(--space-3)',
              background: 'var(--surface-2)',
              border: `var(--border-1) solid var(--danger)`,
              color: 'var(--text)',
              fontSize: 'var(--type-body)',
              marginBottom: 'var(--space-6)',
              borderRadius: 'var(--radius-panel)',
            }}
          >
            {error}
          </div>
        )}

        {projects.length === 0 ? (
          <Card padded style={{ maxWidth: 500, textAlign: 'center' }}>
            <span style={{ color: 'var(--text-3)', fontSize: 'var(--type-body)' }}>No projects yet. Create your first one.</span>
          </Card>
        ) : (
          <div style={{ maxWidth: 700 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: 'var(--border-1) solid var(--line)', marginBottom: 'var(--space-2)' }}>
                  <th style={{ padding: 'var(--space-2) 0', fontSize: 'var(--type-label)', color: 'var(--text-3)', fontWeight: 'var(--weight-label)' }}>Project</th>
                  <th style={{ padding: 'var(--space-2) 0', fontSize: 'var(--type-label)', color: 'var(--text-3)', fontWeight: 'var(--weight-label)' }}>&nbsp;</th>
                </tr>
              </thead>
              <tbody>
                {projects.map((project: ProjectSummary) => (
                  <tr key={project.id} style={{ borderBottom: 'var(--border-1) solid var(--surface-3)' }}>
                    <td style={{ padding: 'var(--space-3) 0', fontSize: 'var(--type-body)', color: 'var(--text)' }}>{project.name}</td>
                    <td style={{ padding: 'var(--space-3) 0' }}>
                      <button
                        onClick={() => handleOpen(project.id)}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--accent)',
                          fontSize: 'var(--type-body)',
                          fontFamily: 'var(--font-grotesk)',
                          fontWeight: 'var(--weight-body)',
                          cursor: 'pointer',
                          padding: `0 var(--space-2)`,
                        }}
                      >
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
