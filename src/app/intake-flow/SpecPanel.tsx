// src/app/intake-flow/SpecPanel.tsx
// Spec tab (Region B) — the editable page blueprint.
//
// One plain-language row per frame requirement (role, element counts, status
// chip) — never raw JSON. Coverage total ("3/5 frames"), a screen switcher,
// and [Edit spec] which swaps rows to inline editors. Every edit dispatches
// the existing edit_page_spec command (Zod-strict, atomic, undoable) and goes
// through the store; nothing here mutates the spec directly.
//
// Per-frame status makes "what is generated and what is not" durable:
// pending → generating → needs-approval → approved, and spec-changed when the
// blueprint is edited underneath an approved frame (edit_page_spec flags it;
// the old frame stays until a replacement is approved).

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import {
  assessSpecQuality,
  emphasisLevels,
  layoutArchetypes,
  sectionRoles,
  type PageId,
  type SpecSection,
} from '../../core'
import type { SpecOp } from '../../core/spec-ops'
import type { QuilStore } from '../store'
import { newCommandId } from '../command-id'
import { Button } from '../../ui/primitives/Button'

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  generating: 'Generating',
  'needs-approval': 'Needs approval',
  approved: 'Approved',
  'spec-changed': 'Spec changed',
}

const STATUS_COLOR: Record<string, string> = {
  pending: 'var(--text-muted)',
  generating: 'var(--accent)',
  'needs-approval': 'var(--warning)',
  approved: 'var(--success)',
  'spec-changed': 'var(--warning)',
}

