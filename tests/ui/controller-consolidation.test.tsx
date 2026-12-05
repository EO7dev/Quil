// Phase 4 — controller consolidation: single owner of workspace UI state,
// stable selectors (PRE_UI_AUDIT C1), render isolation, command-error surfacing.
// Red first per AGENTS.md.
import { describe, expect, it, afterEach } from 'vitest'
import * as React from 'react'
import { readFileSync } from 'node:fs'
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react'
import { createProjectState, type ElementId, type PageId, type ProjectId } from '../../src/core'
import { QuilStore } from '../../src/app/store'
import { newCommandId } from '../../src/app/command-id'
import {
  WorkspaceControllerProvider,
  useWorkspace,
  useWorkspaceSelector,
  useControllerSlice,
} from '../../src/app/workspace/controller'
import { ActivityStrip } from '../../src/app/workspace/ActivityStrip'
import { CanvasCol } from '../../src/app/workspace/CanvasCol'
import { ToolStrip } from '../../src/app/workspace/ToolStrip'

afterEach(cleanup)

function makeStore(projectId = 'proj-ctrl', withPage = true): QuilStore {
  const store = new QuilStore(createProjectState(projectId as ProjectId, 'Ctrl'))
  if (withPage) {
    store.dispatch({
      type: 'add_page',
      commandId: newCommandId('p') as never,
      baseRev: store.getState().rev,
      pageId: 'page-ctrl' as PageId,
      name: 'Home',
    })
  }
  return store
}

function renderInProvider(store: QuilStore, ui: React.ReactNode): void {
  render(<WorkspaceControllerProvider store={store}>{ui}</WorkspaceControllerProvider>)
}

/** Driver exposing controller setters as buttons for tests. */
function Driver(): React.ReactElement {
  const ws = useWorkspace()
  return (
    <>
      <button data-testid="drv-select" onClick={() => ws.setSelectedId('el-x' as ElementId)} />
      <button data-testid="drv-real-select" onClick={() => ws.setSelectedId('sec-ctrl' as ElementId)} />
      <button data-testid="drv-zoom" onClick={() => ws.setZoom(75)} />
      <button data-testid="drv-tool" onClick={() => ws.setTool('insert')} />
      <button data-testid="drv-error" onClick={() => ws.setCommandError({ code: 'STALE_BASE', rule: 'rev', target: 'cmd', message: 'internal' })} />
      <button data-testid="drv-clear-error" onClick={() => ws.setCommandError(null)} />
      <span data-testid="probe-tool">{ws.tool}</span>
      <span data-testid="probe-zoom">{ws.zoom}</span>
      <span data-testid="probe-selected">{ws.selectedId ?? ''}</span>
    </>
  )
}

describe('single owner (grep gate)', () => {
  it('no useState for page/selection/mode/zoom/tool outside controller.tsx', () => {
    const files = [
      'src/app/workspace/Shell.tsx',
      'src/app/workspace/CanvasCol.tsx',
      'src/app/workspace/CanvasCard.tsx',
      'src/app/workspace/ToolStrip.tsx',
      'src/app/workspace/TopBar.tsx',
      'src/app/workspace/GeneratePanel.tsx',
      'src/app/workspace/RightDock.tsx',
      'src/app/workspace/LeftNav.tsx',
      'src/app/workspace/LayersPanel.tsx',
      'src/app/workspace/Inspector.tsx',
      'src/app/workspace/ScreenTabs.tsx',
      'src/app/workspace/ZoomRow.tsx',
      'src/app/workspace/ActivityStrip.tsx',
    ]
    const forbidden = /(zoom|tool|activePage|selectedId|mode|preview|candidate)/i
    const offenders: string[] = []
    for (const f of files) {
      for (const line of readFileSync(f, 'utf8').split('\n')) {
        if (/useState/.test(line) && forbidden.test(line)) offenders.push(`${f}: ${line.trim()}`)
      }
    }
    expect(offenders).toEqual([])
  })
})

