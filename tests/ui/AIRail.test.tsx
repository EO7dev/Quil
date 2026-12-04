import { describe, expect, it, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { createProjectState, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/app/store'
import { newCommandId } from '../../src/app/command-id'
import { AIRail } from '../../src/app/workspace/AIRail'
import type { ElementId } from '../../src/core'

afterEach(() => {
  cleanup()
})

function makeStore(): QuilStore {
  const state = createProjectState('proj-test' as ProjectId, 'Test project')
  const store = new QuilStore(state)

  const pageId = 'page-invoices' as PageId
  store.dispatch({
    type: 'add_page',
    commandId: newCommandId('page') as never,
    baseRev: store.getState().rev,
    pageId,
    name: 'Invoices',
  })

  store.dispatch({
    type: 'add_section',
    commandId: newCommandId('section') as never,
    baseRev: store.getState().rev,
    sectionId: 'sec-home' as ElementId,
    pageId,
    props: { bgColor: '#101014', padding: { value: 24 } },
  })

  store.dispatch({
    type: 'add_element',
    commandId: newCommandId('el') as never,
    baseRev: store.getState().rev,
    elementId: 'el-cta' as ElementId,
    parentId: 'sec-home' as ElementId,
    kind: 'button',
    props: { label: 'Get Started', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })

  return store
}

describe('AIRail - AI rail workspace panel', () => {
  it('renders with BYOK not configured', () => {
    const store = makeStore()
    render(<AIRail store={store} />)

    expect(screen.getByText('No key — offline suggestions')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Generate' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Spec' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Decisions' })).toBeTruthy()
  })

  it('shows 0 variants initially', () => {
    const store = makeStore()
    render(<AIRail store={store} />)

    expect(screen.getByText('0/3')).toBeTruthy()
  })

  it('shows Spec tab when clicked', () => {
    const store = makeStore()
    render(<AIRail store={store} />)

    screen.getByRole('button', { name: 'Spec' }).click()
    expect(screen.getByText('Blueprint')).toBeTruthy()
  })

  it('shows page picker in Spec tab', () => {
    const store = makeStore()
    render(<AIRail store={store} />)

    screen.getByRole('button', { name: 'Spec' }).click()
    expect(screen.getByText('Blueprint')).toBeTruthy()
    expect(screen.getByText('Invoices')).toBeTruthy()
  })

  it('Decisions tab shows content when clicked', () => {
    const store = makeStore()
    render(<AIRail store={store} />)

    screen.getByRole('button', { name: 'Decisions' }).click()
    expect(screen.getAllByText('Decisions').length).toBeGreaterThanOrEqual(2)
  })
})
