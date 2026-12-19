// Phase 6 — responsive behaviour + focus mode. Red first per AGENTS.md.
// jsdom has no layout engine: breakpoint flags are driven through the
// matchMedia stub (vi.stubGlobal), and overflow/clipping is verified with
// real-browser screenshots by the phase runner, not here.
import { describe, expect, it, afterEach, vi } from 'vitest'
import { act, render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { Shell } from '../../src/app/workspace/Shell'
import { MemoryRouter } from 'react-router-dom'
import { projectRepository } from '../../src/persistence'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

let seq = 0

async function buildStore(projectId = `proj-p6-${++seq}`): Promise<{ store: QuilStore; pageId: PageId; buttonId: ElementId }> {
  const store = new QuilStore(createProjectState(projectId as ProjectId, 'P6'))
  const pageId = 'page-home' as PageId
  const buttonId = 'el-cta' as ElementId
  store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  store.dispatch({ type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev, sectionId: 'sec-hero' as ElementId, pageId, props: { bgColor: '#101014', padding: { value: 24 } } })
  store.dispatch({ type: 'add_element', commandId: newCommandId('e') as never, baseRev: store.getState().rev, elementId: buttonId, parentId: 'sec-hero' as ElementId, kind: 'button', props: { label: 'Go', bgColor: '#1C1C1A', textColor: '#F5F3EC' } })
  // Shell.init() loads from the repository: seed it the way IntakeFlow does
  // (a valid id with no snapshot would be reported not-found — by design).
  await projectRepository.init()
  await projectRepository.writeSnapshot(store.getState().projectId, store.getState())
  return { store, pageId, buttonId }
}

type MediaMatches = (query: string) => boolean

/** Stub matchMedia with live toggling: returns a setter that flips every
 * registered listener, simulating a viewport resize across breakpoints. */
function stubMedia(matchesFor: MediaMatches): { resize: (next: MediaMatches) => void } {
  const listeners = new Set<() => void>()
  let current = matchesFor
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return current(query)
    },
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: (_: string, cb: () => void) => {
      listeners.add(cb)
    },
    removeEventListener: (_: string, cb: () => void) => {
      listeners.delete(cb)
    },
    dispatchEvent: () => false,
  }))
  return {
    resize(next: MediaMatches) {
      current = next
      act(() => listeners.forEach((cb) => cb()))
    },
  }
}

const DESKTOP: MediaMatches = () => false
const COMPACT: MediaMatches = (q) => q.includes('1280')
const NARROW: MediaMatches = (q) => q.includes('1280') || q.includes('1099')
const PHONE: MediaMatches = (q) => q.includes('1280') || q.includes('1099') || q.includes('767')

async function renderShell(store: QuilStore, matches: MediaMatches) {
  const media = stubMedia(matches)
  render(<MemoryRouter><Shell projectId={store.getState().projectId} /></MemoryRouter>)
  // The header can mount before controller subscriptions and initial
  // page selection. Wait for the actual navigation state before clicking.
  await screen.findByTestId('workspace-header')
  await waitFor(() => {
    if (matches === PHONE) {
      expect(screen.getByLabelText(/Toggle project navigation/i).getAttribute('aria-pressed')).toBe('false')
    } else {
      expect(screen.getByTestId('nav-page-page-home').getAttribute('aria-current')).toBe('page')
    }
  })
  return media
}

describe('focus mode (header toggle + Escape exit)', () => {
  it('Escape exits focus mode', async () => {
    const { store } = await buildStore()
    await renderShell(store, DESKTOP)
    fireEvent.click(screen.getByLabelText(/Enter focus mode/i))
    expect(screen.getByLabelText(/Exit focus mode/i)).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.getByLabelText(/Enter focus mode/i)).toBeTruthy()
  })

  it('Escape with an overlay open closes it and returns focus to the toggle trigger', async () => {
    const { store } = await buildStore()
    await renderShell(store, NARROW)
    const toggle = screen.getByLabelText(/Toggle build and inspect dock/i)
    fireEvent.click(toggle)
    // The dock overlay is open.
    expect(screen.getByTestId('dock-overlay')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByTestId('dock-overlay')).toBeNull()
    // Focus returned to the trigger.
    expect(document.activeElement).toBe(toggle)
  })

  it('Escape does nothing while typing in an editable field (F-04 guard)', async () => {
    const { store } = await buildStore()
    await renderShell(store, NARROW)
    fireEvent.click(screen.getByLabelText(/Toggle build and inspect dock/i))
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.getByTestId('dock-overlay')).toBeTruthy()
    input.remove()
  })
})

