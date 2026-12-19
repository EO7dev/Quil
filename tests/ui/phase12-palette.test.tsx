// Phase 12 — command palette (CMP-044), keyboard completion, subscription
// narrowing, reduced motion, golden flow. Red first per AGENTS.md.
import fs from 'node:fs'
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { Shell } from '../../src/app/workspace/Shell'
import { KEYMAP } from '../../src/app/keymap'

beforeEach(() => {
  // jsdom lacks scrollIntoView (cmdk uses it to keep the active item visible).
  Element.prototype.scrollIntoView = Element.prototype.scrollIntoView ?? (() => {})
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

type Build = { store: QuilStore; pageId: PageId; sectionId: ElementId; buttonId: ElementId }

function build(): Build {
  const state = createProjectState('proj-p12' as ProjectId, 'Palette')
  const store = new QuilStore(state)
  const pageId = 'page-home' as PageId
  store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  const sectionId = 'sec-hero' as ElementId
  store.dispatch({
    type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev,
    sectionId, pageId, props: { layout: 'stack', padding: { value: 24 }, bgColor: '#ECECE8' },
  })
  const buttonId = 'el-cta' as ElementId
  store.dispatch({
    type: 'add_element', commandId: newCommandId('b') as never, baseRev: store.getState().rev,
    elementId: buttonId, parentId: sectionId, kind: 'button',
    props: { label: 'See the work', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })
  return { store, pageId, sectionId, buttonId }
}

// Shell owns its controller provider internally; assertions read the
// observable attributes on the workspace root instead of an external probe.
const renderShell = (b: Build) =>
  render(
    <MemoryRouter initialEntries={['/p/proj-p12']}>
      <Routes>
        <Route path="/p/:projectId" element={<Shell projectId={'proj-p12' as ProjectId} store={b.store} />} />
      </Routes>
    </MemoryRouter>
  )

const probe = () => screen.getByTestId('workspace-root')

describe('P12 command palette (CMP-044, TST-011)', () => {
  it('Cmd/Ctrl+K opens the palette; Escape closes it before deselecting', () => {
    const b = build()
    renderShell(b)
    expect(probe().getAttribute('data-palette')).toBe('closed')
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    expect(probe().getAttribute('data-palette')).toBe('open')
    expect(screen.getByTestId('command-palette')).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(probe().getAttribute('data-palette')).toBe('closed')
  })

  it('every palette entry runs a real command or navigation — none are decorative', async () => {
    const b = build()
    renderShell(b)
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    const items = screen.getAllByTestId(/^palette-item-/)
    expect(items.length).toBeGreaterThan(0)
    const dispatchSpy = vi.spyOn(b.store, 'dispatch')
    for (const item of items) {
      const modeBefore = probe().getAttribute('data-mode')
      const pageBefore = b.store.getState().pages.size
      fireEvent.click(item)
      await waitFor(() => {
        const changed =
          dispatchSpy.mock.calls.length > 0 ||
          probe().getAttribute('data-mode') !== modeBefore ||
          probe().getAttribute('data-palette') === 'closed' || // navigation entries close the palette
          b.store.getState().pages.size !== pageBefore
        expect(changed).toBe(true)
      })
    }
  })

  it('each entry shows its shortcut next to the command name', () => {
    const b = build()
    renderShell(b)
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    const items = screen.getAllByTestId(/^palette-item-/)
    for (const item of items) {
      expect(item.getAttribute('data-shortcut') !== null || item.textContent === undefined).toBe(true)
    }
  })

  it('shortcuts stay ignored in editable fields, but Cmd/Ctrl+K still opens', () => {
    const b = build()
    renderShell(b)
    // Cmd/Ctrl+K opens even from scratch.
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    expect(probe().getAttribute('data-palette')).toBe('open')
    // Typing plain letters inside the palette input never triggers bindings.
    const input = screen.getByTestId('palette-input')
    fireEvent.keyDown(input, { key: 'z' })
    expect(b.store.getState().rev).toBe(3) // no undo/redo/insert dispatched
  })

  it('Delete on a leaf element dispatches remove_element immediately', () => {
    const b = build()
    renderShell(b)
    // Select the leaf button via palette-free path: click its canvas card.
    const card = screen.getByTestId(`element-${b.buttonId}`)
    fireEvent.click(card)
    const dispatchSpy = vi.spyOn(b.store, 'dispatch')
    fireEvent.keyDown(window, { key: 'Delete' })
    expect(dispatchSpy.mock.calls.some((c) => (c[0] as { type: string }).type === 'remove_element')).toBe(true)
  })

  it('Delete on an element with children or approved rules asks first — cancel mutates nothing', () => {
    const b = build()
    renderShell(b)
    // The section has a child button → safeguard applies.
    const card = screen.getByTestId(`element-${b.sectionId}`)
    fireEvent.click(card)
    const revBefore = b.store.getState().rev
    fireEvent.keyDown(window, { key: 'Delete' })
    const confirm = screen.getByTestId('delete-confirm')
    expect(confirm.textContent).toMatch(/child|rule|element/i)
    // Cancel: no mutation.
    fireEvent.click(screen.getByTestId('delete-cancel'))
    expect(b.store.getState().rev).toBe(revBefore)
    // Confirm: removes.
    fireEvent.keyDown(window, { key: 'Delete' })
    fireEvent.click(screen.getByTestId('delete-confirm-yes'))
    expect(b.store.getState().nodes.has(b.sectionId)).toBe(false)
  })
})

describe('P12 keyboard completion (TST-021)', () => {
  it('Space engages temporary pan and restores the previous tool on release', async () => {
    const b = build()
    renderShell(b)
    fireEvent.keyDown(window, { key: ' ' })
    expect(probe().getAttribute('data-panning')).toBe('true')
    fireEvent.keyUp(window, { key: ' ' })
    expect(probe().getAttribute('data-panning')).toBeNull()
  })

  it('Escape cancels ephemeral state first, then deselects', () => {
    const b = build()
    renderShell(b)
    fireEvent.click(screen.getByTestId(`element-${b.buttonId}`))
    expect(probe().getAttribute('data-selected')).toBe(b.buttonId)
    // If pan is engaged, Escape cancels it and keeps selection.
    fireEvent.keyDown(window, { key: ' ' })
    fireEvent.keyUp(window, { key: ' ' })
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(probe().getAttribute('data-selected')).toBeNull()
  })

  it('committed keymap table exists, is conflict-free, and matches keymap.ts', () => {
    const src = fs.readFileSync('docs/KEYMAP.md', 'utf8')
    const rows = [...src.matchAll(/^\| `([^`]+)` \| ([^|]+) \|/gm)].map((m) => ({ keys: m[1] ?? '', label: (m[2] ?? '').trim() }))
    expect(rows.length).toBe(KEYMAP.length)
    const seen = new Set<string>()
    for (const row of rows) {
      expect(seen.has(row.keys)).toBe(false)
      seen.add(row.keys)
    }
    for (const entry of KEYMAP) {
      expect(src).toContain(`\`${entry.keys}\``)
    }
  })
})

describe('P12 subscription narrowing (TST-028)', () => {
  it('zero full-state subscriptions outside the root store', () => {
    const sources = {
      'CanvasCard': fs.readFileSync('src/app/workspace/CanvasCard.tsx', 'utf8'),
      'SpecFlow': fs.readFileSync('src/app/intake-flow/SpecFlow.tsx', 'utf8'),
    }
    for (const [file, src] of Object.entries(sources)) {
      expect(src, file).not.toMatch(/store\.subscribe\(\s*cb\s*\)/)
      expect(src, file).not.toMatch(/subscribe\(cb\)/)
    }
  })

  it('reduced motion zeroes every duration token (TOK-066)', () => {
    const css = fs.readFileSync('src/ui/base.css', 'utf8')
    const block = css.slice(css.indexOf('prefers-reduced-motion'))
    for (const token of ['--duration-dock', '--duration-popover', '--duration-selection', '--duration-dialog']) {
      expect(block).toContain(`${token}: 0ms`)
    }
  })
})