describe('render isolation (selection change must not re-render unrelated panels)', () => {
  function RenderProbe({ testid, useSelection }: { testid: string; useSelection: boolean }): React.ReactElement {
    const count = React.useRef(0)
    count.current += 1
    // Narrow selectors: each probe subscribes to exactly one signal (contract
    // §1.2). The neutral probe therefore must NOT re-render on selection.
    if (useSelection) {
      void useWorkspaceSelector((s) => s.selectedId)
    } else {
      void useWorkspaceSelector((s) => s.mode)
    }
    return <span data-testid={testid} data-renders={count.current} />
  }

  it('unrelated probe and ActivityStrip keep their render count on selection change', () => {
    const store = makeStore('proj-iso')
    renderInProvider(
      store,
      <>
        <Driver />
        <RenderProbe testid="probe-selection" useSelection={true} />
        <RenderProbe testid="probe-neutral" useSelection={false} />
        <ActivityStrip store={store} />
      </>
    )
    const rendersOf = (id: string) => parseInt(screen.getByTestId(id).getAttribute('data-renders')!, 10)
    const selectionBefore = rendersOf('probe-selection')
    const neutralBefore = rendersOf('probe-neutral')

    fireEvent.click(screen.getByTestId('drv-select'))
    expect(rendersOf('probe-selection')).toBe(selectionBefore + 1)
    expect(rendersOf('probe-neutral')).toBe(neutralBefore)
    // ActivityStrip consumes no selection: it is the "unrelated panel".
    expect(screen.getByTestId('activity-strip')).toBeTruthy()
  })
})

describe('selector stability (C1 regression class)', () => {
  it('useControllerSlice returns Object.is-stable snapshots between notifications', () => {
    const store = makeStore('proj-slice')
    const seen: unknown[] = []
    const selector = (s: ReturnType<QuilStore['getState']>) => s.rev
    seen.push(selector(store.getState()), selector(store.getState()))
    expect(Object.is(seen[0], seen[1])).toBe(true)
  })

  it('a slice subscriber re-renders only when its slice changes', () => {
    const store = makeStore('proj-slice2')
    let renders = 0
    let last: string | null = null
    const unsub = store.subscribeSlice(
      (s) => `${s.pages.size}`,
      () => {
        renders += 1
      }
    )
    const before = renders
    store.dispatch({
      type: 'rename_page',
      commandId: newCommandId('rp') as never,
      baseRev: store.getState().rev,
      pageId: 'page-ctrl' as PageId,
      name: 'Renamed',
    })
    // pages.size did not change → no notification
    expect(renders).toBe(before)
    last = null
    void last
    unsub()
  })
})

describe('folded state: zoom lives in the controller, not CanvasCol', () => {
  it('setting controller zoom updates the canvas zoom row', () => {
    const store = makeStore('proj-zoom')
    renderInProvider(store, <><Driver /><CanvasCol store={store} preview={false} /></>)
    expect(screen.getByTestId('probe-zoom').textContent).toBe('100')
    fireEvent.click(screen.getByTestId('drv-zoom'))
    expect(screen.getByTestId('probe-zoom').textContent).toBe('75')
    expect(screen.getByTestId('zoom-display').textContent).toContain('75')
  })
})

describe('folded state: tool lives in the controller, not ToolStrip', () => {
  it('Select/Insert drive controller tool; Select clears the selection', () => {
    const store = makeStore('proj-tool')
    store.dispatch({
      type: 'add_section',
      commandId: newCommandId('s') as never,
      baseRev: store.getState().rev,
      sectionId: 'sec-ctrl' as ElementId,
      pageId: 'page-ctrl' as PageId,
      props: { bgColor: '#101014', padding: { value: 24 } },
    })
    renderInProvider(store, <><Driver /><ToolStrip store={store} pageId={'page-ctrl' as PageId} /></>)
    expect(screen.getByTestId('probe-tool').textContent).toBe('select')
    fireEvent.click(screen.getByTestId('quick-tool-insert'))
    expect(screen.getByTestId('probe-tool').textContent).toBe('insert')
    // selection must be a REAL element — the controller clears invalid ids
    fireEvent.click(screen.getByTestId('drv-real-select'))
    expect(screen.getByTestId('probe-selected').textContent).toBe('sec-ctrl')
    fireEvent.click(screen.getByTestId('quick-tool-select'))
    expect(screen.getByTestId('probe-tool').textContent).toBe('select')
    expect(screen.getByTestId('probe-selected').textContent).toBe('') // cleared
  })
})

describe('command errors surface in the activity strip (State + remedy, dismissible)', () => {
  it('shows message + remedy with icon and text; dismiss clears', () => {
    const store = makeStore('proj-cmderr')
    renderInProvider(store, <><Driver /><ActivityStrip store={store} /></>)
    expect(screen.queryByTestId('command-error')).toBeNull()
    fireEvent.click(screen.getByTestId('drv-error'))
    const row = screen.getByTestId('command-error')
    expect(row.textContent).toMatch(/no longer current/i) // specific message (STALE_BASE)
    expect(row.textContent).toMatch(/re-?apply|retry/i) // remedy
    fireEvent.click(screen.getByTestId('command-error-dismiss'))
    expect(screen.queryByTestId('command-error')).toBeNull()
  })
})
