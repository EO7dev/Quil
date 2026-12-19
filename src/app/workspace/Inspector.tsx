import {ImagePicker} from './ImageTools'
// src/app/workspace/Inspector.tsx
// Shows only renderer-representable properties per kind:
// Content / Colour / Type / Space & shape groups.
// Each control builds a typed command; the value passes the per-property
// Zod validator before dispatch.

import { TypeTools,type Highlight } from './TypeTools'
import {CopyTools,CollectionEditor} from './ReuseTools'
import * as React from 'react'
import { useSyncExternalStore, useState } from 'react'
import type { ElementId, NodeKind } from '../../core'
import {
  newCommandId,
  type QuilStore,
} from '../../engine'
import { propsSchemas } from '../../core/elements'
import { describeApplyError } from './apply-messages'
import { useWorkspaceSelector } from './controller'
import { colourTargets } from '../colour'
import { applicableDecisions, resolveElement, createResolverMemo, type ResolverMemo } from '../../core/decisions/resolver'
import { colourSwatches, contrastForCandidate } from '../colour'
import { TriangleAlert, Trash2, Check } from 'lucide-react'

type Control =
  | { control: 'text' }
  | { control: 'number'; unit?: boolean }
  | { control: 'select'; options: string[] }
  | { control: 'segmented'; options: string[] }
  | { control: 'readonly' }
  | { control: 'colour' }

const fieldSpecs: Record<string, Control> = {
  text: { control: 'text' },
  label: { control: 'text' },
  alt: { control: 'text' },
  submitLabel: { control: 'text' },
  level: { control: 'select', options: ['1', '2', '3', '4', '5', '6'] },
  fontSize: { control: 'number', unit: true },
  fontWeight: { control: 'segmented', options: ['400', '500', '600', '700', '800'] },
  lineHeight: { control: 'number' },
  align: { control: 'segmented', options: ['left', 'center', 'right', 'justify'] },
  padding: { control: 'number', unit: true },
  borderWidth: { control: 'number', unit: true },
  borderColor: { control: 'text' },
  gap: { control: 'number', unit: true },
  layout: { control: 'select', options: ['stack', 'centered', 'split', 'grid-2', 'grid-3', 'list'] },
  radius: { control: 'number', unit: true },
  shadow: { control: 'select', options: ['shadow-1', 'shadow-2', 'shadow-3'] },
  fit: { control: 'select', options: ['cover', 'contain', 'fill'] },
  width: { control: 'number', unit: true },
  height: { control: 'number', unit: true },
  items: { control: 'readonly' },
  fields: { control: 'readonly' },
  assetId: { control: 'readonly' },
  bgColor: { control: 'colour' },
  color: { control: 'colour' },
  textColor: { control: 'colour' }
}

const groups = [
  { id: 'content', label: 'Content' },
  { id: 'colour', label: 'Colour' },
  { id: 'type', label: 'Type' },
  { id: 'space', label: 'Space and shape' }
] as const

function groupOf(property: string): (typeof groups)[number]['id'] {
  if (['text', 'label', 'alt', 'level', 'submitLabel', 'assetId', 'items', 'fields'].includes(property)) return 'content'
  if (['fontSize', 'fontWeight', 'lineHeight', 'align'].includes(property)) return 'type'
  return 'space'
}

function shapeFor(kind: NodeKind): Record<string, unknown> | undefined {
  const schema = (propsSchemas as Record<string, unknown>)[kind]
  if (!schema || typeof schema !== 'object' || !('shape' in schema)) return undefined
  return (schema as { shape: Record<string, unknown> }).shape
}

function displayValue(property: string, value: unknown): string {
  if (value == null) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  if (property === 'fontSize' || property === 'padding' || property === 'gap') {
    const v = value as { value?: number }
    return v?.value == null ? '' : String(v.value)
  }
  return ''
}

function buildValue(property: string, raw: string, unit: 'px' | 'rem'): unknown {
  if (property === 'fontSize') return { value: Number(raw), unit }
  if (property === 'padding' || property === 'gap') return { value: Number(raw) }
  if (['borderWidth', 'radius', 'lineHeight', 'width', 'height'].includes(property)) return Number(raw)
  if (property === 'level') return Number(raw)
  if (property === 'fontWeight') return Number(raw)
  return raw
}

function labelFor(node: { props: Record<string, unknown>; kind: NodeKind }): string {
  const props = node.props as Record<string, unknown>
  for (const key of ['text', 'label', 'alt']) {
    const value = props[key]
    if (typeof value === 'string' && value.trim()) return value.length > 32 ? `${value.slice(0, 32)}…` : value
  }
  return node.kind
}