/** Insertable element kinds — mirrors the element-kind allowlist in core. */
const elementKindsInsert = ['heading', 'text', 'image', 'button', 'card', 'navigation', 'form'] as const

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
      return `${s.pages.size}:${spec?.version ?? 0}`
    }, cb),
    () => {
      const spec = store.getState().pageSpecs.get(pageId as PageId)
      return `${store.getState().pages.size}:${spec?.version ?? 0}`
    }
  )
  void revKey // forces re-render when slice changes
  const [editing, setEditing] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const pages = [...store.getState().pages.values()]
  const spec = pageId ? store.getState().pageSpecs.get(pageId) : undefined
  const quality = React.useMemo(() => (spec ? assessSpecQuality(spec) : []), [spec])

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
    if (!applied.ok) setError(applied.error.message)
  }

  const approve = (): void => {
    if (!pageId || !spec) return
    setError(null)
    const applied = store.dispatch({
      type: 'approve_page_spec',
      commandId: newCommandId('approve-spec') as never,
      baseRev: store.getState().rev,
      pageId,
      baseSpecVersion: spec.version,
    })
    if (!applied.ok) {
      setError(applied.error.message)
      return
    }
    onApproved()
  }

  const coverage = spec ? `${spec.sections.filter((s) => s.status === 'approved').length}/${spec.sections.length} frames` : ''

  return (
    <div data-testid="spec-panel" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', padding: 'var(--space-3)', overflowY: 'auto', minHeight: 0 }}>
      {/* Screen switcher */}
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

      <header style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-label)', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-label)', fontFamily: 'var(--font-mono)' }}>
          Blueprint
        </span>
        {coverage && (
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }} aria-live="polite">
            {coverage}
          </span>
        )}
      </header>

      {error && (
        <div data-testid="spec-panel-error" role="alert" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', fontSize: 'var(--type-data)', borderRadius: 'var(--radius-control)' }}>
          {error}
        </div>
      )}

      {!spec && (
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)' }}>
          No blueprint for this screen yet. The Generate tab proposes one from the page questions.
        </p>
      )}

      {spec && (
        <>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            {editing ? (
              <Button variant="accent" data-testid="spec-edit-toggle" onClick={() => setEditing(!editing)}>
                Done editing
              </Button>
            ) : (
              // A real button, not <a href="#">: it is an in-page action, and
              // a link gives no button role/semantics for keyboard or screen
              // reader users (and href="#" scrolls to top when mishandled).
              <button
                type="button"
                onClick={() => setEditing(!editing)}
                data-testid="spec-edit-toggle"
                style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', background: 'transparent', border: 'none', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer', minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-3)' }}
              >
                Edit spec
              </button>
            )}
            <Button variant="accent" data-testid="spec-approve" onClick={approve}>
              Approve blueprint
            </Button>
          </div>

          {quality.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {quality.map((issue) => (
                <span key={`${issue.rule}-${issue.target}`} style={{ fontSize: 'var(--type-data)', color: 'var(--warning)' }}>
                  ⚠ {issue.message}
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
                  },
                ])
              }
            />
          )}
        </>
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
}: {
  section: SpecSection
  editing: boolean
  index: number
  total: number
  onEdit: (ops: SpecOp[]) => void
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
        <span style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>{label}</span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          {section.elements.length} · {kindSummary}
        </span>
        <span style={{ marginLeft: 'auto', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: STATUS_COLOR[section.status] ?? 'var(--text-muted)' }}>
          {STATUS_LABEL[section.status] ?? section.status}
        </span>
      </div>

      {!editing && <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>{section.purpose}</span>}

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
            <MiniButton label="↑" disabled={index === 0} onClick={() => onEdit([{ op: 'move_section', key: section.key, afterKey: null }])} testId={`spec-move-top-${section.key}`} />
            <MiniButton label="↓" disabled={index === total - 1} onClick={() => onEdit([{ op: 'move_section', key: section.key, afterKey: section.key }])} testId={`spec-move-down-${section.key}`} />
            <MiniButton label="Elements" onClick={() => setOpen(!open)} testId={`spec-elements-${section.key}`} />
            <MiniButton label="✕" onClick={() => onEdit([{ op: 'remove_section', key: section.key }])} testId={`spec-remove-${section.key}`} />
          </div>

          {open && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {section.elements.map((element) => (
                <div key={element.key} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <span style={{ fontSize: 'var(--type-data)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{element.kind}</span>
                  <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', flex: 1 }}>{element.purpose}</span>
                  <MiniButton
                    label={element.required ? 'required' : 'optional'}
                    onClick={() => onEdit([{ op: 'update_element', sectionKey: section.key, key: element.key, patch: { required: !element.required } }])}
                    testId={`spec-required-${section.key}-${element.key}`}
                  />
                  <MiniButton label="✕" onClick={() => onEdit([{ op: 'remove_element', sectionKey: section.key, key: element.key }])} testId={`spec-remove-el-${section.key}-${element.key}`} />
                </div>
              ))}
              <AddElement
                sectionKey={section.key}
                onAdd={(element) => onEdit([{ op: 'add_element', sectionKey: section.key, afterKey: null, element }])}
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function MiniButton({ label, onClick, disabled, testId }: { label: string; onClick: () => void; disabled?: boolean; testId: string }): React.ReactElement {
  return (
    <button
      data-testid={testId}
      onClick={onClick}
      disabled={disabled}
      style={{
        minHeight: 'var(--hit-area-standard)',
        padding: '0 var(--space-2)',
        background: 'var(--elevated)',
        border: 'var(--border-width) solid var(--border)',
        borderRadius: 'var(--radius-control)',
        color: disabled ? 'var(--text-muted)' : 'var(--text)',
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
      <MiniButton label="Add frame" disabled={!valid} onClick={() => { onAdd(key.trim(), role, purpose.trim()); setKey(''); setPurpose('') }} testId="spec-add-frame" />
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
  const [key, setKey] = React.useState('')
  const [purpose, setPurpose] = React.useState('')

  const valid = /^[a-z][a-z0-9-]{0,31}$/.test(key.trim()) && purpose.trim().length > 0

  return (
    <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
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
        style={{ flex: 1, minHeight: 'var(--hit-area-standard)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-2)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-data)' }}
      />
      <MiniButton
        label="Add element"
        disabled={!valid}
        onClick={() => {
          onAdd({ key: key.trim(), kind: 'text', purpose: purpose.trim(), required: false })
          setKey('')
          setPurpose('')
        }}
        testId={`spec-add-element-${sectionKey}`}
      />
    </div>
  )
}
