// src/app/workspace/LeftNav.tsx
// Left navigation (CMP-004). 272px project navigation — NOT an AI panel.
// Three tabs, per the approved composition:
//   Pages  — page list from the document (name + honest section count), select
//            sets the active page; "New page" dispatches the real add_page
//            command through the command bus.
//   Layers — the layer tree for the active page (LayersPanel, reused).
//   Rules  — the decision registry (DecisionList, reused): every rule, scope,
//            affected count, contradictions with real fix commands.
// The nav never mutates state directly; all changes go through the store.

import * as React from 'react'
import { Plus } from 'lucide-react'
import type { PageId } from '../../core'
import type { QuilStore } from '../store'
import { LayersPanel } from './LayersPanel'
import { DecisionList } from './DecisionList'
import { newCommandId, newId } from '../command-id'
import { useWorkspace } from './controller'
import { Button } from '../../ui/primitives/Button'

type NavTab = 'pages' | 'layers' | 'rules'

const TABS: { id: NavTab; label: string }[] = [
  { id: 'pages', label: 'Pages' },
  { id: 'layers', label: 'Layers' },
  { id: 'rules', label: 'Rules' },
]

interface PageRow {
  id: PageId
  name: string
  sections: number
}

export function LeftNav({
  store,
  onSelectElement,
}: {
  store: QuilStore
  onSelectElement: (id: import('../../core').ElementId) => void
}): React.ReactElement {
  const { activePageId, setActivePageId, selectedId, setSelectedId } = useWorkspace()
  const [tab, setTab] = React.useState<NavTab>('pages')

  const pagesKey = React.useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => `${s.pages.size}:${[...s.pages.keys()].join(',')}`, cb),
    () => `${store.getState().pages.size}:${[...store.getState().pages.keys()].join(',')}`
  )
  const rows = React.useMemo<PageRow[]>(() => {
    void pagesKey
    return [...store.getState().pages.values()].map((page) => ({
      id: page.id,
      name: page.name,
      sections: page.sectionIds.length,
    }))
  }, [pagesKey, store])

  const addPage = () => {
    const state = store.getState()
    store.dispatch({
      type: 'add_page',
      commandId: newCommandId('page') as never,
      baseRev: state.rev,
      pageId: newId('page') as never,
      name: `Page ${state.pages.size + 1}`,
    })
  }

  return (
    <nav
      data-testid="left-nav"
      aria-label="Project navigation"
      style={{
        width: '100%',
        height: '100%',
        minHeight: 0,
        background: 'var(--panel)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div
        role="tablist"
        aria-label="Navigation sections"
        style={{
          display: 'flex',
          gap: 'var(--space-1)',
          padding: 'var(--space-2) var(--space-2) 0',
          borderBottom: 'var(--border-width) solid var(--separator)',
          flex: '0 0 auto',
        }}
      >
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              role="tab"
              aria-selected={active}
              data-testid={`nav-${t.id}`}
              onClick={() => setTab(t.id)}
              style={{
                minHeight: 'var(--hit-area-standard)',
                padding: '0 var(--space-3)',
                background: 'transparent',
                color: active ? 'var(--text)' : 'var(--text-muted)',
                border: 'none',
                borderBottom: active ? 'var(--focus-width) solid var(--accent)' : 'var(--focus-width) solid transparent',
                fontFamily: 'var(--font-sans)',
                fontSize: 'var(--type-control)',
                fontWeight: 'var(--weight-control)',
                cursor: 'pointer',
              }}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {tab === 'pages' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', padding: 'var(--space-2)' }}>
            {rows.map((page) => {
              const active = page.id === activePageId
              return (
                <button
                  key={page.id}
                  data-testid={`nav-page-${page.id}`}
                  onClick={() => setActivePageId(page.id)}
                  aria-current={active ? 'page' : undefined}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 'var(--space-2)',
                    minHeight: 'var(--hit-area-standard)',
                    padding: '0 var(--space-3)',
                    background: active ? 'var(--selected)' : 'transparent',
                    color: active ? 'var(--text)' : 'var(--text-secondary)',
                    border: active ? 'var(--border-width) solid var(--accent)' : 'var(--border-width) solid transparent',
                    borderRadius: 'var(--radius-control)',
                    fontFamily: 'var(--font-sans)',
                    fontSize: 'var(--type-control)',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{page.name}</span>
                  <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 }}>
                    {page.sections} {page.sections === 1 ? 'section' : 'sections'}
                  </span>
                </button>
              )
            })}
            {rows.length === 0 && (
              <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', padding: 'var(--space-3)' }}>
                No pages yet. Approve the blueprint to create the first page.
              </p>
            )}
            <Button variant="solid" onClick={addPage} style={{ alignSelf: 'flex-start', marginTop: 'var(--space-2)' }}>
              <Plus size={14} strokeWidth={1.5} aria-hidden="true" />
              New page
            </Button>
          </div>
        )}
        {tab === 'layers' && (
          <LayersPanel
            store={store}
            pageId={activePageId}
            selectedId={selectedId}
            onSelect={setSelectedId}
          />
        )}
        {tab === 'rules' && <DecisionList store={store} onSelectElement={onSelectElement} />}
      </div>
    </nav>
  )
}
