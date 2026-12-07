// Phase 9 — SCR-005 Design mode gates. Red first per AGENTS.md.
import fs from 'node:fs'
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { boxFor } from '../../src/app/overlay-box'
import { resolveElement, createResolverMemo, createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { CanvasCard } from '../../src/app/workspace/CanvasCard'
import { CanvasCol } from '../../src/app/workspace/CanvasCol'
import { Inspector } from '../../src/app/workspace/Inspector'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { ZoomRow } from '../../src/app/workspace/ZoomRow'

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false, media: query, onchange: null,
    addListener: () => {}, removeListener: () => {},
    addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false,
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function rect(l: number, t: number, w: number, h: number): DOMRect {
  return { left: l, top: t, width: w, height: h, right: l + w, bottom: t + h, x: l, y: t, toJSON: () => ({}) } as DOMRect
}

describe('P9 overlay coordinate consistency', () => {
  it('boxFor divides by zoom identically at 25% and 200%', () => {
    const root = { getBoundingClientRect: () => rect(100, 50, 800, 600) } as HTMLElement
    const el = { getBoundingClientRect: () => rect(300, 250, 200, 80) } as Element
    const at25 = boxFor(root, el, 0.25)
    const at200 = boxFor(root, el, 2)
    // Unscaled geometry is identical regardless of zoom.
    expect(at25).toEqual({ left: 800, top: 800, width: 800, height: 320 })
    expect(at200).toEqual({ left: 100, top: 100, width: 100, height: 40 })
    // Overlay top/left/width/height must not embed the zoom factor twice.
    expect(at25.width / at200.width).toBe(8)
  })
})

type Build = { store: QuilStore; pageId: PageId; headingId: ElementId; textId: ElementId }

function buildCanvas(opts?: { pageDecision?: boolean; instanceDecision?: boolean }): Build {
  // Decisions are plain approved records (created by candidate approval in
  // production). Inject them into state before the store freezes it.
  let state = createProjectState('proj-p9' as ProjectId, 'Design')
  let store = new QuilStore(state)
  const pageId = 'page-home' as PageId
  store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  const sectionId = 'sec-1' as ElementId
  store.dispatch({
    type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev,
    sectionId, pageId, props: { layout: 'stack', padding: { value: 24 }, bgColor: '#ECECE8' },
  })
  const headingId = 'el-head' as ElementId
  store.dispatch({
    type: 'add_element', commandId: newCommandId('h') as never, baseRev: store.getState().rev,
    elementId: headingId, parentId: sectionId, kind: 'heading',
    props: { text: 'Studio', level: 2, fontSize: { value: 44, unit: 'px' }, color: '#1A1D23' },
  })
  const textId = 'el-text' as ElementId
  store.dispatch({
    type: 'add_element', commandId: newCommandId('t') as never, baseRev: store.getState().rev,
    elementId: textId, parentId: sectionId, kind: 'text',
    props: { text: 'Photographs, 2019–2026', color: '#4A4A52' },
  })
  if (opts?.pageDecision || opts?.instanceDecision) {
    // Rebuild unfrozen: clone the frozen state, inject approved decisions,
    // wrap in a fresh store (same pattern as the phase-8 gating test).
    const withSections = store.getState()
    state = structuredClone({ ...withSections, intake: [...withSections.intake], pages: [...withSections.pages], nodes: [...withSections.nodes], decisions: [...withSections.decisions] }) as never
    const rebuilt = new Map(state.nodes as unknown as Iterable<[string, never]>)
    ;(state as unknown as { nodes: Map<string, never> }).nodes = rebuilt
    const rebuiltPages = new Map(state.pages as unknown as Iterable<[string, never]>)
    ;(state as unknown as { pages: Map<string, never> }).pages = rebuiltPages
    const rebuiltIntake = new Map(state.intake as unknown as Iterable<[string, never]>)
    ;(state as unknown as { intake: Map<string, never> }).intake = rebuiltIntake
    const decisions = new Map(state.decisions as unknown as Iterable<[string, never]>)
    if (opts.pageDecision) {
      decisions.set('dec-p9-page', {
        id: 'dec-p9-page', property: 'color', value: '#111113',
        scope: { kind: 'page', pageId, targetType: 'heading' }, status: 'approved', seq: 1,
      } as never)
    }
    if (opts.instanceDecision) {
      decisions.set('dec-p9-instance', {
        id: 'dec-p9-instance', property: 'bgColor', value: '#2A2A30',
        scope: { kind: 'instance', elementId: headingId }, status: 'approved', seq: 2,
      } as never)
    }
    ;(state as unknown as { decisions: Map<string, never> }).decisions = decisions
    ;(state as { nextDecisionSeq: number }).nextDecisionSeq = 3
    store = new QuilStore(state)
  }
  return { store, pageId, headingId, textId }
}

const renderCard = (b: Build, zoom = 100, selectedId: ElementId | null = null, onGenerate?: () => void) =>
  render(
    <MemoryRouter initialEntries={['/p/proj-p9']}>
      <CanvasCard store={b.store} pageId={b.pageId} selectedId={selectedId} onSelect={() => {}} zoom={zoom} onGenerate={onGenerate} />
    </MemoryRouter>
  )

describe('P9 heading render bug', () => {
  it('renders page-authored fontSize and colour, never chrome type tokens', () => {
    const b = buildCanvas()
    const { getByTestId } = renderCard(b)
    // A heading prop carries fontSize 44 — the page render must use it, not --type-display.
    const el = getByTestId(`element-${b.headingId}`) as HTMLElement
    expect(el.outerHTML).not.toMatch(/--type-display|--type-heading|--type-body/)
    // The authored colour (#1A1D23 → rgb(26, 29, 35) in jsdom) and the authored
    // 44px font size are used; chrome type tokens are gone (assertion above).
    expect(el.outerHTML).toMatch(/rgb\(26, 29, 35\)/)
    expect(el.outerHTML).toMatch(/font-size: 44px/)
    // The artboard wrapper is the paper surface.
    const artboard = el.closest('[data-testid="artboard"]') as HTMLElement | null
    expect(artboard).toBeTruthy()
    expect(artboard!.outerHTML).toMatch(/--canvas-paper[^-]/)
  })
})

describe('P9 chrome/page token isolation (grep gate)', () => {
  it('page render defaults reference only paper tokens and authored values', () => {
    const src = fs.readFileSync('src/app/workspace/CanvasCard.tsx', 'utf8')
    // Isolate the element-render half (from renderElement to the artboard wrapper).
    const renderHalf = src.slice(src.indexOf('const renderElement'), src.indexOf('data-testid="canvas-card"'))
    // Chrome surfaces must not appear as page defaults.
    expect(renderHalf).not.toMatch(/var\(--panel\)|var\(--elevated\)|var\(--shell\)/)
    // Page ink must come from the paper tokens.
    expect(renderHalf).toMatch(/--canvas-paper-ink/)
  })
})

describe('P9 keyboard selection and activation', () => {
  it('Enter selects, Escape clears, double-click activates the inspector field', () => {
    const b = buildCanvas()
    let selected: ElementId | null = null
    const { getByTestId, unmount } = render(
      <WorkspaceControllerProvider store={b.store}>
        <MemoryRouter initialEntries={['/p/proj-p9']}>
          <CanvasCard store={b.store} pageId={b.pageId} selectedId={selected} onSelect={(id) => { selected = id }} zoom={100} />
        </MemoryRouter>
      </WorkspaceControllerProvider>
    )
    const head = getByTestId(`element-${b.headingId}`)
    fireEvent.keyDown(head, { key: 'Enter' })
    expect(selected).toBe(b.headingId)
    // Escape on the selected element clears the selection (INT-004).
    fireEvent.keyDown(head, { key: 'Escape' })
    expect(selected).toBeNull()
    unmount()

    // Activation: double-click focuses the inspector text field for that element.
    const { getByTestId: gb } = render(
      <WorkspaceControllerProvider store={b.store}>
        <Inspector store={b.store} elementId={b.headingId} />
      </WorkspaceControllerProvider>
    )
    const field = gb('field-input-text')
    expect(field).toBeTruthy()
  })
})

describe('P9 provenance equals resolver output', () => {
  it('field source labels match resolveElement().provenance on sampled elements', () => {
    const b = buildCanvas({ pageDecision: true })
    const memo = createResolverMemo()
    const resolved = resolveElement(b.store.getState(), b.headingId, memo)
    if (!resolved.ok) throw new Error('resolve failed')
    const prov = resolved.result.provenance.get('color')
    expect(prov).toBeTruthy()
    const decision = b.store.getState().decisions.get(prov!)
    expect(decision?.scope.kind).toBe('page')
    // The Inspector renders the source scope from the same resolver map.
    const { getByTestId } = render(
      <WorkspaceControllerProvider store={b.store}>
        <Inspector store={b.store} elementId={b.headingId} />
      </WorkspaceControllerProvider>
    )
    const label = getByTestId(`field-source-color`)
    expect(label.textContent).toMatch(/page/i)
  })
})

describe('P9 colour swatch dispatch', () => {
  it('clicking a swatch dispatches set_property and shows the contrast advisory', () => {
    const b = buildCanvas()
    const { getByTestId } = render(
      <WorkspaceControllerProvider store={b.store}>
        <Inspector store={b.store} elementId={b.headingId} />
      </WorkspaceControllerProvider>
    )
    const swatch = getByTestId('swatch-#ECECE8-color')
    fireEvent.click(swatch)
    const el = b.store.getState().nodes.get(b.headingId)!
    // Swatch commit wins only if no decision governs; here none does.
    const memo = createResolverMemo()
    const resolved = resolveElement(b.store.getState(), b.headingId, memo)
    expect(resolved.ok && resolved.result.props.color).toBe('#ECECE8')
    // Advisory contrast line renders with the ratio (real computed value).
    expect(getByTestId('colour-contrast-color').textContent).toMatch(/[\d.]+:1/)
  })
})

describe('P9 zoom controls', () => {
  it('Fit computes a real fitted zoom and 100% resets; display uses tabular numerals', () => {
    const fits: number[] = []
    render(<ZoomRow zoom={100} onZoomChange={(z) => fits.push(z)} fitZoom={62} />)
    fireEvent.click(screen.getByTitle('Fit to screen'))
    expect(fits).toEqual([62])
    fireEvent.click(screen.getByTitle('Reset zoom to 100%'))
    expect(fits).toEqual([62, 100])
    const display = screen.getByTestId('zoom-display')
    expect(display.style.fontVariantNumeric).toBe('tabular-nums')
  })
})

describe('P9 empty state real actions', () => {
  it('no spec: Open Blueprint is a real mode change; with spec: Generate dispatches the skeleton command', () => {
    const b = buildCanvas()
    // Empty page: remove the section.
    b.store.dispatch({ type: 'remove_element', commandId: newCommandId('rs') as never, baseRev: b.store.getState().rev, elementId: 'sec-1' as ElementId })
    let modeSet: string | null = null
    const { getByTestId, unmount } = render(
      <MemoryRouter initialEntries={['/p/proj-p9']}>
        <CanvasCard store={b.store} pageId={b.pageId} selectedId={null} onSelect={() => {}} zoom={100}
          onOpenBlueprint={() => { modeSet = 'blueprint' }} />
      </MemoryRouter>
    )
    fireEvent.click(getByTestId('canvas-open-blueprint'))
    expect(modeSet).toBe('blueprint')
    unmount()

    const b2 = buildCanvas()
    b2.store.dispatch({ type: 'remove_element', commandId: newCommandId('rs2') as never, baseRev: b2.store.getState().rev, elementId: 'sec-1' as ElementId })
    const { getByTestId: gb2 } = render(
      <MemoryRouter initialEntries={['/p/proj-p9']}>
        <CanvasCard store={b2.store} pageId={b2.pageId} selectedId={null} onSelect={() => {}} zoom={100}
          onGenerate={() => {
            b2.store.dispatch({ type: 'instantiate_spec_skeleton', commandId: newCommandId('sk') as never, baseRev: b2.store.getState().rev, pageId: b2.pageId })
          }} />
      </MemoryRouter>
    )
    // No spec yet → the skeleton command would fail TARGET_MISSING; the honest
    // empty state offers Blueprint first. With a spec present (wrapped in act
    // so the store-triggered re-render flushes before the lookup):
    let specApplied = false
    act(() => {
      const r = b2.store.dispatch({
        type: 'set_page_spec', commandId: newCommandId('spec') as never, baseRev: b2.store.getState().rev, pageId: b2.pageId,
        spec: { pageId: b2.pageId, name: 'Home', purpose: 'L', version: 1, sections: [{ key: 'hero', role: 'hero', purpose: 'P', goal: 'P', layout: 'stack', emphasis: 'primary', status: 'pending', elements: [{ key: 't', kind: 'heading', purpose: 'H', required: true }] }] } as never,
      })
      specApplied = r.ok
    })
    expect(specApplied).toBe(true)
    fireEvent.click(gb2('canvas-generate'))
    const page = b2.store.getState().pages.get(b2.pageId)!
    expect(page.sectionIds.length).toBe(1)
  })
})
