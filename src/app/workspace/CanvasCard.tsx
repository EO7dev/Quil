import {attachGestures} from '../gestures'
import {resizeHandles} from '../resize'
import {CanvasImage} from './ImageTools'
// src/app/workspace/CanvasCard.tsx
// Region E — Scrollable artboard card (SCR-005).
// One screen (artboard) at a time, rendered from the document through the
// decision resolver: sections render as frames, elements render by kind with
// resolved props. The artboard is PAGE territory: --canvas-paper surface with
// page-authored properties and --canvas-paper-ink defaults — chrome tokens
// never style page content (isolation grep test), and chrome never takes page
// colours. Selection renders as a 1px --accent outline on the overlay layer
// with the shared zoom transform (boxFor) — no handles for unsupported axes
// (none are rendered today; resize.ts axes stay available for when they are).
// Empty page: with a spec → "Generate from blueprint" (skeleton command);
// without → "Open Blueprint" (real mode change). No dead ends.

import {CanvasText,InlineEdit} from './CanvasText'
import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { createResolverMemo, resolveElement, spacingValue, type DesignElement, type ElementId, type PageId, type ProjectState, type ResolverMemo } from '../../core'
import {
  type QuilStore,
} from '../../engine'
import { Button } from '../../ui/primitives/Button'
import { authoredBorder, authoredShadow } from '../../core/authored-style'
import { boxFor } from '../overlay-box'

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

function fontSizeCss(value: unknown): string | undefined {
  const v = value as { value?: number; unit?: string } | undefined
  if (typeof v?.value === 'number' && v.value > 0) return `${v.value}${v.unit ?? 'px'}`
  return undefined
}

/** Page-authored heading scale: plain px defaults, never chrome type tokens. */
const HEADING_SCALE: Record<number, string> = { 1: '40px', 2: '30px', 3: '24px', 4: '20px', 5: '17px', 6: '15px' }

