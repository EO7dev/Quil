// src/pages/Projects.tsx
// SCR-002 — Projects `/projects`. Create, find and open projects.
// Five states: loading skeleton; empty (CTA); populated; no-results; error +
// retry. Search filters by name; rows carry the updated date and a row menu
// with the delete action per DEC-009 — deletion opens an explicit confirmation
// dialog that names the project and states that deletion is permanent. No
// project is ever created by visiting a URL. The "Open" action is a neutral
// link (style V12 accent-link violation corrected).

import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MoreHorizontal, Plus, RefreshCcw, Search, Trash2 } from 'lucide-react'
import { projectRepository } from '../persistence'
import type { ProjectSummary } from '../persistence/repository'
import { Button } from '../ui/primitives/Button'
import { Card } from '../ui/primitives/Card'
import { Dialog } from '../ui/primitives/Dialog'

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; projects: ProjectSummary[] }

function formatDate(iso: string | number | Date | undefined): string {
  if (iso === undefined) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function Projects(): React.ReactElement {
  const navigate = useNavigate()
  const [state, setState] = React.useState<LoadState>({ kind: 'loading' })
  const [query, setQuery] = React.useState('')
  const [menuFor, setMenuFor] = React.useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = React.useState<ProjectSummary | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const load = React.useCallback(() => {
    setState({ kind: 'loading' })
    // A fresh tab reaches this page without any prior init: open the database
    // first (idempotent) or listProjects() would read an unopened handle.
    projectRepository
      .init()
      .then(() => projectRepository.listProjects())
      .then((list) => setState({ kind: 'ready', projects: list }))
      .catch((err: unknown) =>
        setState({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to load projects' })
      )
  }, [])

  React.useEffect(() => {
    load()
  }, [load])

  const handleNewProject = (): void => {
    void navigate('/new')
  }
  const handleOpen = (id: string): void => {
    void navigate(`/p/${id}`)
  }

  const handleDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await projectRepository.delete(deleteTarget.id)
      setDeleteTarget(null)
      // Refresh the list from the repository — never mutate the local cache
      // into a state the persistence layer does not agree with.
      load()
    } catch (err) {
      setState({ kind: 'error', message: err instanceof Error ? err.message : 'Failed to delete the project' })
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  // Close any open row menu on outside interaction.
  React.useEffect(() => {
    if (!menuFor) return
    const close = () => setMenuFor(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [menuFor])

  const q = query.trim().toLowerCase()
  const visible = state.kind === 'ready' ? state.projects.filter((p) => p.name.toLowerCase().includes(q)) : []

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <header
        style={{
          padding: 'var(--space-4) var(--space-6)',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-3)',
          borderBottom: 'var(--border-width) solid var(--separator)',
        }}
      >
        <Link to="/" style={{ fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-title)', color: 'var(--text)', letterSpacing: '-0.02em', textDecoration: 'none' }}>
          Quil
        </Link>
      </header>

      <div style={{ maxWidth: 1120, margin: '0 auto', padding: 'var(--space-7) var(--space-4)', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', marginBottom: 'var(--space-6)', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }}>Projects</h1>
          <span style={{ flex: 1 }} />
          <Button variant="accent" onClick={handleNewProject}>
            <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
            New project
          </Button>
        </div>

        {state.kind === 'error' && (
          <div
            role="alert"
            data-testid="projects-error"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 'var(--space-3)',
              padding: 'var(--space-3) var(--space-4)',
              background: 'var(--danger-bg)',
              border: 'var(--border-width) solid var(--danger)',
              color: 'var(--danger)',
              fontSize: 'var(--type-body)',
              marginBottom: 'var(--space-6)',
              borderRadius: 'var(--radius-control)',
            }}
          >
            <span>{state.message}</span>
            <Button variant="solid" data-testid="projects-retry" onClick={() => load()}>
              <RefreshCcw size={14} strokeWidth={1.5} aria-hidden="true" />
              Retry
            </Button>
          </div>
        )}

        {state.kind === 'loading' && (
          <div role="status" aria-live="polite" data-testid="projects-loading" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', maxWidth: 700 }}>
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                style={{
                  height: 44,
                  background: 'var(--panel)',
                  border: 'var(--border-width) solid var(--separator)',
                  borderRadius: 'var(--radius-control)',
                }}
              />
            ))}
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>Loading projects…</span>
          </div>
        )}

        {state.kind === 'ready' && state.projects.length === 0 && (
          <Card padded style={{ maxWidth: 500, textAlign: 'center' }} data-testid="projects-empty">
            <span style={{ display: 'block', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)', marginBottom: 'var(--space-2)' }}>
              No projects yet
            </span>
            <span style={{ display: 'block', color: 'var(--text-muted)', fontSize: 'var(--type-body)', marginBottom: 'var(--space-4)' }}>
              Describe your product and Quil will turn it into a structured blueprint.
            </span>
            <Button variant="accent" onClick={handleNewProject}>Start designing</Button>
          </Card>
        )}

        {state.kind === 'ready' && state.projects.length > 0 && (
          <>
            <div style={{ position: 'relative', maxWidth: 340, marginBottom: 'var(--space-4)' }}>
              <Search size={14} strokeWidth={1.5} aria-hidden="true" style={{ position: 'absolute', left: 'var(--space-3)', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects"
                aria-label="Search projects"
                data-testid="projects-search"
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  minHeight: 'var(--control-height)',
                  padding: '0 var(--space-3) 0 calc(var(--space-6) + 2px)',
                  borderRadius: 'var(--radius-control)',
                  border: 'var(--border-width) solid var(--border)',
                  background: 'var(--panel)',
                  color: 'var(--text)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'var(--type-control)',
                }}
              />
            </div>

            {visible.length === 0 ? (
              <Card padded style={{ maxWidth: 500, textAlign: 'center' }} data-testid="projects-no-results">
                <span style={{ color: 'var(--text-muted)', fontSize: 'var(--type-body)' }}>
                  No projects match “{query}”.
                </span>
                <div style={{ marginTop: 'var(--space-3)' }}>
                  <Button variant="secondary" data-testid="projects-clear-search" onClick={() => setQuery('')}>
                    Clear search
                  </Button>
                </div>
              </Card>
            ) : (
              <ul role="list" style={{ listStyle: 'none', margin: 0, padding: 0, maxWidth: 700, display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                {visible.map((project) => (
                  <li
                    key={project.id}
                    data-testid={`project-row-${project.id}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 'var(--space-3)',
                      padding: 'var(--space-2) var(--space-3)',
                      background: 'var(--panel)',
                      border: 'var(--border-width) solid var(--separator)',
                      borderRadius: 'var(--radius-control)',
                      minHeight: 'var(--hit-area-standard)',
                    }}
                  >
                    <button
                      type="button"
                      data-testid={`project-open-${project.id}`}
                      onClick={() => handleOpen(project.id)}
                      style={{
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'baseline',
                        gap: 'var(--space-3)',
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--text)',
                        fontFamily: 'var(--font-sans)',
                        fontSize: 'var(--type-body)',
                        cursor: 'pointer',
                        textAlign: 'left',
                        padding: 0,
                      }}
                    >
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project.name}</span>
                      <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                        Updated {formatDate(project.updatedAt)}
                      </span>
                    </button>
                    <div style={{ position: 'relative', flexShrink: 0 }}>
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-label={`Project actions for ${project.name}`}
                        data-testid={`project-menu-${project.id}`}
                        onClick={(e) => {
                          e.stopPropagation()
                          setMenuFor(menuFor === project.id ? null : project.id)
                        }}
                        style={{
                          minHeight: 'var(--hit-area)',
                          minWidth: 'var(--hit-area)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'transparent',
                          color: 'var(--text-secondary)',
                          border: 'var(--border-width) solid var(--separator)',
                          borderRadius: 'var(--radius-control)',
                          cursor: 'pointer',
                        }}
                      >
                        <MoreHorizontal size={14} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                      {menuFor === project.id && (
                        <div
                          role="menu"
                          aria-label={`Actions for ${project.name}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            position: 'absolute',
                            right: 0,
                            top: 'calc(100% + var(--space-1))',
                            minWidth: 160,
                            background: 'var(--elevated)',
                            border: 'var(--border-width) solid var(--border)',
                            borderRadius: 'var(--radius-dialog)',
                            padding: 'var(--space-1)',
                            zIndex: 'var(--z-popover)',
                          }}
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuFor(null)
                              handleOpen(project.id)
                            }}
                            style={{
                              display: 'block',
                              width: '100%',
                              textAlign: 'left',
                              padding: 'var(--space-2) var(--space-3)',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: 'var(--radius-control)',
                              color: 'var(--text)',
                              fontSize: 'var(--type-control)',
                              cursor: 'pointer',
                            }}
                          >
                            Open
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            data-testid={`project-delete-${project.id}`}
                            onClick={() => {
                              setMenuFor(null)
                              setDeleteTarget(project)
                            }}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 'var(--space-2)',
                              width: '100%',
                              textAlign: 'left',
                              padding: 'var(--space-2) var(--space-3)',
                              background: 'transparent',
                              border: 'none',
                              borderRadius: 'var(--radius-control)',
                              color: 'var(--danger)',
                              fontSize: 'var(--type-control)',
                              cursor: 'pointer',
                            }}
                          >
                            <Trash2 size={14} strokeWidth={1.5} aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {/* DEC-009 confirmation: names the project and states permanence. */}
      <Dialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title={deleteTarget ? `Delete “${deleteTarget.name}”?` : 'Delete project?'}
        description={
          deleteTarget
            ? `“${deleteTarget.name}” and its saved design history will be permanently deleted. This cannot be undone.`
            : undefined
        }
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
          <Button variant="solid" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button variant="accent" isDisabled={deleting} onClick={() => void handleDelete()} data-testid="confirm-delete">
            {deleting ? 'Deleting…' : 'Delete permanently'}
          </Button>
        </div>
      </Dialog>
    </div>
  )
}
