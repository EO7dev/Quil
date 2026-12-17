// Unconfigured app — the Connect-a-model contract (SCR-003 revised).
//
// With no valid provider config stored, every AI entry point shows an explicit
// Connect-a-model state linking to Settings, and nothing runs — there is no
// mock provider and no demo mode to fall back to. With a full config stored,
// the gate opens: the real BYOK adapter is constructed on use.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { IntakeFlow } from '../../src/app/intake-flow/IntakeFlow'
import { SpecFlow } from '../../src/app/intake-flow/SpecFlow'
import { GeneratePanel } from '../../src/app/workspace/GeneratePanel'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { setStoredProviderConfig, type ProviderConfig } from '../../src/engine/ai/byok'

const VALID_CONFIG: ProviderConfig = {
  provider: 'anthropic',
  baseUrl: 'https://api.anthropic.com',
  model: 'claude-sonnet-4-5',
  apiKey: 'sk-test-fixture',
}

beforeEach(() => {
  setStoredProviderConfig(null)
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  setStoredProviderConfig(null)
})

describe('unconfigured app → Connect-a-model', () => {
  it('IntakeFlow gate shows the Connect-a-model state linking to Settings, with no way to start', async () => {
    render(
      <MemoryRouter initialEntries={['/new']}>
        <IntakeFlow />
      </MemoryRouter>
    )
    expect(await screen.findByTestId('connect-model')).toBeTruthy()
    expect(screen.getByTestId('connect-model-settings').textContent).toMatch(/Settings/i)
    // No silent start: the engine never runs unconfigured, and there is no
    // demo button either — the mock provider no longer exists.
    expect(screen.queryByText('Start designing')).toBeNull()
  })

  it('SpecFlow shows the Connect-a-model state instead of the flow', () => {
    const store = new QuilStore(createProjectState('proj-connect' as ProjectId, 'Connect'))
    render(
      <MemoryRouter initialEntries={['/p/x']}>
        <SpecFlow store={store} />
      </MemoryRouter>
    )
    expect(screen.getByTestId('connect-model')).toBeTruthy()
    expect(screen.queryByText(/Pick a page to design/)).toBeNull()
  })

  it('GeneratePanel shows the Connect-a-model state and the run button is disabled', () => {
    const store = new QuilStore(createProjectState('proj-connect' as ProjectId, 'Connect'))
    const pageId = 'page-home' as PageId
    store.dispatch({ type: 'add_page', commandId: newCommandId(pageId) as never, baseRev: store.getState().rev, pageId, name: 'Home' })
    const sectionId = 'sec-hero' as ElementId
    store.dispatch({
      type: 'add_section', commandId: newCommandId(sectionId) as never, baseRev: store.getState().rev,
      sectionId, pageId, props: { bgColor: '#101014', padding: { value: 24 } },
    })
    render(
      <MemoryRouter initialEntries={['/p/x']}>
        <WorkspaceControllerProvider store={store}>
          <GeneratePanel store={store} pageId={pageId} targetId={sectionId as ElementId} onTargetChange={() => {}} />
        </WorkspaceControllerProvider>
      </MemoryRouter>
    )
    expect(screen.getByTestId('connect-model')).toBeTruthy()
    const run = screen.getByTestId('generate-run') as HTMLButtonElement
    expect(run.disabled).toBe(true)
  })
})

describe('configured app → the gate opens', () => {
  it('IntakeFlow advances past the key gate when a full provider config is stored', async () => {
    setStoredProviderConfig(VALID_CONFIG)
    render(
      <MemoryRouter initialEntries={['/new']}>
        <IntakeFlow />
      </MemoryRouter>
    )
    // The honest configured state: the flow can start, nothing auto-runs.
    expect(screen.queryByTestId('connect-model')).toBeNull()
    expect(await screen.findByText('Start designing')).toBeTruthy()
    expect(screen.getByTestId('gate-settings')).toBeTruthy()
  })
})