function originFor(kind: NodeKind): string {
  switch (kind) {
    case 'heading':
    case 'text':
    case 'button':
    case 'card':
    case 'image':
    case 'navigation':
    case 'form':
      return 'element'
    case 'section':
      return 'frame'
    default:
      return 'element'
  }
}

/** Double-click activation on the canvas bumps the controller request; the
 * inspector focuses its first text field for the selected element. */
function returnInspectionFocus(elementId: ElementId | null, rootRef: React.RefObject<HTMLDivElement | null>): void {
  const req = useWorkspaceSelector((s) => s.inspectorFocusReq)
  React.useEffect(() => {
    if (req === 0 || !elementId) return
    const field = rootRef.current?.querySelector<HTMLInputElement>('[data-testid="field-input-text"], [data-testid="field-input-label"]')
    field?.focus()
  }, [req, elementId])
}

export function Inspector({
  store,
  elementId
}: {
  store: QuilStore
  /** Null renders the honest empty state (also used by the dock). */
  elementId: ElementId | null
}): React.ReactElement {
  const element = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => (elementId ? s.nodes.get(elementId) : undefined), cb),
    () => (elementId ? store.getState().nodes.get(elementId) : undefined)
  )
  const [error, setError] = useState<string | null>(null)
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const readOnly=useWorkspaceSelector(s=>s.readOnly)
  const [range,setRange]=useState<Highlight>()
  const [styleScope,setStyleScope]=useState('local')
  const kind = element?.kind ?? 'text'
  const fields = shapeFor(kind) ?? {}

  // Provenance comes ONLY from the resolver (never invented). The rev
  // subscription keeps the source labels in sync with decision changes.
  const rev = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => s.rev, cb),
    () => store.getState().rev
  )
  const memo: ResolverMemo = React.useMemo(() => createResolverMemo(), [])
  const resolved = React.useMemo(() => {
    void rev
    return elementId ? resolveElement(store.getState(), elementId, memo) : null
  }, [elementId, rev, store, memo])
  const state = store.getState()
  const swatches = React.useMemo(() => colourSwatches(state), [state, rev])

  const sourceOf = (property: string): 'Default' | 'Instance' | 'Page' | 'Global' => {
    const decId = resolved?.ok ? resolved.result.provenance.get(property) : undefined
    if (!decId) return 'Default'
    const dec = state.decisions.get(decId)
    if (!dec) return 'Default'
    return dec.scope.kind === 'instance' ? 'Instance' : dec.scope.kind === 'page' ? 'Page' : 'Global'
  }

  const rootRef = React.useRef<HTMLDivElement | null>(null)
  returnInspectionFocus(elementId, rootRef)

  if (!element) {
    return (
      <div data-testid="inspector-empty" style={{ padding: 'var(--space-4)', color: 'var(--text-secondary)' }}>
        No element selected
      </div>
    )
  }

  const applicable = applicableDecisions(store.getState(), element)
  const decisionsCount = applicable.length

  const toggle = (group: string): void => {
    const next = { ...collapsed, [group]: !collapsed[group] }
    setCollapsed(next)
  }

  const commit = (property: string, value: unknown, baseRev=rev): boolean => {
    setError(null)
    if(readOnly)return false
    const styled=!['text','label','items','fields','alt','assetId','submitLabel','level'].includes(property)
    const scope=styled&&styleScope!=='local'?(styleScope==='global'?{kind:'global',targetType:kind}:styleScope==='page'?{kind:'page',pageId:element.pageId,targetType:kind}:{kind:'instance',elementId}):undefined
    if(!scope && resolved?.ok && resolved.result.provenance.has(property)) {
      setError('An approved rule controls this value. Review it in Rules before editing.')
      return false
    }
    const field = fields[property]
    if (!field) {
      setError('This property is no longer available. Select the element again.')
      return false
    }
    const schema = field as { safeParse: (v: unknown) => { success: boolean; data?: unknown; error?: { issues?: { message?: string }[] } } }
    const parsed = schema.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error?.issues?.[0]?.message ?? 'Invalid value')
      return false
    }
    if(scope && !window.confirm('Apply '+property+' to '+(styleScope==='instance'?'this element':('all '+kind+' elements '+(styleScope==='page'?'on this page':'across the project')))+'? More specific rules still apply.'))return false
    const result = store.dispatch({
      type:'set_property',scope,
      commandId: newCommandId('inspector'),
      baseRev,
      targetId: elementId,
      property,
      value: parsed.data
    })
    if (!result.ok) {
      setError(describeApplyError(result.error))
      return false
    }
    return true
  }

  const renderField = (property: string): React.ReactNode => {
    const spec = fieldSpecs[property]
    if (!spec) return null
    const value = (resolved?.ok ? resolved.result.props : element.props)[property]
    const shown = displayValue(property, value)

    if(property==='assetId')return <ImagePicker key={elementId+String(readOnly)} store={store} current={shown} choose={id=>commit('assetId',id,store.getState().rev)}/>
    if(property==='items'||property==='fields')return <CollectionEditor key={rev} property={property} value={value} pages={[...state.pages.values()]} commit={commit}/>
    if (spec.control === 'readonly') {
      const count = Array.isArray(value) ? `${value.length} item(s)` : shown || 'not set'
      return (
        <div key={property} data-testid={`field-readonly-${property}`} style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          {count}
        </div>
      )
    }

    if (spec.control === 'segmented') {
      return (
        <div key={property} data-testid={`field-${property}`} style={{ display: 'flex', gap: 2 }}>
          {spec.options.map((option) => (
            <button
              key={option}
              data-testid={`field-${property}-${option}`}
              aria-pressed={shown === option}
              className={shown === option ? 'quil-accent-text' : undefined}
              onClick={() => commit(property, buildValue(property, option, 'px'))}
              style={{
                minHeight: 'var(--hit-area-standard)',
                minWidth: 'var(--hit-area-standard)',
                padding: `0 var(--space-1)`,
                background: shown === option ? 'var(--accent)' : 'var(--elevated)',
                color: shown === option ? 'var(--accent-on-accent)' : 'var(--text)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-control)',
                fontSize: 'var(--type-data)',
                fontFamily: 'var(--font-sans)',
                cursor: 'pointer',
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )
    }

    if (spec.control === 'select') {
      return (
        <select
          key={property}
          data-testid={`field-${property}`}
          value={shown}
          onChange={(e) => commit(property, buildValue(property, e.currentTarget.value, 'px'))}
          style={{ minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 'var(--radius-control)' }}
        >
          <option value="">—</option>
          {spec.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      )
    }

    const unit = (value as { unit?: 'px' | 'rem' } | undefined)?.unit ?? 'px'
    return (
      <div key={`${property}-${shown}-${unit}`} style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'center' }}>
        <input
          aria-label={property} name={property}
          onSelect={property==='text'?e=>{
            const {selectionStart:start,selectionEnd:end,value}=e.currentTarget
            setRange(start!==null&&end!==null&&end>start&&value===shown?{start,end,id:element.id,rev}:undefined)
          }:undefined}
          data-testid={`field-input-${property}`}
          defaultValue={shown}
          inputMode={spec.control === 'number' ? 'decimal' : 'text'}
          onBlur={(e) => {
            const raw = e.currentTarget.value
            if (raw === shown) return
            if (spec.control === 'number' && !raw.trim()) {
              e.currentTarget.value=shown
              setError('Enter a number. The previous value has been kept.')
              return
            }
            if(!commit(property, buildValue(property, raw, unit)))e.currentTarget.value=shown
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          style={{ minHeight: 'var(--hit-area-standard)', width: '100%', background: 'var(--panel)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: 'var(--radius-control)', padding: '0 var(--space-1)' }}
        />
        {spec.control === 'number' && spec.unit && <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>{unit}</span>}
      </div>
    )
  }

  const propertiesByGroup = Object.keys(fields).reduce<Record<string, string[]>>((acc, property) => {
    const spec = fieldSpecs[property]
    if ((kind==='text'||kind==='heading')&&groupOf(property)==='type')return acc
    if (!spec || spec.control === 'colour') return acc
    const group = groupOf(property)
    ;(acc[group] ??= []).push(property)
    return acc
  }, {} as Record<string, string[]>)

  const hasColourProps = colourTargets(kind).length > 0

  return (
    <div
      ref={rootRef}
      data-testid="inspector"
      style={{
        padding: 'var(--space-2)',
        border: '1px solid var(--border)',
        background: 'var(--panel)',
        borderRadius: 'var(--radius-dialog)',
        overflowY: 'auto',
        height: '100%',
        minHeight: 0,
        display: 'flex',
        flexDirection: 'column'
      }}
    >
      {/* Selection header: kind badge + name + origin */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          paddingBottom: 'var(--space-2)',
          borderBottom: '1px solid var(--border)',
          marginBottom: 'var(--space-2)'
        }}
      >
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-1)',
            padding: '0 var(--space-1)',
            background: 'var(--accent-soft)',
            color: 'var(--accent-on-accent)',
            borderRadius: 'var(--radius-control)',
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-mono)',
            fontWeight: 'var(--weight-label)',
          }}
        >
          {kind}
        </span>
        <span
          data-testid="inspector-selection-label"
          style={{
            fontSize: 'var(--type-body)',
            color: 'var(--text)',
            fontFamily: 'var(--font-sans)',
            fontWeight: 'var(--weight-body)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
            minWidth: 0
          }}
        >
          {labelFor(element)}
        </span>
        <span
          style={{
            fontSize: 'var(--type-data)',
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-sans)'
          }}
        >
          {originFor(kind)}
        </span>
        {decisionsCount > 0 && (
          <span
            style={{
              fontSize: 'var(--type-data)',
              color: 'var(--accent)',
              fontFamily: 'var(--font-mono)',
              fontWeight: 'var(--weight-label)',
              marginLeft: 'auto'
            }}
          >
            <Check size={14} strokeWidth={1.75} aria-hidden="true" /> {decisionsCount} decision{decisionsCount !== 1 ? 's' : ''}
          </span>
        )}
      </header>
      <fieldset disabled={readOnly} style={{border:0,padding:0,margin:0,minWidth:0}}>
      {readOnly&&<small>Read-only workspace</small>}
      <div className="quil-tools quil-block"><label>Colour &amp; layout scope<select value={styleScope} onChange={e=>setStyleScope(e.target.value)}>
      <option value="local">Edit directly</option><option value="instance">Instance rule</option><option value="page">Page rule</option><option value="global">Global rule</option>
      </select></label></div>
      {(kind==='heading'||kind==='text')&&<TypeTools key={[element.id,range?.start,range?.end,range?.rev===rev].join('-')} store={store} node={element} highlight={range?.id===element.id&&range.rev===rev?range:undefined} clear={()=>setRange(undefined)}/>}

      {groups.map((group) => {
        if (group.id === 'colour') {
          if (!hasColourProps) return null
          const isCollapsed = collapsed[group.id] === true
          return (
            <section key={group.id} data-testid={`inspector-group-${group.id}`} style={{ marginTop: 'var(--space-2)', borderTop: '1px solid var(--border)', paddingTop: 'var(--space-2)' }}>
              <button
                data-testid={`inspector-toggle-${group.id}`}
                aria-expanded={!isCollapsed}
                onClick={() => toggle(group.id)}
                style={{ display: 'flex', width: '100%', justifyContent: 'space-between', minHeight: 'var(--hit-area-standard)', background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 'var(--type-control)', cursor: 'pointer' }}
              >
                <span>{group.label}</span>
                <span aria-hidden="true">{isCollapsed ? '+' : '−'}</span>
              </button>
              {!isCollapsed && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                  {colourTargets(kind).map((target) => {
                    const current=(resolved?.ok?resolved.result.props:element.props)[target.property]
                    const shown=typeof current==='string'?current:undefined
                    const advisory = shown
                      ? contrastForCandidate(state, elementId!, target.property, shown)
                      : null
                    return (
                      <div key={target.property} style={{ marginBottom: 'var(--space-1)' }}>
                        <label
                          data-testid={`field-label-${target.property}`}
                          style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', display: 'flex', gap: 'var(--space-1)', alignItems: 'baseline' }}
                        >
                          {target.label}
                          <span data-testid={`field-source-${target.property}`} style={{ fontFamily: 'var(--font-mono)' }}>
                            {sourceOf(target.property)}
                          </span>
                        </label>
                        <div style={{ display: 'flex', gap: 'var(--space-1)', flexWrap: 'wrap' }}>
                          <input
                            type="color"
                            aria-label={'Custom '+target.label}
                            key={shown}
                            defaultValue={shown && /^#[0-9a-f]{6}$/i.test(shown) ? shown : undefined}
                            onFocus={e=>{ e.currentTarget.dataset.start=e.currentTarget.value }}
                            onBlur={e=>{
                              const start=e.currentTarget.dataset.start
                              if(start && e.currentTarget.value!==start && !commit(target.property,e.currentTarget.value)) {
                                e.currentTarget.value=start
                              }
                            }}
                          />
                          {swatches.map((swatch) => (
                            <button
                              key={swatch.value}
                              type="button"
                              data-testid={`swatch-${swatch.value}-${target.property}`}
                              title={`${swatch.value}${swatch.approved ? ' (approved)' : ''}`}
                              aria-label={`Set ${target.label} to ${swatch.value}`}
                              onClick={() => {
                                commit(target.property, swatch.value)
                              }}
                              style={{
                                width: 'var(--hit-area)',
                                height: 'var(--hit-area)',
                                borderRadius: 'var(--radius-control)',
                                border: shown === swatch.value ? '2px solid var(--accent)' : '1px solid var(--border)',
                                background: swatch.value,
                                cursor: 'pointer',
                              }}
                            />
                          ))}
                        </div>
                        {advisory && (
                          <span data-testid={`colour-contrast-${target.property}`} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', fontSize: 'var(--type-data)', lineHeight: 'var(--type-data-lh)', color: advisory.passes ? 'var(--text-secondary)' : 'var(--text)' }}>
                            {advisory.passes ? null : <TriangleAlert size={14} strokeWidth={1.75} aria-hidden="true" />}
                            {advisory.ratio.toFixed(2)}:1 on background {advisory.passes ? 'passes 4.5' : 'below 4.5'} (advisory)
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
          )
        }
        const props = propertiesByGroup[group.id] ?? []
        if (props.length === 0) return null
        const isCollapsed = collapsed[group.id] === true
        return (
          <section key={group.id} data-testid={`inspector-group-${group.id}`} style={{ marginTop: 'var(--space-2)', borderTop: '1px solid var(--border)', paddingTop: 'var(--space-2)' }}>
            <button
              data-testid={`inspector-toggle-${group.id}`}
              aria-expanded={!isCollapsed}
              onClick={() => toggle(group.id)}
              style={{ display: 'flex', width: '100%', justifyContent: 'space-between', minHeight: 'var(--hit-area-standard)', background: 'transparent', border: 'none', color: 'var(--text)', fontSize: 'var(--type-control)', cursor: 'pointer' }}
            >
              <span>{group.label}</span>
              <span aria-hidden="true">{isCollapsed ? '+' : '−'}</span>
            </button>
            {!isCollapsed && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                {props.map((property) => {
                  const source = sourceOf(property)
                  const governed = source !== 'Default'
                  return (
                    <div key={property} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <span data-testid={`field-label-${property}`} style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', display: 'flex', gap: 'var(--space-1)', alignItems: 'baseline' }}>
                        {property}
                        <span data-testid={`field-source-${property}`} style={{ fontFamily: 'var(--font-mono)' }}>
                          {source}
                        </span>
                      </span>
                      {renderField(property)}
                      {governed && (
                        <span data-testid={`field-governed-${property}`} style={{ fontSize: 'var(--type-data)', lineHeight: 'var(--type-data-lh)', color: 'var(--text-secondary)' }}>
                          Governed by a {source.toLowerCase()} decision — use Rules to review it.
                        </span>
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )
      })}

      {decisionsCount > 0 && (
        <section
          data-testid="inspector-decisions"
          style={{
            marginTop: 'var(--space-2)',
            padding: 'var(--space-2)',
            background: 'var(--accent-soft)',
            borderRadius: 'var(--radius-control)',
            border: '1px solid var(--accent-soft)'
          }}
        >
          <div style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', marginBottom: 'var(--space-1)' }}>
            Decisions applied to this element
          </div>
          <div style={{ fontSize: 'var(--type-body)', color: 'var(--text)', fontWeight: 'var(--weight-body)' }}>
            {decisionsCount} scoped decision{decisionsCount !== 1 ? 's' : ''} govern this element's appearance
          </div>
        </section>
      )}

      {error && (
        <div data-testid="inline-error" role="alert" style={{ color: 'var(--text-secondary)', fontSize: 'var(--type-data)', marginTop: 'var(--space-1)' }}>
          {error}
        </div>
      )}

      {/* Duplicate / Delete footer */}
      <footer
        style={{
          marginTop: 'var(--space-2)',
          paddingTop: 'var(--space-2)',
          borderTop: '1px solid var(--border)',
          display: 'flex',
          gap: 'var(--space-1)'
        }}
      >
        <CopyTools key={element.id} store={store} node={element} />
        <button
          data-testid="inspector-delete"
          aria-label="Delete element"
          onClick={() => {
            const result=store.dispatch({
              type: 'remove_element',
              commandId: newCommandId('delete'),
              baseRev: rev,
              elementId
            })
            if(!result.ok)setError(result.error.message)
          }}
          style={{
            minHeight: 'var(--hit-area-standard)',
            minWidth: 'var(--hit-area-standard)',
            background: 'transparent',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-control)',
            color: 'var(--danger)',
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-sans)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <Trash2 size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </footer></fieldset>
    </div>
  )
}
