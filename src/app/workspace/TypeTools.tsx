import * as React from 'react'
import {
  typography,
  typographyConflicts,
  newCommandId,
  type QuilStore,
  type TypographyEdit,
} from '../../engine'
import type { DesignElement } from '../../core'
import { catalogue, projectFont, fontFact } from '../../core/project-font'
import './manual.css'

export type Highlight = { start: number; end: number; rev: number; id: string }
const scopes = ['instance', 'page', 'global'] as const
export function TypeTools({
  store,
  node,
  highlight,
  clear,
}: {
  store: QuilStore
  node: DesignElement
  highlight?: Highlight
  clear: () => void
}) {
  const state = store.getState()
  const [scope, setScope] = React.useState<TypographyEdit['scope']>('instance')
  const [message, setMessage] = React.useState('')
  const [pending, setPending] = React.useState<{ cmd: TypographyEdit; reason: string }>()
  const range = highlight ? { start: highlight.start, end: highlight.end } : undefined
  const target = range ? 'instance' : scope
  let read: ReturnType<typeof typography>
  try {
    read = typography(state, node.id, range)
  } catch {
    return (
      <div role="alert">
        Cannot style this selection. Select complete characters.{' '}
        <button onClick={clear}>Clear selection</button>
      </div>
    )
  }
  const common = (key: string) =>
    read.mixed.includes(key as TypographyEdit['property']) ? undefined : read.runs.at(0)?.values[key]
  const family = common('fontFamily')
  const weights = [400, 500, 600, 700, 800].filter((weight) =>
    read.runs.every((run) => {
      const font = read.catalogue.find((f) => f.name === run.values.fontFamily)
      return !font || font.weights.includes(weight)
    }),
  )
  function send(cmd: TypographyEdit) {
    const result = store.dispatch(cmd)
    setPending(undefined)
    setMessage(result.ok ? '' : result.error.message)
    if (result.ok) clear()
  }
  function change(property: TypographyEdit['property'], value: TypographyEdit['value']) {
    setMessage('')
    const cmd: TypographyEdit = {
      type: 'set_typography',
      commandId: newCommandId('type') as TypographyEdit['commandId'],
      targetId: node.id,
      targetRev: node.rev,
      baseRev: state.rev,
      scope: target,
      range,
      property,
      value,
    }
    const conflicts = typographyConflicts(state, cmd)
    if (conflicts.length) {
      const existing = [...new Set(conflicts.map((c) => JSON.stringify(c.inherited)))].join(', ')
      setPending({
        cmd,
        reason:
          'Replace ' +
          existing +
          ' with ' +
          JSON.stringify(value) +
          ' for ' +
          (range ? 'the selection' : target) +
          '?',
      })
    } else send(cmd)
  }
  const size = common('fontSize') as { value: number; unit: 'px' | 'rem' } | undefined
  return (
    <div className="quil-tools quil-block">
      <strong>Typography</strong>
      {range ? (
        <button onClick={clear}>Selected text ×</button>
      ) : (
        <label>
          Apply to
          <select
            value={scope}
            onChange={(e) => {
              setPending(undefined)
              setScope(scopes.find((s) => s === e.target.value) ?? 'instance')
            }}
          >
            <option value="instance">This element</option>
            <option value="page">Page · {node.kind}</option>
            <option value="global">Global · {node.kind}</option>
          </select>
        </label>
      )}
      <small>
        {range
          ? 'Only the highlighted words will change.'
          : 'Highlight words in Content to style just those words.'}
      </small>
      <label>
        Font family
        <select value={String(family ?? '')} onChange={(e) => change('fontFamily', e.target.value || null)}>
          <option value="">{read.mixed.includes('fontFamily') ? 'Mixed' : 'Inherited'}</option>
          {read.catalogue.map((f) => (
            <option key={f.name}>{f.name}</option>
          ))}
        </select>
      </label>
      <label>
        Weight
        <select
          value={String(common('fontWeight') ?? '')}
          onChange={(e) => change('fontWeight', e.target.value ? Number(e.target.value) : null)}
        >
          <option value="">{read.mixed.includes('fontWeight') ? 'Mixed' : 'Inherited'}</option>
          {weights.map((w) => (
            <option key={w}>{w}</option>
          ))}
        </select>
      </label>
      {(['fontSize', 'lineHeight'] as const).map((key) => {
        const value = key === 'fontSize' ? size?.value : common(key)
        return (
          <label key={key}>
            {key === 'fontSize' ? 'Size (' + (size?.unit ?? 'px') + ')' : 'Line height'}
            <input
              key={String(value) + state.rev + scope}
              type="number"
              step="any"
              defaultValue={String(value ?? '')}
              placeholder={read.mixed.includes(key) ? 'Mixed' : 'Inherited'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
              onBlur={(e) => {
                const raw = e.currentTarget.value
                if (raw === String(value ?? '') && !e.currentTarget.validity.badInput) return
                const invalid = e.currentTarget.validity.badInput
                e.currentTarget.value = String(value ?? '')
                if (invalid) {
                  setMessage('Enter a valid number.')
                  return
                }
                change(
                  key,
                  !raw
                    ? null
                    : key === 'fontSize'
                      ? { value: Number(raw), unit: size?.unit ?? 'px' }
                      : Number(raw),
                )
              }}
            />
          </label>
        )
      })}
      {!range && (
        <label>
          Align
          <select
            value={String(common('align') ?? '')}
            onChange={(e) => change('align', e.target.value || null)}
          >
            <option value="">Inherited</option>
            {['left', 'center', 'right', 'justify'].map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
      )}
      <details className="quil-block">
        <summary>Inheritance</summary>
        <label>
          Project default
          <select
            value={projectFont(state)?.name ?? ''}
            onChange={(e) => {
              const result = store.dispatch({
                type: 'edit_intake_fact',
                commandId: newCommandId('font'),
                baseRev: state.rev,
                scope: { kind: 'project' },
                factId: fontFact,
                answer: e.target.value || null,
              })
              setMessage(result.ok ? '' : result.error.message)
            }}
          >
            <option value="">Default</option>
            {catalogue.map((f) => (
              <option key={f.name}>{f.name}</option>
            ))}
          </select>
        </label>
        {(['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'align'] as const)
          .filter((p) => !range || p !== 'align')
          .map((p) => (
            <button key={p} onClick={() => change(p, null)}>
              Reset {p}
            </button>
          ))}
      </details>
      {pending && pending.cmd.baseRev === state.rev && (
        <div role="alert">
          {pending.reason}
          <button onClick={() => send({ ...pending.cmd, confirmed: true })}>Confirm override</button>
          <button onClick={() => setPending(undefined)}>Keep existing</button>
        </div>
      )}
      {message && <small role="alert">{message}</small>}
    </div>
  )
}
