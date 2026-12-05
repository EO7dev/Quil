// src/app/workspace/Inspector.tsx
// Shows only renderer-representable properties per kind:
// Content / Colour / Type / Space & shape groups.
// Each control builds a typed command; the value passes the per-property
// Zod validator before dispatch.

import * as React from 'react'
import { useSyncExternalStore, useState } from 'react'
import type { ElementId, NodeKind } from '../../core'
import type { QuilStore } from '../store'
import { propsSchemas } from '../../core/elements'
import { newCommandId } from '../command-id'
import { describeApplyError } from './apply-messages'
import { colourTargets } from '../colour'
import { Button } from '../../ui/primitives/Button'
import { Chip } from '../../ui/primitives/Chip'
import { ToggleGroup } from '../../ui/primitives/ToggleGroup'
import { applicableDecisions } from '../../core/decisions/resolver'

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
  fontWeight: { control: 'segmented', options: ['400', '600', '700', '800'] },
  lineHeight: { control: 'number' },
  align: { control: 'segmented', options: ['left', 'center', 'right', 'justify'] },
  padding: { control: 'number', unit: true },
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
  if (property === 'fontSize' || property === 'padding') {
    const v = value as { value?: number }
    return v?.value == null ? '' : String(v.value)
  }
  return ''
}

function buildValue(property: string, raw: string, unit: 'px' | 'rem'): unknown {
  if (property === 'fontSize') return { value: Number(raw), unit }
  if (property === 'padding') return { value: Number(raw) }
  if (['radius', 'lineHeight', 'width', 'height'].includes(property)) return Number(raw)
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
  const kind = element?.kind ?? 'text'
  const fields = shapeFor(kind) ?? {}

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

  const commit = (property: string, value: unknown): boolean => {
    setError(null)
    const field = fields[property]
    if (!field) return false
    const schema = field as { safeParse: (v: unknown) => { success: boolean; data?: unknown; error?: { issues?: { message?: string }[] } } }
    const parsed = schema.safeParse(value)
    if (!parsed.success) {
      setError(parsed.error?.issues?.[0]?.message ?? 'Invalid value')
      return false
    }
    const result = store.dispatch({
      type: 'set_property',
      commandId: newCommandId('inspector'),
      baseRev: store.getState().rev,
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
    const value = (element.props as Record<string, unknown>)[property]
    const shown = displayValue(property, value)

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

    if (spec.control === 'colour') {
      const current = typeof value === 'string' ? value : undefined
      return (
        <div key={property} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
          <label
            data-testid={`field-label-${property}`}
            style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}
          >
            {property}
            {decisionsCount > 0 && (
              <span style={{ color: 'var(--text-secondary)', fontSize: 'var(--type-data)' }}>(from decisions)</span>
            )}
          </label>
          {colourTargets(kind).map((target) => (
            <div key={target.property} style={{ marginBottom: 'var(--space-1)' }}>
              <div
                style={{
                  width: 'var(--hit-area-standard)',
                  height: 'var(--hit-area-standard)',
                  borderRadius: 'var(--radius-control)',
                  border: `1px solid ${typeof value === 'string' && value === target.property ? 'var(--accent)' : 'var(--border)'}`,
                  background: typeof value === 'string' && value === target.property ? 'var(--accent)' : 'var(--panel)',
                  cursor: 'pointer',
                }}
                title={target.label}
              />
            </div>
          ))}
        </div>
      )
    }

    const unit = (value as { unit?: 'px' | 'rem' } | undefined)?.unit ?? 'px'
    return (
      <div key={`${property}-${shown}-${unit}`} style={{ display: 'flex', gap: 'var(--space-1)', alignItems: 'center' }}>
        <input
          name={property}
          data-testid={`field-input-${property}`}
          defaultValue={shown}
          inputMode={spec.control === 'number' ? 'decimal' : 'text'}
          onBlur={(e) => commit(property, buildValue(property, e.currentTarget.value, unit))}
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
    if (!spec || spec.control === 'colour') return acc
    const group = groupOf(property)
    ;(acc[group] ??= []).push(property)
    return acc
  }, {} as Record<string, string[]>)

  const hasColourProps = colourTargets(kind).length > 0

  return (
    <div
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
            ✦ {decisionsCount} decision{decisionsCount !== 1 ? 's' : ''}
          </span>
        )}
      </header>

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
                  {colourTargets(kind).map((target) => (
                    <div key={target.property} style={{ marginBottom: 'var(--space-1)' }}>
                      <label
                        data-testid={`field-label-${target.property}`}
                        style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', display: 'block', marginBottom: 'var(--space-1)' }}
                      >
                        {target.label}
                      </label>
                      <div
                        style={{
                          width: 'var(--hit-area-standard)',
                          height: 'var(--hit-area-standard)',
                          borderRadius: 'var(--radius-control)',
                          border: `1px solid var(--border)`,
                          background: ((element.props as Record<string, unknown>)[target.property] as string) || 'transparent',
                          cursor: 'pointer',
                        }}
                        title={target.label}
                      />
                    </div>
                  ))}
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
                {props.map((property) => (
                  <label key={property} style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span data-testid={`field-label-${property}`} style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                      {property}
                    </span>
                    {renderField(property)}
                  </label>
                ))}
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
        <button
          data-testid="inspector-duplicate"
          onClick={() => {
            store.dispatch({
              type: 'batch',
              commandId: newCommandId('duplicate'),
              baseRev: store.getState().rev,
              commands: [
                {
                  type: 'add_element',
                  commandId: newCommandId('duplicate-add'),
                  baseRev: store.getState().rev,
                  elementId: `dup-${elementId}` as ElementId,
                  parentId: element.parentId,
                  kind: element.kind,
                  props: { ...element.props }
                }
              ]
            })
          }}
          style={{
            flex: 1,
            minHeight: 'var(--hit-area-standard)',
            background: 'transparent',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-control)',
            color: 'var(--text)',
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-sans)',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'var(--space-1)'
          }}
        >
          <span>Duplicate</span>
        </button>
        <button
          data-testid="inspector-delete"
          onClick={() => {
            store.dispatch({
              type: 'remove_element',
              commandId: newCommandId('delete'),
              baseRev: store.getState().rev,
              elementId
            })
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
          ✕
        </button>
      </footer>
    </div>
  )
}
