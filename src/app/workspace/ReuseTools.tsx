import * as React from 'react'
import { newCommandId, newId, templates, type QuilStore } from '../../engine'
import {
  propsSchemas,
  resolveElement,
  type Page,
  type DesignElement,
  type ElementId,
  type PageId,
} from '../../core'
import { useWorkspace } from './controller'
import './manual.css'

export function PageCopy({ store, id, close }: { store: QuilStore; id: PageId; close: () => void }) {
  const ws = useWorkspace()
  const state = store.getState()
  const [draft, setDraft] = React.useState<{
    rev: number
    name: string
    template: boolean
    purpose: string
  }>()
  const [error, setError] = React.useState('')
  const source = state.pages.get(id)
  if (!source) return null
  const begin = (template: boolean) =>
    setDraft({ template, rev: state.rev, name: source.name + ' copy', purpose: '' })
  const submit = () => {
    if (!draft || ws.readOnly) return
    const pageId = newId('page') as PageId
    const result = store.dispatch({
      type: 'copy_design',
      sourcePageId: id,
      pageId,
      commandId: newCommandId('page-copy'),
      name: draft.name.trim(),
      baseRev: draft.rev,
      ...(draft.template ? { templatePurpose: draft.purpose.trim() } : {}),
    })
    if (!result.ok) {
      setError(result.error.message)
      return
    }
    close()
    ws.setSelectedId(null)
    ws.setActivePageId(pageId)
    ws.setMode('design')
  }
  return (
    <div className="quil-tools">
      {draft ? (
        <>
          <label>
            Page name
            <input value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          </label>
          {draft.template && (
            <label>
              Purpose
              <input
                value={draft.purpose}
                onChange={(e) => setDraft({ ...draft, purpose: e.target.value })}
              />
            </label>
          )}
          <button
            disabled={ws.readOnly || !draft.name.trim() || (draft.template && !draft.purpose.trim())}
            onClick={submit}
          >
            Create draft
          </button>
          <button onClick={close}>Cancel</button>
          {error && <small role="alert">{error}</small>}
        </>
      ) : (
        <>
          <button role="menuitem" disabled={ws.readOnly} onClick={() => begin(false)}>
            Duplicate page
          </button>
          {templates(state).some((t) => t.id === id) && (
            <button role="menuitem" disabled={ws.readOnly} onClick={() => begin(true)}>
              Use as template
            </button>
          )}
        </>
      )}
    </div>
  )
}
export function CopyTools({ store, node }: { store: QuilStore; node: DesignElement }) {
  const state = store.getState()
  const [destination, setDestination] = React.useState(node.pageId)
  const [message, setMessage] = React.useState('')
  const section = node.kind === 'section'
  function duplicate() {
    setMessage('')
    if (section) {
      const copy = {
        type: 'copy_design',
        sourcePageId: node.pageId,
        sectionId: node.id,
        pageId: destination,
        baseRev: state.rev,
        commandId: newCommandId('section-copy'),
      }
      let result = store.dispatch(copy)
      if (!result.ok && result.error.code === 'CONFLICT_NEEDS_CONFIRMATION') {
        if (!window.confirm(result.error.message + ' Keep the copied exceptions?')) return
        result = store.dispatch({ ...copy, confirmed: true })
      }
      setMessage(result.ok ? 'Copied to ' + state.pages.get(destination)?.name : result.error.message)
      return
    }
    const commands: unknown[] = []
    const seen = new Set<ElementId>()
    function collect(item: DesignElement, parentId: ElementId): boolean {
      if (seen.has(item.id) || seen.size >= 100 || item.kind === 'section') return false
      seen.add(item.id)
      const elementId = newId('el') as ElementId
      const resolved = resolveElement(state, item.id)
      if (!resolved.ok) return false
      commands.push({
        type: 'add_element',
        commandId: newCommandId('copy'),
        baseRev: state.rev,
        elementId,
        parentId,
        kind: item.kind,
        props: structuredClone(resolved.result.props),
      })
      return item.childIds.every((child) => {
        const next = state.nodes.get(child)
        return next?.parentId === item.id && collect(next, elementId)
      })
    }
    if (!node.parentId || !collect(node, node.parentId)) {
      setMessage('Cannot copy an invalid group or more than 100 elements.')
      return
    }
    const result = store.dispatch({ type: 'batch', commandId: newCommandId('duplicate'), commands })
    setMessage(result.ok ? 'Duplicated' : result.error.message)
  }
  return (
    <div className="quil-tools">
      {section && (
        <label>
          Destination
          <select value={destination} onChange={(e) => setDestination(e.target.value as PageId)}>
            {[...state.pages.values()].map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" data-testid="inspector-duplicate" onClick={duplicate}>
        {section ? 'Duplicate section' : 'Duplicate'}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  )
}

export function CollectionEditor({
  property,
  value,
  pages,
  commit,
}: {
  property: 'items' | 'fields'
  value: unknown
  pages: Page[]
  commit: (p: string, v: unknown) => boolean
}) {
  const links = property === 'items'
  const parsed = links
    ? propsSchemas.navigation.shape.items.safeParse(value)
    : propsSchemas.form.shape.fields.safeParse(value)
  if (!parsed.success) return <small role="alert">Invalid entries</small>
  const rows = parsed.data
  const options = links
    ? pages.map((p) => [p.id, p.name] as const)
    : ['text', 'email', 'password'].map((t) => [t, t] as const)
  return (
    <span className="quil-tools">
      {rows.map((entry, i) => {
        const update = (patch: object) =>
          commit(
            property,
            rows.map((item, index) => (index === i ? { ...item, ...patch } : item)),
          )
        return (
          <span key={i} className="quil-tools">
            <input
              aria-label={'Label ' + (i + 1)}
              defaultValue={entry.label}
              onBlur={(e) => {
                if (e.target.value !== entry.label && !update({ label: e.target.value }))
                  e.target.value = entry.label
              }}
            />
            <select
              aria-label={(links ? 'Destination ' : 'Field type ') + (i + 1)}
              value={'pageId' in entry ? entry.pageId : entry.type}
              onChange={(e) => update({ [links ? 'pageId' : 'type']: e.target.value })}
            >
              {options.map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <button
              type="button"
              aria-label={'Remove ' + entry.label}
              onClick={() =>
                commit(
                  property,
                  rows.filter((_, index) => index !== i),
                )
              }
            >
              ×
            </button>
          </span>
        )
      })}
      <button
        type="button"
        disabled={!options.length || rows.length >= 20}
        onClick={() =>
          commit(property, [
            ...rows,
            links ? { label: pages.at(0)?.name, pageId: pages.at(0)?.id } : { label: 'Name', type: 'text' },
          ])
        }
      >
        {links ? 'Add link' : 'Add field'}
      </button>
    </span>
  )
}
