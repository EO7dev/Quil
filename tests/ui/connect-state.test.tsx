// Unconfigured app — the Connect-a-model contract (SCR-003, no silent mock).
//
// With no valid provider config stored, every AI entry point must show an
// explicit Connect-a-model state linking to Settings, and the mock provider
// must never be called automatically. The labelled demo is reachable only by
// an explicit click.

import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import { newCommandId } from '../../src/engine/command-id'
import { IntakeFlow } from '../../src/app/intake-flow/IntakeFlow'
import { SpecFlow } from '../../src/app/intake-flow/SpecFlow'
import { GeneratePanel } from '../../src/app/workspace/GeneratePanel'
import { WorkspaceControllerProvider } from '../../src/app/workspace/controller'
import { mockProvider } from '../../src/modules/intake/mock-provider'
import { setStoredProviderConfig } from '../../src/engine/ai/byok'

beforeEach(() => {
  setStoredProviderConfig(null)
  vi.spyOn(mockProvider, 'planIntakeTurn')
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
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  setStoredProviderConfig(null)
})

describe('unconfigured app → Connect-a-model', () => {
  it('IntakeFlow gate shows the Connect-a-model state linking to Settings, and never calls the mock', () => {
    render(
      <MemoryRouter initialEntries={['/new']}>
        <IntakeFlow />
      </MemoryRouter>
    )
    expect(screen.getByTestId('connect-model')).toBeTruthy()
    expect(screen.getByTestId('connect-model-settings').textContent).toMatch(/Settings/i)
    // No silent mock: no start button that would run the engine unconfigured.
    expect(screen.queryByText('Start designing')).toBeNull()
    expect(mockProvider.planIntakeTurn).not.toHaveBeenCalled()
  })

  it('the offline demo runs only after an explicit, labelled click', async () => {
    render(
      <MemoryRouter initialEntries={['/new']}>
        <IntakeFlow />
      </MemoryRouter>
    )
    // Explicit choice of the labelled demo.
    fireEvent.click(screen.getByTestId('intake-demo-start'))
    // Even after the choice, the mock only runs when the user submits a turn.
    expect(mockProvider.planIntakeTurn).not.toHaveBeenCalled()
    fireEvent.change(screen.getByTestId('intake-start-input'), {
      target: { value: 'A small booking site for a barber shop' },
    })
    fireEvent.submit(screen.getByTestId('intake-start-input').closest('form')!)
    await waitFor(() => expect(mockProvider.planIntakeTurn).toHaveBeenCalled())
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
