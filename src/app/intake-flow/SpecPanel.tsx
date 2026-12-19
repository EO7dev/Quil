// src/app/intake-flow/SpecPanel.tsx
// SCR-004 Blueprint — the editable page blueprint (one engine, re-hosted).
//
// Centre 720px page document: page title, purpose, section rows (drag handle,
// role, purpose, disclosure, remove), element purpose + draft copy. A right
// column summarizes requirements and unresolved intake assumptions. Left page
// navigation lives in the workspace LeftNav (real page commands) — never
// duplicated here; the compact screen switcher below only switches the active
// page (it is also hosted in the intake SpecFlow).
//
// Every edit dispatches the existing edit_page_spec command (Zod-strict,
// atomic, undoable) with the dispatchOps/baseSpecVersion guard; nothing here
// mutates the spec directly. Approve is gated on validatePageSpec passing —
// the button is disabled with a stated reason, and the core rejects anyway.
// Per-frame status makes "what is generated and what is not" durable:
// pending → generating → needs-approval → approved, and spec-changed when the
// blueprint is edited underneath an approved frame (edit_page_spec flags it;
// the old frame stays until a replacement is approved — never deleted).

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { Link } from 'react-router-dom'
import {
  assessSpecQuality,
  emphasisLevels,
  layoutArchetypes,
  sectionRoles,
  validatePageSpec,
  type PageId,
  type SpecSection,
} from '../../core'
import { getSlotDef } from '../../core/intake-schema'
import type { SpecOp } from '../../core/spec-ops'
import {
  buildPageSpecFromSuggestion, resolveIntakeProvider,
  insertableKinds as elementKindsInsert,
  newCommandId,
  type QuilStore,
} from '../../engine'
import { providerMessage } from '../workspace/provider-message'
import { describeApplyError } from '../workspace/apply-messages'
import { useMediaQuery } from '../workspace/controller'
import { Button } from '../../ui/primitives/Button'
import {
  ChevronDown,
  ChevronRight,
  GripVertical,
  TriangleAlert,
  Trash2,
} from 'lucide-react'

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  generating: 'Generating',
  'needs-approval': 'Needs approval',
  approved: 'Approved',
  'spec-changed': 'Spec changed',
}

// S3: solid semantic tokens only; --text-muted is banned for text.
const STATUS_COLOR: Record<string, string> = {
  pending: 'var(--text-secondary)',
  generating: 'var(--accent)',
  'needs-approval': 'var(--warning)',
  approved: 'var(--success)',
  'spec-changed': 'var(--warning)',
}

/** Insertable element kinds — mirrors the element-kind allowlist in core. */

const FRAME_LABEL: Record<string, string> = {
  header: 'Header',
  hero: 'Hero',
  features: 'Features',
  benefits: 'Benefits',
  'how-it-works': 'How it works',
  'social-proof': 'Social proof',
  pricing: 'Pricing',
  faq: 'FAQ',
  cta: 'Call to action',
  gallery: 'Gallery',
  team: 'Team',
  contact: 'Contact',
  content: 'Content',
  footer: 'Footer',
  custom: 'Custom',
}

/** A validatePageSpec message → which section row it belongs to + the fix. */
function fieldErrorForRow(message: string, sectionKey: string, role: string): string | null {
  const named = message.match(/Section '([^']+)'/)
  if (message.startsWith('at most one')) {
    const roleNamed = message.match(/'([a-z-]+)' section/)
    if (roleNamed && roleNamed[1] !== role) return null
    const fix =
      message.includes('header') ? 'Keep one header and move it to the top; change the others to a different role.'
      : message.includes('footer') ? 'Keep one footer and move it to the bottom; change the others to a different role.'
      : 'Keep at most one section with this role; change the extras to a different role.'
    return `${message}. Fix: ${fix}`
  }
  if (named && named[1] !== sectionKey) return null
  if (!named && !message.includes(`'${sectionKey}'`)) return null
  let fix = 'Adjust this section to satisfy the rule.'
  if (message.includes('is not the first section')) fix = 'Fix: move the header to the top (drag its handle or press Alt+ArrowUp on the row).'
  else if (message.includes('is not the last section')) fix = 'Fix: move the footer to the bottom (drag its handle or press Alt+ArrowDown on the row).'
  else if (message.includes("role 'custom' but no roleLabel")) fix = 'Fix: give this custom section a role label.'
  else if (message.includes('duplicate')) fix = 'Fix: rename one of the duplicates so every key is unique.'
  return `${message}. ${fix}`
}

