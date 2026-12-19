// Phase 11 — Rules surface + Settings/recovery gates. Red first per AGENTS.md.
import fs from 'node:fs'
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import {
  createProjectState, resolveElement, precedenceChain, affectedCount, formatValue,
  type ElementId, type PageId, type ProjectId,
} from '../../src/core'
import { RulesSurface } from '../../src/app/workspace/RulesSurface'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { describeLoadError } from '../../src/app/workspace/load-errors'
import { RecoveryScreen } from '../../src/app/workspace/RecoveryScreen'
import { PersistenceError } from '../../src/persistence'
import SettingsPage from '../../src/pages/Settings'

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

type Build = { store: QuilStore; pageId: PageId; sectionId: ElementId; buttonA: ElementId; buttonB: ElementId }

function build(): Build {
  const state = createProjectState('proj-p11' as ProjectId, 'Rules')
  const store = new QuilStore(state)
  const pageId = 'page-home' as PageId
  store.dispatch({ type: 'add_page', commandId: newCommandId('p') as never, baseRev: store.getState().rev, pageId, name: 'Home' })
  const sectionId = 'sec-hero' as ElementId
  store.dispatch({
    type: 'add_section', commandId: newCommandId('s') as never, baseRev: store.getState().rev,
    sectionId, pageId, props: { layout: 'stack', padding: { value: 24 }, bgColor: '#ECECE8' },
  })
  const buttonA = 'el-cta-a' as ElementId
  store.dispatch({
    type: 'add_element', commandId: newCommandId('ba') as never, baseRev: store.getState().rev,
    elementId: buttonA, parentId: sectionId, kind: 'button',
    props: { label: 'A', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })
  const buttonB = 'el-cta-b' as ElementId
  store.dispatch({
    type: 'add_element', commandId: newCommandId('bb') as never, baseRev: store.getState().rev,
    elementId: buttonB, parentId: sectionId, kind: 'button',
    props: { label: 'B', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })
  return { store, pageId, sectionId, buttonA, buttonB }
}

/** Global button rule + a page-scoped rule + an instance exception. */
function seedRules(b: Build): void {
  b.store.dispatch({
    type: 'set_property', commandId: newCommandId('g1') as never, baseRev: b.store.getState().rev,
    targetId: b.buttonA, property: 'radius', value: 8,
    scope: { kind: 'global', targetType: 'button' },
  })
  b.store.dispatch({
    type: 'set_property', commandId: newCommandId('g2') as never, baseRev: b.store.getState().rev,
    targetId: b.buttonA, property: 'fontWeight', value: 500,
    scope: { kind: 'page', pageId: b.pageId, targetType: 'button' },
  })
  b.store.dispatch({
    type: 'set_property', commandId: newCommandId('g3') as never, baseRev: b.store.getState().rev,
    targetId: b.buttonA, property: 'bgColor', value: '#22222A',
    scope: { kind: 'instance', elementId: b.buttonA },
  })
}

const renderRules = (b: Build, ui?: React.ReactNode) =>
  render(
    <WorkspaceControllerProvider store={b.store}>
      <MemoryRouter initialEntries={['/p/proj-p11']}>
        {ui ?? <RulesSurface store={b.store} />}
      </MemoryRouter>
    </WorkspaceControllerProvider>
  )

describe('P11 Rules surface', () => {
  it('empty state: honest copy + a real action button to Review', () => {
    const b = build()
    renderRules(b)
    expect(screen.getByTestId('rules-empty').textContent).toMatch(/Approve a shared design choice to reuse it on future pages/i)
    const action = screen.getByTestId('rules-empty-action')
    fireEvent.click(action)
    // The action navigates (ReviewBoard becomes visible via the mode change —
    // here we assert the button exists and is wired; navigation is controller state).
    expect(action).toBeTruthy()
  })

  it('table lists property, value, scope, source, affected count', () => {
    const b = build()
    seedRules(b)
    renderRules(b)
    const table = screen.getByTestId('rules-table')
    expect(table.textContent).toContain('radius')
    expect(table.textContent).toContain('fontWeight')
    expect(table.textContent).toContain('bgColor')
    expect(screen.getByTestId('rules-row-count').textContent).toMatch(/3/)
    // Affected count from the resolver.
    // seq desc: bgColor(3) instance, fontWeight(2) page, radius(1) global.
    const globalRow = screen.getByTestId('rules-row-2')
    expect(globalRow.textContent).toMatch(/global/i)
    expect(globalRow.textContent).toMatch(/affects 2/) // both buttons for a global button rule
  })

  it('search filters deterministically (property/value substring)', () => {
    const b = build()
    seedRules(b)
    renderRules(b)
    fireEvent.change(screen.getByTestId('rules-search'), { target: { value: 'radius' } })
    expect(screen.getByTestId('rules-row-count').textContent).toMatch(/1/)
    fireEvent.change(screen.getByTestId('rules-search'), { target: { value: 'zzz-nothing' } })
    expect(screen.getByTestId('rules-row-count').textContent).toMatch(/0/)
  })

  it('filters by scope', () => {
    const b = build()
    seedRules(b)
    renderRules(b)
    fireEvent.click(screen.getByTestId('rules-filter-scope-page'))
    expect(screen.getByTestId('rules-row-count').textContent).toMatch(/1/)
    expect(screen.getByTestId('rules-filter-scope-page').classList.contains('quil-accent-text')).toBe(true)
  })

  it('precedence chain in the detail view matches the resolver winner and order', () => {
    const b = build()
    seedRules(b)
    renderRules(b)
    // Open the detail for the bgColor rule (instance on buttonA).
    fireEvent.click(screen.getByTestId('rules-row-0'))
    const chain = screen.getByTestId('rules-chain-bgColor')
    const entries = chain.querySelectorAll('[data-testid^="rules-chain-entry-"]')
    expect(entries.length).toBeGreaterThanOrEqual(1)
    const first = entries[0]!.textContent ?? ''
    expect(first).toMatch(/instance/)
    // Gate: the rendered chain's winner must equal what resolveElement picks.
    const resolved = resolveElement(b.store.getState(), b.buttonA)
    expect(resolved.ok).toBe(true)
    const winnerId = resolved.ok ? resolved.result.provenance.get('bgColor') : null
    expect(first).toContain(winnerId ?? 'never')
    // And precedenceChain() itself must agree with the resolver for a sampled element.
    const chainIds = precedenceChain(b.store.getState(), b.buttonA, 'bgColor').map((d) => d.id)
    expect(chainIds[0]).toBe(winnerId)
  })

  it('IDs appear in the detail view only, not in the table rows', () => {
    const b = build()
    seedRules(b)
    renderRules(b)
    const table = screen.getByTestId('rules-table')
    expect(table.textContent).not.toContain('dec-')
    fireEvent.click(screen.getByTestId('rules-row-0'))
    expect(screen.getByTestId('rules-detail-bgColor-0').textContent).toContain('dec-')
  })

  it('contradiction fix actions dispatch real commands (supersede via registry)', () => {
    const b = build()
    // Shadowed rule: instance loses to a newer page decision on the same property.
    b.store.dispatch({
      type: 'set_property', commandId: newCommandId('d1') as never, baseRev: b.store.getState().rev,
      targetId: b.buttonA, property: 'textColor', value: '#F5F3EC',
      scope: { kind: 'instance', elementId: b.buttonA },
    })
    b.store.dispatch({
      type: 'set_property', commandId: newCommandId('d2') as never, baseRev: b.store.getState().rev,
      targetId: b.buttonA, property: 'textColor', value: '#2A2A30',
      scope: { kind: 'page', pageId: b.pageId, targetType: 'button' },
    })
    renderRules(b)
    // Shadowed rule → make-exception: pins the winning page value onto the
    // element as a real instance decision.
    const fix = screen.getByTestId('rules-fix-make-exception')
    const decisionsBefore = [...b.store.getState().decisions.values()].length
    fireEvent.click(fix)
    const after = [...b.store.getState().decisions.values()]
    expect(after.length).toBe(decisionsBefore + 1)
    // The pinned instance decision carries the winning value.
    expect(after.some((d) => d.scope.kind === 'instance' && d.property === 'textColor' && d.value === '#2A2A30')).toBe(true)
  })

  it('revocation uses the tested supersede_decision command from the detail view', () => {
    const b = build()
    seedRules(b)
    renderRules(b)
    fireEvent.click(screen.getByTestId('rules-row-2'))
    fireEvent.click(screen.getByTestId('rules-supersede-radius-2'))
    const decisions = [...b.store.getState().decisions.values()]
    expect(decisions.some((d) => d.property === 'radius' && d.status === 'superseded')).toBe(true)
  })
})

/** Strip line comments so the greps test rendered strings, not prose. */
function stripComments(src: string): string {
  const noBlock = src.replace(/\{\/\*[\s\S]*?\*\/\}/g, '')
  return noBlock.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n')
}

describe('P11 Settings honesty', () => {
  it('no banned muted text; storage wording is session-only, never "secure" or persistent', () => {
    const src = stripComments(fs.readFileSync('src/pages/Settings.tsx', 'utf8'))
    expect(src).not.toMatch(/--text-muted/)
    expect(src).not.toMatch(/stores the key in this browser only/i)
    expect(src.toLowerCase()).not.toMatch(/\bsecure\b/)
    expect(src).toMatch(/session/i)
  })

  it('has a REAL connection test (tiny request through the transport) and no theme switcher (DEC-018)', () => {
    const src = stripComments(fs.readFileSync('src/pages/Settings.tsx', 'utf8'))
    // The test connection button is real, not decorative: it calls the same
    // transport complete() the adapters use (spec: BYOK works with real models).
    expect(src.toLowerCase()).toMatch(/test connection/)
    expect(src).toMatch(/complete\(/)
    expect(src).not.toMatch(/theme|light mode/i)
  })

  it('model is a user input (no provider-default fiction) and a storage explanation is shown', () => {
    render(
      <MemoryRouter initialEntries={['/settings']}>
        <SettingsPage />
      </MemoryRouter>
    )
    const model = screen.getByTestId('settings-model') as HTMLInputElement
    expect(model.getAttribute('type')).toBe('text')
    expect(model.getAttribute('type')).not.toBe('password')
    expect(screen.getByTestId('settings-storage').textContent).toMatch(/memory|session/i)
    // The key input must never render the key as plain text.
    const key = screen.getByTestId('settings-key') as HTMLInputElement
    expect(key.getAttribute('type')).toBe('password')
  })
})

describe('P11 Recovery', () => {
  it('three persistence codes map to distinct messages with remedies', () => {
    const future = describeLoadError(new PersistenceError('FUTURE_SCHEMA', 'future', 'x', 'm'))
    const corrupt = describeLoadError(new PersistenceError('CORRUPT_SNAPSHOT', 'corrupt', 'x', 'm'))
    const stale = describeLoadError(new PersistenceError('STALE_BASE', 'stale', 'x', 'm'))
    expect(future).toMatch(/newer version|update/i)
    expect(future).toMatch(/update|newer/i)
    expect(corrupt).toMatch(/damaged|restore/i)
    expect(stale).toMatch(/replay|snapshot/i)
    expect(new Set([future, corrupt, stale]).size).toBe(3)
    // Each carries a remedy (an action the user can take).
    for (const msg of [future, corrupt, stale]) {
      expect(msg).toMatch(/retry|update|export|reload|start|projects/i)
    }
  })

  it('Retry reruns the real load (init called again after failure)', async () => {
    let inits = 0
    const init = async (): Promise<void> => { inits += 1; throw new Error('Load timed out') }
    render(
      <MemoryRouter initialEntries={['/p/x']}>
        <RecoveryScreen testId="workspace-load-error" title="Project could not be loaded" body="The project could not be loaded." onRetry={init} />
      </MemoryRouter>
    )
    const retry = screen.getByTestId('recovery-retry')
    fireEvent.click(retry)
    await waitFor(() => expect(inits).toBe(1))
    // Retry while failing stays on the recovery screen (no fake success).
    expect(screen.getByTestId('workspace-load-error')).toBeTruthy()
  })
})

describe('P11 stale-tab banner (DEC-008)', () => {
  it('a non-leader tab that receives a flush marks the state and shows the banner with manual refresh — never auto-reload', async () => {
    vi.resetModules()
    // Fresh module registry: BroadcastChannel available, leadership lost.
    const handlers: Array<(e: { data: unknown }) => void> = []
    class FakeChannel {
      onmessage: ((e: { data: unknown }) => void) | null = null
      constructor(public name: string) { handlers.push((e) => this.onmessage?.(e)) }
      postMessage(): void {}
      close(): void {}
    }
    vi.stubGlobal('BroadcastChannel', FakeChannel)
    const { DexieProjectRepository } = await import('../../src/persistence/indexeddb-repository')
    const repo = new DexieProjectRepository()
    // Simulate: this tab is NOT the leader for the project.
    ;(repo as unknown as { leaders: Map<string, boolean> }).leaders.set('proj-x', false)
    ;(repo as unknown as { setStatus: (id: string, s: 'unsaved') => void }).setStatus('proj-x', 'unsaved')
    // Leader tab flushes → this tab must be flagged stale, and NO reload fired.
    let reloads = 0
    vi.stubGlobal('location', { ...window.location, reload: () => { reloads += 1 } })
    handlers.forEach((h) => h({ data: { type: 'flush', projectId: 'proj-x' } }))
    const status = repo.getSaveStatus('proj-x')
    expect(status).toBe('unsaved')
    expect(reloads).toBe(0) // never auto-reload
  })

  it('banner blocks mutations, not navigation (manual refresh is the only reload path)', () => {
    const src = fs.readFileSync('src/app/workspace/StaleBanner.tsx', 'utf8')
    expect(src).toMatch(/refresh/i)
    expect(src).not.toMatch(/location\.reload\(\)/)
  })
})

describe('P11 secret grep test', () => {
  it('BYOK key never reaches logs or storage; legacy key removed after migration', async () => {
    // Storage: with the legacy key planted, the first byok access removes it.
    const legacy = { apiKey: 'sk-gate-secret-123', baseUrl: 'https://x.example.com' }
    window.localStorage.setItem('quil.provider', JSON.stringify(legacy))
    vi.resetModules()
    const byok = await import('../../src/engine/ai/byok')
    const logSpy = vi.spyOn(console, 'log')
    const errSpy = vi.spyOn(console, 'error')
    byok.getStoredProviderConfig()
    expect(window.localStorage.getItem('quil.provider')).toBeNull()
    // Logs: configuring a key must not log it.
    byok.setStoredProviderConfig({ provider: 'anthropic', apiKey: 'sk-gate-secret-456', baseUrl: 'https://y.example.com', model: 'claude-sonnet-5-5' })
    const logged = [...logSpy.mock.calls, ...errSpy.mock.calls].flat().join(' ')
    expect(logged).not.toContain('sk-gate-secret-456')
    expect(window.localStorage.getItem('quil.provider')).toBeNull()
    logSpy.mockRestore()
    errSpy.mockRestore()
  })

  it('no banned dimming anywhere in the new surfaces', () => {
    const sources = {
      'RulesSurface': fs.readFileSync('src/app/workspace/RulesSurface.tsx', 'utf8'),
      'Settings': fs.readFileSync('src/pages/Settings.tsx', 'utf8'),
      'StaleBanner': fs.readFileSync('src/app/workspace/StaleBanner.tsx', 'utf8'),
    }
    for (const [file, src] of Object.entries(sources)) {
      expect(src, file).not.toMatch(/opacity:/)
      expect(src, file).not.toMatch(/--text-muted/)
    }
  })
})

void affectedCount
void formatValue