describe('overlay surfaces (S2: --elevated + 1px border, no shadow)', () => {
  it('the left drawer is elevated with a border and 240px default width', async () => {
    const { store } = await buildStore()
    await renderShell(store, NARROW)
    // The pages drawer is open by default in the overlay regime (browsing
    // stays available); the toggle closes and reopens it.
    fireEvent.click(screen.getByLabelText(/Toggle project navigation/i))
    expect(screen.queryByTestId('left-overlay')).toBeNull()
    fireEvent.click(screen.getByLabelText(/Toggle project navigation/i))
    const drawer = screen.getByTestId('left-overlay')
    expect(drawer.style.background).toContain('var(--elevated)')
    expect(drawer.style.borderRight).toContain('var(--border)')
    expect(drawer.style.width).toBe('240px')
    // No shadow / filter anywhere on the overlay (S2).
    expect(JSON.stringify(drawer.style)).not.toMatch(/shadow|blur|filter/)
  })

  it('panel transitions use the --duration-dock token (160ms, TOK-060)', async () => {
    const { store } = await buildStore()
    await renderShell(store, NARROW)
    fireEvent.click(screen.getByLabelText(/Toggle build and inspect dock/i))
    const overlay = screen.getByTestId('dock-overlay')
    expect(overlay.style.transition).toContain('var(--duration-dock)')
  })
})

describe('narrow-desktop overlay regime (one dock at a time)', () => {
  it('opening one overlay closes the other', async () => {
    const { store } = await buildStore()
    await renderShell(store, NARROW)
    expect(screen.getByTestId('left-overlay')).toBeTruthy() // default open
    fireEvent.click(screen.getByLabelText(/Toggle build and inspect dock/i))
    expect(screen.getByTestId('dock-overlay')).toBeTruthy()
    expect(screen.queryByTestId('left-overlay')).toBeNull()
  })
})

describe('below 768px: sheets for editing + honest limited support', () => {
  it('Design mode shows the limited-support state: what works, what does not', async () => {
    const { store } = await buildStore()
    await renderShell(store, PHONE)
    const limited = screen.getByTestId('design-limited')
    expect(limited.textContent).toMatch(/browse pages/i)
    expect(limited.textContent).toMatch(/blueprint/i)
    expect(limited.textContent).toMatch(/review/i)
    // No claim of mobile precision editing: only the honest refusal.
    expect(limited.textContent).not.toMatch(/precision editing (works|is supported)/i)
    // No canvas in the limited state.
    expect(screen.queryByTestId('canvas-card')).toBeNull()
  })

  it('the limited state switches to Blueprint and Review with real controls', async () => {
    const { store } = await buildStore()
    await renderShell(store, PHONE)
    fireEvent.click(screen.getByTestId('limited-blueprint'))
    expect(screen.getByTestId('centre-blueprint')).toBeTruthy()
    fireEvent.click(screen.getByTestId('mode-design'))
    fireEvent.click(screen.getByTestId('limited-review'))
    expect(screen.getByTestId('centre-review')).toBeTruthy()
  })

  it('the dock opens as a bottom sheet for editing', async () => {
    const { store } = await buildStore()
    await renderShell(store, PHONE)
    fireEvent.click(screen.getByLabelText(/Toggle build and inspect dock/i))
    const sheet = screen.getByTestId('dock-sheet')
    expect(sheet.style.position).toBe('absolute')
    expect(sheet.style.left).toBe('0px')
    expect(sheet.style.right).toBe('0px')
    expect(sheet.style.bottom).toBe('0px')
    // Height is capped — never taller than the viewport.
    expect(sheet.style.maxHeight).toMatch(/vh|%|calc/)
  })

  it('resize across breakpoints loses no workspace state (mode/page/selection)', async () => {
    const { store, pageId } = await buildStore()
    const media = await renderShell(store, DESKTOP)
    // Drive controller state on desktop…
    fireEvent.click(screen.getByTestId(`nav-page-${String(pageId)}`))
    expect(screen.getByTestId(`nav-page-${String(pageId)}`).getAttribute('aria-current')).toBe('page')
    // …then resize through compact → narrow → phone → back to desktop.
    media.resize(COMPACT)
    media.resize(NARROW)
    expect(screen.getByTestId('left-overlay')).toBeTruthy()
    media.resize(PHONE)
    expect(screen.getByTestId('design-limited')).toBeTruthy()
    media.resize(DESKTOP)
    // Mode and active page survive every breakpoint flip.
    expect(screen.getByTestId('centre-design')).toBeTruthy()
    expect(screen.getByTestId(`nav-page-${String(pageId)}`).getAttribute('aria-current')).toBe('page')
    expect(screen.queryByTestId('workspace-not-found')).toBeNull()
  })
})