export function SpecPanel({
  store,
  pageId,
  onPageChange,
  onApproved,
}: {
  store: QuilStore
  pageId: PageId | null
  onPageChange: (id: PageId) => void
  onApproved: () => void
}): React.ReactElement {
  const revKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => {
      const spec = s.pageSpecs.get(pageId as PageId)
      return `${s.pages.size}:${spec?.version ?? 0}:${spec?.status ?? ''}:${spec?.sections.map((x) => x.status).join(',') ?? ''}:${s.rev}`
    }, cb),
    () => {
      const s = store.getState()
      const spec = s.pageSpecs.get(pageId as PageId)
      return `${s.pages.size}:${spec?.version ?? 0}:${spec?.status ?? ''}:${spec?.sections.map((x) => x.status).join(',') ?? ''}:${s.rev}`
    }
  )
  void revKey // forces re-render when the slice changes
  const wide = useMediaQuery('(min-width: 1100px)')
  const [editing, setEditing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const dragKey = React.useRef<string | null>(null)

  const pages = [...store.getState().pages.values()]
  const state = store.getState()
  const spec = pageId ? state.pageSpecs.get(pageId) : undefined
  const page = pageId ? state.pages.get(pageId) : undefined
  const quality = React.useMemo(() => (spec ? assessSpecQuality(spec) : []), [spec])
  const validationErrors = React.useMemo(() => (spec ? validatePageSpec(spec) : []), [spec])
  const approveBlocked = validationErrors.length > 0

  // Real skeleton coverage: spec sections whose section node exists on the page.
  const instantiated = React.useMemo(() => {
    if (!spec || !page) return 0
    return spec.sections.filter((s) => page.sectionIds.includes(`sec-${spec.pageId}-${s.key}` as never)).length
    // revKey in the deps keeps this in sync with page.sectionIds mutations.
  }, [spec, revKey])

  // Stale-candidate surface (real signals only): proposed candidates plus any
  // spec-changed frame means previously generated content may be stale.
  const proposedCandidates = state.candidateTrail.filter((c) => c.outcome === 'proposed').length
  const hasSpecChanged = spec?.sections.some((s) => s.status === 'spec-changed') ?? false

  const dispatchOps = (ops: SpecOp[]): void => {
    if (!pageId || !spec) return
    setError(null)
    const applied = store.dispatch({
      type: 'edit_page_spec',
      commandId: newCommandId('edit-spec') as never,
      baseRev: store.getState().rev,
      pageId,
      baseSpecVersion: spec.version,
      ops,
    })
    if (!applied.ok) setError(applied.error.code + ' · ' + describeApplyError(applied.error))
  }

  const request = React.useRef<AbortController | null>(null)
  const [busy, setBusy] = React.useState(false)
  React.useEffect(() => {
    setBusy(false)
    setError(null)
    return () => {
      request.current?.abort()
      request.current = null
    }
  }, [pageId])

  const suggest = async (): Promise<void> => {
    if (!page || !pageId || request.current) return
    const provider = resolveIntakeProvider()
    if (!provider) { setError('Connect a model in Settings to suggest a blueprint.'); return }
    const controller = new AbortController()
    request.current = controller
    setError(null)
    setBusy(true)
    const timer = setTimeout(() => {
      if (request.current !== controller) return
      request.current = null
      controller.abort()
      setBusy(false)
      setError('Blueprint generation timed out. Check your provider and retry.')
    }, 45_000)
    try {
      const answers = Object.fromEntries([...state.intake].filter(([, slot]) => slot.value !== undefined)
        .map(([k, slot]) => [k, typeof slot.value === 'string' ? slot.value : JSON.stringify(slot.value)]))
      const suggested = await provider.generatePageSpec({ brief: state.brief ? state.brief : (state.turnRecords[0]?.userText ?? ''),
        pageName: page.name, answers }, controller.signal)
      controller.signal.throwIfAborted()
      if (store.getState().rev !== state.rev) { setError('Project changed. Try again.'); return }
      const result = buildPageSpecFromSuggestion({ suggested, pageName: page.name, pageId, intakeRev: state.intakeRev })
      if (!result.ok) { setError('Blueprint validation failed. Try again.'); return }
      const applied = store.dispatch({ type: 'set_page_spec', commandId: newCommandId('spec'),
        baseRev: state.rev, pageId, spec: result.spec })
      if (!applied.ok) setError(applied.error.code + ' · ' + describeApplyError(applied.error))
    } catch (error) {
      if (controller === request.current) setError(providerMessage(error))
    } finally {
      clearTimeout(timer)
      if (controller === request.current) {
        setBusy(false)
        request.current = null
      }
    }
  }

  const moveSection = (key: string, direction: 'up' | 'down'): void => {
    if (!spec) return
    const idx = spec.sections.findIndex((s) => s.key === key)
    if (idx === -1) return
    if (direction === 'up' && idx === 0) return
    if (direction === 'down' && idx === spec.sections.length - 1) return
    // Op semantics: place the moved section directly AFTER afterKey
    // (null = top, own key = end). One position down = "after the section
    // two ahead" (or the end); one up = "after two behind" (or the top).
    const afterKey =
      direction === 'down'
        ? (idx + 2 < spec.sections.length ? spec.sections[idx + 2]!.key : key)
        : (idx >= 2 ? spec.sections[idx - 2]!.key : null)
    dispatchOps([{ op: 'move_section', key, afterKey: afterKey as never }])
  }

  const instantiateSkeleton = (): void => {
    if (!pageId) return
    setError(null)
    const applied = store.dispatch({
      type: 'instantiate_spec_skeleton',
      commandId: newCommandId('skeleton') as never,
      baseRev: store.getState().rev,
      pageId,
    })
    if (!applied.ok) setError(applied.error.code + ' · ' + describeApplyError(applied.error))
  }

  const approve = (): void => {
    if (!pageId || !spec || approveBlocked) return
    setError(null)
    const applied = store.dispatch({
      type: 'approve_page_spec',
      commandId: newCommandId('approve-spec') as never,
      baseRev: store.getState().rev,
      pageId,
      baseSpecVersion: spec.version,
    })
    if (!applied.ok) {
      setError(applied.error.code + ' · ' + describeApplyError(applied.error))
      return
    }
    onApproved()
  }

  const coverage = spec ? `${spec.sections.filter((s) => s.status === 'approved').length}/${spec.sections.length} frames` : ''

  // Unresolved intake assumptions (project scope) — real inferred slots only.
  const inferred = [...state.intake.entries()]
    .filter(([, v]) => v.basis === 'inferred' && v.value !== undefined && v.value !== '')
    .map(([k]) => getSlotDef(k)?.label ?? k)

  return (
    <div
      data-testid="spec-panel"
      style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-5)', padding: 'var(--space-4)', overflowY: 'auto', minHeight: 0, alignItems: 'flex-start', justifyContent: 'center' }}
    >
      {/* Centre document — 720px max. */}
      <main style={{ width: 720, maxWidth: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {/* Screen switcher (active-page selection only; structural page edits
            live in the left navigation via real page commands). */}
        <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
          {pages.map((page) => (
            <button
              key={page.id}
              data-testid={`spec-screen-${page.id}`}
              onClick={() => onPageChange(page.id)}
              aria-pressed={page.id === pageId}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-2)',
                background: page.id === pageId ? 'var(--accent)' : 'var(--elevated)',
                color: page.id === pageId ? 'var(--accent-on-accent)' : 'var(--text)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--type-data)',
                cursor: 'pointer',
              }}
            >
              {page.name}
            </button>
          ))}
        </div>

        <header style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'var(--font-mono)' }}>
            Blueprint
          </span>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <span data-testid="blueprint-page-title" style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', color: 'var(--text)' }}>
              {page?.name ?? 'Blueprint'}
            </span>
            {spec && (
              <>
                <span
                  data-testid="spec-status-badge"
                  style={{
                    fontSize: 'var(--type-data)',
                    fontFamily: 'var(--font-sans)',
                    fontWeight: 'var(--weight-heading)',
                    padding: '0 var(--space-2)',
                    borderRadius: 'var(--radius-control)',
                    border: 'var(--border-width) solid var(--border)',
                    background: spec.status === 'approved' ? 'var(--accent-soft)' : 'var(--elevated)',
                    color: 'var(--text)',
                  }}
                >
                  {spec.status === 'approved' ? 'Approved' : 'Draft'}
                </span>
                <span data-testid="spec-version" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                  v{spec.version}
                </span>
              </>
            )}
            {coverage && (
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
                {coverage}
              </span>
            )}
          </div>
          {spec && <span style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)' }}>{spec.purpose}</span>}
        </header>

        {error && (
          <div data-testid="spec-panel-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', fontSize: 'var(--type-data)', borderRadius: 'var(--radius-control)' }}>
            {error}{spec && <>. Remedy: press Done editing and retry — the edit re-bases on the current spec version (v{spec.version}).</>}
          </div>
        )}

        {!spec && (
          <div data-testid="spec-empty" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)', padding: 'var(--space-4)', border: 'var(--border-width) dashed var(--border)', borderRadius: 'var(--radius-control)' }}>
            <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)' }}>No blueprint for this page yet.</span>
            <span style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)' }}>
              Use your accepted intake answers to generate this page’s blueprint.
            </span>
            <div>
              <Button data-testid="spec-generate" variant="accent" disabled={!page || busy} onClick={() => { void suggest() }}>
                {busy ? 'Generating…' : 'Suggest blueprint'}
              </Button>
              <Link
                to="/new"
                data-testid="spec-empty-discovery"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-1)', minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-3)', background: 'var(--accent)', color: 'var(--accent-on-accent)', borderRadius: 'var(--radius-control)', textDecoration: 'none', fontSize: 'var(--type-control)', fontWeight: 'var(--weight-control)' }}
              >
                Open Discovery
              </Link>
            </div>
          </div>
        )}

        {spec && (
          <>
            <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => setEditing(!editing)}
                data-testid="spec-edit-toggle"
                style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', background: editing ? 'var(--elevated)' : 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer', minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-3)' }}
              >
                {editing ? 'Done editing' : 'Edit spec'}
              </button>
              <Button variant="secondary" data-testid="spec-skeleton" onClick={instantiateSkeleton} disabled={!page}>
                Instantiate skeleton
              </Button>
              <Button variant="accent" data-testid="spec-approve" onClick={approve} disabled={approveBlocked} title={approveBlocked ? 'Blocked: the blueprint has structural errors (see the highlighted rows)' : undefined}>
                Approve blueprint
              </Button>
              {approveBlocked && (
                <span data-testid="spec-approve-reason" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                  Blocked: {validationErrors.length} structural {validationErrors.length === 1 ? 'error' : 'errors'} — fix the highlighted rows first.
                </span>
              )}
            </div>

            {instantiated > 0 && (
              <span data-testid="spec-coverage-nodes" style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                Skeleton: {instantiated} of {spec.sections.length} sections instantiated on the canvas
              </span>
            )}

            {hasSpecChanged && (
              <div data-testid="spec-stale-candidates" role="status" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--warning)', borderRadius: 'var(--radius-control)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)' }}>
                  The blueprint changed after approval. {proposedCandidates > 0 ? `${proposedCandidates} proposed candidate${proposedCandidates === 1 ? '' : 's'} may be stale — ` : ''}Review them before approving; nothing on the canvas was deleted.
                </span>
              </div>
            )}

            {quality.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                {quality.map((issue) => (
                  <span key={`${issue.rule}-${issue.target}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                    <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
                    {issue.message} (advisory)
                  </span>
                ))}
              </div>
            )}

            {spec.sections.map((section, index) => (
              <FrameRow
                key={section.key}
                section={section}
                editing={editing}
                index={index}
                total={spec.sections.length}
                onEdit={(ops) => dispatchOps(ops)}
                onMove={(dir) => moveSection(section.key, dir)}
                fieldError={validationErrors.map((m) => fieldErrorForRow(m, section.key, section.role)).find((x) => x !== null) ?? null}
                onDragStart={() => { dragKey.current = section.key }}
                onDropOn={() => {
                  if (dragKey.current && dragKey.current !== section.key) {
                    dispatchOps([{ op: 'move_section', key: dragKey.current, afterKey: section.key as never }])
                  }
                  dragKey.current = null
                }}
              />
            ))}

            {editing && (
              <AddFrame
                onAdd={(key, role, purpose) =>
                  dispatchOps([
                    {
                      op: 'add_section',
                      afterKey: spec.sections[spec.sections.length - 1]?.key ?? null,
                      section: {
                        key,
                        role,
                        purpose,
                        goal: purpose,
                        layout: 'stack',
                        emphasis: 'primary',
                        // A section must carry at least one element (the op schema
                        // enforces min(1), and an element-less frame is meaningless
                        // on the canvas), so seed it with a starter heading the
                        // user can edit or replace.
                        elements: [{ key: `${key}-title`, kind: 'heading', purpose, required: true }],
                      },
                    } as unknown as SpecOp,
                  ])
                }
              />
            )}
          </>
        )}
      </main>

      {/* Right column — requirements + unresolved assumptions. Hidden below
          1100px so the 720px document stays usable; requirements are derived
          from the real spec, assumptions from real inferred intake slots. */}
      {wide && (
        <aside data-testid="blueprint-requirements" style={{ width: 300, maxWidth: '100%', flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
          <div style={{ border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', background: 'var(--panel)', padding: 'var(--space-3)' }}>
            <p style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)' }}>Requirements</p>
            {spec ? (
              spec.sections.map((s) => {
                const label = s.role === 'custom' && s.roleLabel ? s.roleLabel : FRAME_LABEL[s.role] ?? s.role
                const requiredCount = s.elements.filter((e) => e.required).length
                return (
                  <div key={s.key} style={{ padding: 'var(--space-1) 0' }}>
                    <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>{label}</span>
                    <span style={{ display: 'block', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                      {s.purpose}{requiredCount > 0 ? ` — ${requiredCount} required element${requiredCount === 1 ? '' : 's'}` : ''}
                    </span>
                  </div>
                )
              })
            ) : (
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>No blueprint yet — requirements appear once a spec exists.</span>
            )}
          </div>
          <div data-testid="blueprint-assumptions" style={{ border: 'var(--border-width) dashed var(--border)', borderRadius: 'var(--radius-control)', background: 'var(--panel)', padding: 'var(--space-3)' }}>
            <p style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)' }}>Inferred assumptions — not confirmed</p>
            {inferred.length > 0 ? (
              inferred.map((label) => (
                <div key={label} style={{ padding: 'var(--space-1) 0', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>{label}</div>
              ))
            ) : (
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>No unresolved intake assumptions.</span>
            )}
          </div>
        </aside>
      )}
    </div>
  )
}

function FrameRow({
  section,
  editing,
  index,
  total,
  onEdit,
  onMove,
  fieldError,
  onDragStart,
  onDropOn,
}: {
  section: SpecSection
  editing: boolean
  index: number
  total: number
  onEdit: (ops: SpecOp[]) => void
  onMove: (dir: 'up' | 'down') => void
  fieldError: string | null
  onDragStart: () => void
  onDropOn: () => void
}): React.ReactElement {
  const [purpose, setPurpose] = React.useState(section.purpose)
  React.useEffect(() => setPurpose(section.purpose), [section.purpose])
  const [open, setOpen] = React.useState(false)

  const label = section.role === 'custom' && section.roleLabel ? section.roleLabel : FRAME_LABEL[section.role] ?? section.role
  const elementKinds = section.elements.map((el) => el.kind)
  const kindSummary = elementKinds.length > 0 ? elementKinds.join(', ') : 'empty'

  return (
    <div
      data-testid={`spec-frame-${section.key}`}
      tabIndex={0}
      aria-label={`${label} section, ${STATUS_LABEL[section.status] ?? section.status}. Press Alt with Arrow keys to move.`}
      onKeyDown={(e) => {
        if (e.altKey && e.key === 'ArrowDown') {
          e.preventDefault()
          onMove('down')
        } else if (e.altKey && e.key === 'ArrowUp') {
          e.preventDefault()
          onMove('up')
        }
      }}
      onDragOver={(e) => {
        if (editing) e.preventDefault()
      }}
      onDrop={(e) => {
        e.preventDefault()
        onDropOn()
      }}
      style={{
        border: 'var(--border-width) solid var(--border)',
        borderRadius: 'var(--radius-control)',
        background: 'var(--panel)',
        padding: 'var(--space-2) var(--space-3)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-1)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        {editing && (
          <span
            role="button"
            aria-label={`Drag handle for ${label}. Keyboard: focus the row and press Alt+ArrowUp or Alt+ArrowDown.`}
            data-testid={`spec-drag-${section.key}`}
            draggable
            onDragStart={onDragStart}
            title="Drag to move this section, or focus the row and press Alt+ArrowUp/ArrowDown"
            style={{ display: 'flex', cursor: 'grab', color: 'var(--text-secondary)' }}
          >
            <GripVertical size={14} strokeWidth={1.75} aria-hidden="true" />
          </span>
        )}
        <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>{label}</span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
          {section.elements.length} · {kindSummary}
        </span>
        <button
          type="button"
          data-testid={`spec-disclose-${section.key}`}
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label={`${open ? 'Collapse' : 'Expand'} elements of ${label}`}
          title={open ? 'Collapse elements' : 'Expand elements'}
          style={{ display: 'flex', alignItems: 'center', background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', minHeight: 'var(--hit-area)', padding: '0 var(--space-1)' }}
        >
          {open ? <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" /> : <ChevronRight size={14} strokeWidth={1.75} aria-hidden="true" />}
        </button>
        <span style={{ marginLeft: 'auto', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: STATUS_COLOR[section.status] ?? 'var(--text-secondary)' }}>
          {STATUS_LABEL[section.status] ?? section.status}
        </span>
      </div>

      {!editing && <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>{section.purpose}</span>}

      {fieldError && (
        <span data-testid={`spec-field-error-${section.key}`} style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-1)', fontSize: 'var(--type-data)', color: 'var(--danger)' }}>
          <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />
          {fieldError}
        </span>
      )}

      {open && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', paddingLeft: 'var(--space-4)' }}>
          {section.elements.map((element) => (
            <div key={element.key} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{element.kind}</span>
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', flex: 1 }}>{element.purpose}</span>
                {editing && (
                  <>
                    <MiniButton
                      label={element.required ? 'required' : 'optional'}
                      onClick={() => onEdit([{ op: 'update_element', sectionKey: section.key, key: element.key, patch: { required: !element.required } }])}
                      testId={`spec-required-${section.key}-${element.key}`}
                    />
                    <MiniButton label={<Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />} onClick={() => onEdit([{ op: 'remove_element', sectionKey: section.key, key: element.key }])} testId={`spec-remove-el-${section.key}-${element.key}`} title="Remove this element" />
                  </>
                )}
              </div>
              {element.draftCopy && (
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontStyle: 'italic' }}>Draft copy: “{element.draftCopy}”</span>
              )}
            </div>
          ))}
          {editing && (
            <AddElement
              sectionKey={section.key}
              onAdd={(element) => onEdit([{ op: 'add_element', sectionKey: section.key, afterKey: null, element } as unknown as SpecOp])}
            />
          )}
        </div>
      )}

      {editing && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
          <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
            <input
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              onBlur={() => {
                if (purpose !== section.purpose) {
                  onEdit([{ op: 'update_section', key: section.key, patch: { purpose } }])
                }
              }}
              aria-label={`Purpose of ${label}`}
              style={{ flex: 1, minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
            />
            <select
              value={section.layout ?? ''}
              onChange={(e) => onEdit([{ op: 'update_section', key: section.key, patch: { layout: e.target.value } }])}
              aria-label={`Layout of ${label}`}
              style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
            >
              <option value="">no layout</option>
              {layoutArchetypes.map((layout) => (
                <option key={layout} value={layout}>
                  {layout}
                </option>
              ))}
            </select>
            <select
              value={section.emphasis ?? ''}
              onChange={(e) => onEdit([{ op: 'update_section', key: section.key, patch: { emphasis: e.target.value } }])}
              aria-label={`Emphasis of ${label}`}
              style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
            >
              <option value="">no emphasis</option>
              {emphasisLevels.map((emphasis) => (
                <option key={emphasis} value={emphasis}>
                  {emphasis}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
            <MiniButton
              label="↑"
              disabled={index === 0}
              onClick={() => onMove('up')}
              testId={`spec-move-top-${section.key}`}
              title={index === 0 ? 'Already the first section' : 'Move this section up (same as Alt+ArrowUp on the focused row)'}
            />
            <MiniButton
              label="↓"
              disabled={index === total - 1}
              onClick={() => onMove('down')}
              testId={`spec-move-down-${section.key}`}
              title={index === total - 1 ? 'Already the last section' : 'Move this section down (same as Alt+ArrowDown on the focused row)'}
            />
            <MiniButton label={open ? 'Hide elements' : 'Elements'} onClick={() => setOpen(!open)} testId={`spec-elements-${section.key}`} />
            <MiniButton label={<Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />} onClick={() => onEdit([{ op: 'remove_section', key: section.key }])} testId={`spec-remove-${section.key}`} title="Remove this section" />
          </div>
        </div>
      )}
    </div>
  )
}

function MiniButton({ label, onClick, disabled, testId, title }: { label: React.ReactNode; onClick: () => void; disabled?: boolean; testId: string; title?: string }): React.ReactElement {
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      title={title}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 'var(--space-1)',
        minHeight: 'var(--hit-area-standard)',
        padding: '0 var(--space-2)',
        background: 'var(--elevated)',
        border: disabled ? '1px dashed var(--border)' : 'var(--border-width) solid var(--border)',
        borderRadius: 'var(--radius-control)',
        color: 'var(--text-secondary)',
        fontFamily: 'var(--font-mono)',
        fontSize: 'var(--type-data)',
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {label}
    </button>
  )
}

function AddFrame({ onAdd }: { onAdd: (key: string, role: (typeof sectionRoles)[number], purpose: string) => void }): React.ReactElement {
  const [key, setKey] = React.useState('')
  const [role, setRole] = React.useState<(typeof sectionRoles)[number]>('content')
  const [purpose, setPurpose] = React.useState('')

  const valid = /^[a-z][a-z0-9-]{0,31}$/.test(key.trim()) && purpose.trim().length > 0

  return (
    <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
      <input
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="frame-key"
        aria-label="New frame key"
        style={{ width: 120, minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-mono)', fontSize: 'var(--type-data)' }}
      />
      <select
        value={role}
        onChange={(e) => setRole(e.target.value as (typeof sectionRoles)[number])}
        aria-label="New frame role"
        style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
      >
        {sectionRoles.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
      <input
        value={purpose}
        onChange={(e) => setPurpose(e.target.value)}
        placeholder="What is this frame for?"
        aria-label="New frame purpose"
        style={{ flex: 1, minWidth: 140, minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
      />
      <MiniButton label="Add frame" disabled={!valid} onClick={() => { onAdd(key.trim(), role, purpose.trim()); setKey(''); setPurpose('') }} testId="spec-add-frame" title={valid ? 'Add this frame' : 'A lowercase frame key and a purpose are required'} />
    </div>
  )
}

function AddElement({
  sectionKey,
  onAdd,
}: {
  sectionKey: string
  onAdd: (element: { key: string; kind: (typeof elementKindsInsert)[number]; purpose: string; required: boolean }) => void
}): React.ReactElement {
  const [kind, setKind] = React.useState<(typeof elementKindsInsert)[number]>('text')
  const [key, setKey] = React.useState('')
  const [purpose, setPurpose] = React.useState('')

  const valid = /^[a-z][a-z0-9-]{0,31}$/.test(key.trim()) && purpose.trim().length > 0

  return (
    <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
      <select
        aria-label={`New element type in ${sectionKey}`}
        value={kind}
        onChange={(e) => {
          const selected = elementKindsInsert.find((option) => option === e.target.value)
          if (selected) setKind(selected)
        }}
        style={{ background: 'var(--elevated)', color: 'var(--text)', minHeight: 'var(--hit-area-standard)' }}
      >
        {elementKindsInsert.map((option) => <option key={option}>{option}</option>)}
      </select>
      <input
        value={key}
        onChange={(e) => setKey(e.target.value)}
        placeholder="element-key"
        aria-label={`New element key in ${sectionKey}`}
        style={{ width: 120, minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-mono)', fontSize: 'var(--type-data)' }}
      />
      <input
        value={purpose}
        onChange={(e) => setPurpose(e.target.value)}
        placeholder="What is it for?"
        aria-label={`New element purpose in ${sectionKey}`}
        style={{ flex: 1, minWidth: 140, minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
      />
      <MiniButton
        label="Add element"
        disabled={!valid}
        onClick={() => {
          onAdd({ key: key.trim(), kind, purpose: purpose.trim(), required: false })
          setKey('')
          setPurpose('')
        }}
        testId={`spec-add-element-${sectionKey}`}
        title={valid ? 'Add this element' : 'A lowercase element key and a purpose are required'}
      />
    </div>
  )
}
