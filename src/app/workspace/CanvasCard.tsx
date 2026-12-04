// src/app/workspace/CanvasCard.tsx
// Region E — Scrollable artboard card.
// One screen (artboard) at a time, rendered from the document through the
// decision resolver: sections render as frames, elements render by kind with
// resolved props. Approved frames render normally; an empty page renders as
// a dashed skeleton with a Generate affordance (shown only when the parent
// supplies onGenerate — no dead buttons). Clicking an element selects it.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { createResolverMemo, resolveElement, spacingValue, type DesignElement, type ElementId, type PageId, type ProjectState, type ResolverMemo } from '../../core'
import type { QuilStore } from '../store'
import { Button } from '../../ui/primitives/Button'

const layoutStyle: Record<string, React.CSSProperties> = {
  stack: { display: 'flex', flexDirection: 'column' },
  centered: { display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' },
  split: { display: 'flex', flexDirection: 'row', gap: 'var(--space-7)' },
  'grid-2': { display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-4)' },
  'grid-3': { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-4)' },
  list: { display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' },
}

function spacingCss(value: unknown): string | undefined {
  const parsed = spacingValue.safeParse(value)
  if (!parsed.success) return undefined
  return `${parsed.data.value}px`
}

function colourCss(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

export function CanvasCard({
  store,
  pageId,
  selectedId,
  onSelect,
  zoom = 100,
  onGenerate,
}: {
  store: QuilStore
  pageId: PageId | null
  selectedId: ElementId | null
  onSelect: (id: ElementId | null) => void
  zoom?: number
  onGenerate?: () => void
}): React.ReactElement {
  const state = useSyncExternalStore<ProjectState>(
    (cb) => store.subscribe(cb),
    () => store.getSnapshot()
  )
  const memo: ResolverMemo = React.useMemo(() => createResolverMemo(), [])
  React.useEffect(() => {
    memo.elementCache.clear()
  }, [state, memo])

  const page = pageId ? state.pages.get(pageId) : undefined
  const sections = page?.sectionIds ?? []

  const resolve = (element: DesignElement): Record<string, unknown> => {
    const result = resolveElement(state, element.id, memo)
    return result.ok ? result.result.props : element.props
  }

const ROLE_BY_KIND: Record<string, string> = {
  section: 'region',
  heading: 'heading',
  text: 'text',
  button: 'button',
  card: 'region',
  navigation: 'navigation',
  form: 'form',
  image: 'img',
}

const renderElement = (element: DesignElement, depth: number): React.ReactNode => {
  const props = resolve(element)
  const selected = element.id === selectedId
  const outline = selected ? 'var(--focus-width) solid var(--accent)' : 'none'

  const handleSelect = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation()
    if (e.type === 'keydown') {
      if ((e as React.KeyboardEvent).key !== 'Enter' && (e as React.KeyboardEvent).key !== ' ') return
      ;(e as React.KeyboardEvent).preventDefault()
    }
    onSelect(element.id)
  }

  const clickProps = {
    onClick: handleSelect,
    onKeyDown: handleSelect,
    role: ROLE_BY_KIND[element.kind] ?? 'region',
    // Container kinds have no content text of their own, so they need an
    // explicit label. Content kinds (heading, text, button, image) take their
    // accessible name from their content — an aria-label here would MASK that
    // name for assistive technology (e.g. every heading announced as
    // "heading element" instead of its text).
    ...(element.kind === 'section' || element.kind === 'card' || element.kind === 'navigation' || element.kind === 'form'
      ? { 'aria-label': `${element.kind} element` }
      : {}),
    tabIndex: 0,
    style: { outline, cursor: 'pointer' } as React.CSSProperties,
  }

    switch (element.kind) {
      case 'section':
        return (
          <section
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              ...layoutStyle[(props.layout as string) ?? 'stack'],
              gap: spacingCss(props.gap) ?? 'var(--space-4)',
              padding: spacingCss(props.padding) ?? 'var(--space-7)',
              background: colourCss(props.bgColor) ?? 'var(--panel)',
              borderRadius: 'var(--radius-dialog)',
              minHeight: 80,
            }}
          >
            {element.childIds.map((childId) => {
              const child = state.nodes.get(childId)
              if (!child) return null
              return <React.Fragment key={childId}>{renderElement(child, depth + 1)}</React.Fragment>
            })}
            {element.childIds.length === 0 && (
              <div
                style={{
                  border: 'var(--border-width) dashed var(--separator)',
                  borderRadius: 'var(--radius-dialog)',
                  padding: 'var(--space-6)',
                  color: 'var(--text-muted)',
                  fontSize: 'var(--type-body)',
                  textAlign: 'center',
                }}
              >
                Empty section — add elements or generate from the blueprint
              </div>
            )}
          </section>
        )
      case 'heading': {
        const level = typeof props.level === 'number' && props.level >= 1 && props.level <= 6 ? props.level : 2
        const Tag = (`h${level}` as unknown) as keyof React.JSX.IntrinsicElements
        return (
          <Tag key={element.id} {...clickProps} aria-level={level} style={{ ...(clickProps.style as React.CSSProperties), color: colourCss(props.color) ?? 'var(--text)', margin: 0, fontSize: 'var(--type-display)' }}>
            {typeof props.text === 'string' ? props.text : ''}
          </Tag>
        )
      }
      case 'text':
        return (
          <p
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              color: colourCss(props.color) ?? 'var(--text-secondary)',
              margin: 0,
              fontSize: 'var(--type-body)',
              lineHeight: typeof props.lineHeight === 'number' ? props.lineHeight : 1.5,
              textAlign: (props.align as React.CSSProperties['textAlign']) ?? undefined,
            }}
          >
            {typeof props.text === 'string' ? props.text : ''}
          </p>
        )
      case 'button':
        return (
          <div
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 'var(--hit-area-standard)',
              padding: '0 var(--space-4)',
              background: colourCss(props.bgColor) ?? 'var(--elevated)',
              color: colourCss(props.textColor) ?? 'var(--text)',
              borderRadius: typeof props.radius === 'number' ? props.radius : 'var(--radius-control)',
              fontSize: 'var(--type-control)',
              fontWeight: (props.fontWeight as number) ?? 'var(--weight-control)',
              width: 'fit-content',
            }}
          >
            {typeof props.label === 'string' ? props.label : 'Button'}
          </div>
        )
      case 'card':
        return (
          <div
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              display: 'flex',
              flexDirection: 'column',
              gap: spacingCss(props.gap) ?? 'var(--space-2)',
              padding: spacingCss(props.padding) ?? 'var(--space-4)',
              background: colourCss(props.bgColor) ?? 'var(--elevated)',
              borderRadius: typeof props.radius === 'number' ? props.radius : 'var(--radius-dialog)',
              border: 'var(--border-width) solid var(--border)',
            }}
          >
            {element.childIds.map((childId) => {
              const child = state.nodes.get(childId)
              if (!child) return null
              return <React.Fragment key={childId}>{renderElement(child, depth + 1)}</React.Fragment>
            })}
          </div>
        )
      case 'navigation':
        return (
          <nav
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              display: 'flex',
              gap: 'var(--space-4)',
              padding: 'var(--space-2) var(--space-4)',
              background: colourCss(props.bgColor) ?? 'var(--panel)',
              borderRadius: 'var(--radius-dialog)',
              alignItems: 'center',
            }}
          >
            {Array.isArray(props.items)
              ? (props.items as Array<{ label?: string }>).map((item, i) => (
                  <span key={i} style={{ fontSize: 'var(--type-control)', color: 'var(--text-secondary)' }}>
                    {typeof item?.label === 'string' ? item.label : 'Item'}
                  </span>
                ))
              : null}
          </nav>
        )
      case 'form':
        return (
          <div
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              display: 'flex',
              flexDirection: 'column',
              gap: 'var(--space-2)',
              padding: 'var(--space-4)',
              background: colourCss(props.bgColor) ?? 'var(--panel)',
              borderRadius: 'var(--radius-dialog)',
              border: 'var(--border-width) solid var(--border)',
            }}
          >
            {Array.isArray(props.fields)
              ? (props.fields as Array<{ label?: string; type?: string }>).map((field, i) => (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>
                      {typeof field?.label === 'string' ? field.label : 'Field'}
                    </span>
                    <div style={{ minHeight: 'var(--hit-area)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)' }} />
                  </div>
                ))
              : null}
            <div
              style={{
                minHeight: 'var(--hit-area-standard)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--elevated)',
                color: 'var(--text)',
                borderRadius: 'var(--radius-control)',
                fontSize: 'var(--type-control)',
              }}
            >
              {typeof props.submitLabel === 'string' ? props.submitLabel : 'Submit'}
            </div>
          </div>
        )
      case 'image':
        return (
          <div
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 120,
              background: 'var(--elevated)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-dialog)',
              color: 'var(--text-muted)',
              fontSize: 'var(--type-data)',
            }}
          >
            {typeof props.alt === 'string' && props.alt ? props.alt : 'Image'}
          </div>
        )
      default:
        return null
    }
  }

  return (
    <div
      data-testid="canvas-card"
      style={{
        flex: 1,
        minHeight: 0,
        maxWidth: 1200,
        width: '100%',
        background: 'var(--canvas)',
        border: 'var(--border-width) solid var(--border)',
        borderRadius: 'var(--radius-control)',
        overflowY: 'auto',
        margin: '0 auto',
        position: 'relative',
      }}
      onClick={() => onSelect(null)}
    >
      {page === undefined ? (
        <div style={{ padding: 'var(--space-7)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)', minHeight: '100%', justifyContent: 'center' }}>
          <div style={{ color: 'var(--text-muted)', fontSize: 'var(--type-body)', fontFamily: 'var(--font-sans)' }}>No active screen</div>
        </div>
      ) : sections.length === 0 ? (
        <div style={{ padding: 'var(--space-7)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)', minHeight: '100%', justifyContent: 'center' }}>
          <div
            style={{
              width: '80%',
              minHeight: 160,
              border: 'var(--border-width) dashed var(--separator)',
              borderRadius: 'var(--radius-dialog)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-3)',
              color: 'var(--text-muted)',
              fontSize: 'var(--type-body)',
            }}
          >
            <span>Empty page — nothing designed yet</span>
            {onGenerate && (
              <Button variant="accent" onClick={onGenerate} data-testid="canvas-generate">
                Generate from blueprint
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center',
            padding: 'var(--space-7)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-4)',
          }}
        >
          {sections.map((sectionId) => {
            const section = state.nodes.get(sectionId)
            if (!section) return null
            return <React.Fragment key={sectionId}>{renderElement(section, 0)}</React.Fragment>
          })}
        </div>
      )}
    </div>
  )
}