export function CanvasCard({
  store,
  pageId,
  selectedId,
  onSelect,
  zoom = 100,
  onGenerate,
  onOpenBlueprint,
  onActivate,
  viewportWidth,
  preview,
}: {
  store: QuilStore
  pageId: PageId | null
  selectedId: ElementId | null
  onSelect: (id: ElementId | null) => void
  zoom?: number
  /** Dispatches instantiate_spec_skeleton — supplied only when a spec exists. */
  onGenerate?: () => void
  /** Real mode change to Blueprint — supplied only when no spec exists. */
  onOpenBlueprint?: () => void
  /** Double-click activation: select + focus the Inspector text field. */
  onActivate?: (id: ElementId) => void
  /** Viewport PREVIEW width (device preset) or null for natural width. */
  viewportWidth?: number | null
  preview?: import('./controller').ControllerCandidate
}): React.ReactElement {
  // Narrow slice (TST-028): the document revision is the re-render trigger —
  // every command bumps it once, so a primitive compare replaces the
  // full-snapshot identity check (0 full-state subscriptions outside the root).
  const [edit,setEdit]=React.useState<{id:ElementId;rev:number;initial:string}>()
  const rev = useSyncExternalStore<number>(
    (cb) => store.subscribeSlice((s) => s.rev, cb),
    () => store.getState().rev
  )
  const state = useSyncExternalStore<ProjectState>(
    (cb) => store.subscribeSlice((s) => (s.rev === rev ? s : s), cb),
    () => store.getSnapshot()
  )
  const memo: ResolverMemo = React.useMemo(() => createResolverMemo(), [])
  React.useEffect(() => {
    memo.elementCache.clear()
  }, [state, memo])

  const page = pageId ? state.pages.get(pageId) : undefined
  const sections = page?.sectionIds ?? []
  const hasSpec = pageId ? state.pageSpecs.has(pageId) : false

  // Artboard root ref + selection overlay box. Recomputed only when the
  // selection, zoom or document revision changes — never per frame.
  const artboardRef = React.useRef<HTMLDivElement | null>(null)
  const [overlay, setOverlay] = React.useState<{ left: number; top: number; width: number; height: number } | null>(null)
  React.useEffect(() => {
    if (!selectedId) {
      setOverlay(null)
      return
    }
    let raf: number | null = null
    const measure = () => {
      const root = artboardRef.current
      const el = root?.querySelector(`[data-element-id="${String(selectedId)}"]`) ?? null
      if (!root || !(el instanceof Element)) {
        setOverlay(null)
        return
      }
      setOverlay(boxFor(root, el, zoom / 100))
    }
    raf = requestAnimationFrame(measure)
    return () => {
      if (raf !== null) cancelAnimationFrame(raf)
    }
  }, [selectedId, zoom, state, preview,edit,viewportWidth])

  const [resizeError,setResizeError]=React.useState('')
  const editable=!!onActivate&&!preview&&!edit
  const active=editable&&selectedId?state.nodes.get(selectedId):undefined
  const current=active?resolveElement(state,active.id):null
  const handles=active&&current?.ok?resizeHandles(active.kind).filter(h=>{
    if(current.result.provenance.has(h.property))return false
    if(h.property!=='fontSize')return true
    const size=active.props.fontSize
    return !(size&&typeof size==='object'&&'unit' in size&&size.unit==='rem')&&
      ![...state.decisions.values()].some(d=>d.range&&d.status==='approved'&&d.scope.kind==='instance'&&d.scope.elementId===active.id&&d.property==='fontSize')
  }):[]
  React.useLayoutEffect(()=>{
    const root=artboardRef.current
    if(root&&active)return attachGestures(root,store,()=>zoom/100,setResizeError)
  },[store,zoom,active,pageId])

  const resolve = (element: DesignElement): Record<string, unknown> => {
    const result = resolveElement(state, element.id, memo)
    if (!result.ok) return element.props
    if (preview?.targetId !== element.id || preview.baseRev !== element.rev) return result.result.props
    const patch = Object.entries(preview.props).filter(([key]) => !result.result.provenance.has(key))
    return { ...result.result.props, ...Object.fromEntries(patch) }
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
  const property=element.kind==='button'?'label':'text'
  if(edit?.id===element.id&&onActivate&&!preview){
    return <InlineEdit key={element.id} store={store} node={element} initial={edit.initial} rev={edit.rev} close={()=>setEdit(undefined)}/>
  }
  // Selection outline: 1px solid accent, no glow, no offset — the overlay
  // layer carries the same outline; the on-element outline keeps keyboard
  // focus legible when the overlay has not measured yet.
  const outline = selected ? '1px solid var(--accent)' : 'none'

  const handleSelect = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation()
    if (e.type === 'keydown') {
      const key = (e as React.KeyboardEvent).key
      // Escape clears the selection (INT-004) — no edit session exists yet.
      if (key === 'Escape') {
        ;(e as React.KeyboardEvent).preventDefault()
        onSelect(null)
        return
      }
      if (key !== 'Enter' && key !== ' ') return
      ;(e as React.KeyboardEvent).preventDefault()
    }
    onSelect(element.id)
  }

  const clickProps = {
    'data-element-id': element.id,
    'data-testid': `element-${element.id}`,
    onClick: handleSelect,
    onDoubleClick: (e: React.MouseEvent) => {
      e.stopPropagation()
      onSelect(element.id)
      if(!preview&&onActivate&&['text','heading','button'].includes(element.kind)){
        const current=resolveElement(state,element.id)
        const value=props[property]
        if(current.ok&&!current.result.provenance.has(property)&&typeof value==='string'){
          setEdit({id:element.id,initial:value,rev})
          return
        }
      }
      onActivate?.(element.id)
    },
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
              ...authoredBorder(props),
              ...layoutStyle[(props.layout as string) ?? 'stack'],
              gap: spacingCss(props.gap) ?? 'var(--space-4)',
              padding: spacingCss(props.padding) ?? 'var(--space-6)',
              background: colourCss(props.bgColor) ?? 'transparent',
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
                  border: '1px dashed var(--canvas-paper-ink)',
                  borderRadius: 'var(--radius-dialog)',
                  padding: 'var(--space-6)',
                  color: 'var(--canvas-paper-ink)',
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
          <Tag key={element.id} {...clickProps} aria-level={level} style={{ ...(clickProps.style as React.CSSProperties), color: colourCss(props.color) ?? 'var(--canvas-paper-ink)', margin: 0,
            fontWeight: props.fontWeight as number | undefined, textAlign: props.align as React.CSSProperties['textAlign'],
            lineHeight: props.lineHeight as number|undefined, fontSize: fontSizeCss(props.fontSize) ?? HEADING_SCALE[level] }}>
            <CanvasText node={element} store={store} text={typeof props.text==='string'?props.text:''} preview={preview?.targetId===element.id}/>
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
              color: colourCss(props.color) ?? 'var(--canvas-paper-ink)',
              margin: 0,
              fontSize: fontSizeCss(props.fontSize) ?? '15px',
              fontWeight:props.fontWeight as number|undefined,
              lineHeight: typeof props.lineHeight === 'number' ? props.lineHeight : 1.5,
              textAlign: (props.align as React.CSSProperties['textAlign']) ?? undefined,
            }}
          >
            <CanvasText node={element} store={store} text={typeof props.text==='string'?props.text:''} preview={preview?.targetId===element.id}/>
          </p>
        )
      case 'button':
        return (
          <div
            key={element.id}
            {...clickProps}
            style={{
              ...(clickProps.style as React.CSSProperties),
              ...authoredBorder(props),
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              minHeight: 'var(--hit-area-standard)',
              padding: '0 var(--space-4)',
              background: colourCss(props.bgColor) ?? 'var(--canvas-paper-ink)',
              color: colourCss(props.textColor) ?? 'var(--canvas-paper)',
              borderRadius: typeof props.radius === 'number' ? props.radius : 'var(--radius-control)',
              fontSize: fontSizeCss(props.fontSize) ?? '14px',
              fontWeight: (props.fontWeight as number) ?? 500,
              width: 'fit-content',
            }}
          >
            <CanvasText node={element} store={store} text={typeof props.label==='string'?props.label:'Button'} preview={false}/>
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
              background: colourCss(props.bgColor) ?? 'var(--canvas-paper)',
              borderRadius: typeof props.radius === 'number' ? props.radius : 'var(--radius-dialog)',
              ...authoredShadow(props.shadow),
              ...(authoredBorder(props) ?? { border: '1px solid var(--canvas-paper-ink)' }),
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
              background: colourCss(props.bgColor) ?? 'transparent',
              borderRadius: 'var(--radius-dialog)',
              alignItems: 'center',
              borderTop: '1px solid var(--canvas-paper-ink)',
              borderBottom: '1px solid var(--canvas-paper-ink)',
            }}
          >
            {Array.isArray(props.items)
              ? (props.items as Array<{ label?: string }>).map((item, i) => (
                  <span key={i} style={{ fontSize: '14px', color: 'var(--canvas-paper-ink)' }}>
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
              background: colourCss(props.bgColor) ?? 'transparent',
              borderRadius: 'var(--radius-dialog)',
              border: '1px solid var(--canvas-paper-ink)',
            }}
          >
            {Array.isArray(props.fields)
              ? (props.fields as Array<{ label?: string; type?: string }>).map((field, i) => (
                  <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
                    <span style={{ fontSize: 'var(--type-data)', color: 'var(--canvas-paper-ink)' }}>
                      {typeof field?.label === 'string' ? field.label : 'Field'}
                    </span>
                    <div style={{ minHeight: 'var(--hit-area)', border: '1px solid var(--canvas-paper-ink)', borderRadius: 'var(--radius-control)' }} />
                  </div>
                ))
              : null}
            <div
              style={{
                minHeight: 'var(--hit-area-standard)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'var(--canvas-paper-ink)',
                color: 'var(--canvas-paper)',
                borderRadius: 'var(--radius-control)',
                fontSize: '14px',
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
              width: typeof props.width === 'number' ? props.width : undefined,
              maxWidth: '100%',
              height: typeof props.height === 'number' ? props.height : undefined,
              minHeight: props.height ? undefined : 120,
              background: 'var(--canvas-paper)',
              border: '1px solid var(--canvas-paper-ink)',
              borderRadius: 'var(--radius-dialog)',
              color: 'var(--canvas-paper-ink)',
              fontSize: 'var(--type-data)',
            }}
          >
            <CanvasImage store={store} props={props}/>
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
      {resizeError&&<small role="alert">{resizeError}</small>}
      {page === undefined ? (
        <div style={{ padding: 'var(--space-7)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)', minHeight: '100%', justifyContent: 'center' }}>
          <div style={{ color: 'var(--text-secondary)', fontSize: 'var(--type-body)', fontFamily: 'var(--font-sans)' }}>No active screen</div>
        </div>
      ) : sections.length === 0 ? (
        <div style={{ padding: 'var(--space-7)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--space-4)', minHeight: '100%', justifyContent: 'center' }}>
          <div
            data-testid="canvas-empty"
            style={{
              width: '80%',
              minHeight: 160,
              border: 'var(--border-width) dashed var(--border)',
              borderRadius: 'var(--radius-dialog)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 'var(--space-3)',
              color: 'var(--text-secondary)',
              fontSize: 'var(--type-body)',
            }}
          >
            <span>No sections on this page yet</span>
            {hasSpec && onGenerate && (
              <Button variant="accent" onClick={(e) => { e.stopPropagation(); onGenerate() }} data-testid="canvas-generate">
                Generate from blueprint
              </Button>
            )}
            {!hasSpec && onOpenBlueprint && (
              <Button variant="accent" onClick={(e) => { e.stopPropagation(); onOpenBlueprint() }} data-testid="canvas-open-blueprint">
                Open Blueprint
              </Button>
            )}
            {!hasSpec && !onOpenBlueprint && (
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                No blueprint yet — open Blueprint mode to define this page.
              </span>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={artboardRef}
          data-testid="artboard"
          className="quil-artboard"
          style={{
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top center',
            margin: '40px auto',
            width: viewportWidth ? `${viewportWidth}px` : 'fit-content',
            minWidth: viewportWidth ? `${viewportWidth}px` : 'min(720px, 100%)',
            position: 'relative',
            background: 'var(--canvas-paper)',
            color: 'var(--canvas-paper-ink)',
            padding: '40px',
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
          {overlay && (
            // Selection overlay: same coordinate space as the artboard (boxFor
            // divides by the shared zoom), 1px accent outline, pointer-events
            // none, no shadow or glow.
            <div
              data-testid="selection-overlay"
              data-resize-element={active?.id}
              onClick={event=>event.stopPropagation()}
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: overlay.left,
                top: overlay.top,
                width: overlay.width,
                height: overlay.height,
                outline: '1px solid var(--accent)',
                pointerEvents: 'none',
              }}
            >
              {handles.map(h=>{
                const horizontal=h.edge==='left'||h.edge==='right'
                return <span key={h.edge} data-resize-property={h.property} data-handle-edge={h.edge}
                  title={'Drag to adjust '+(h.property==='fontSize'?'font size':h.property)}
                  style={{position:'absolute',pointerEvents:'auto',touchAction:'none',cursor:horizontal?'ew-resize':'ns-resize',background:'var(--accent)',border:'var(--border-width) solid var(--panel)',width:'var(--space-3)',height:'var(--space-3)',borderRadius:'var(--radius-control)',left:h.edge==='left'?0:h.edge==='right'?'100%':'50%',top:h.edge==='top'?0:h.edge==='bottom'?'100%':'50%',transform:'translate(-50%, -50%)'}}/>
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
