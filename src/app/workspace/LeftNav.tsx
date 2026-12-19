import {PageCopy} from './ReuseTools'
// src/app/workspace/LeftNav.tsx
// Left navigation (CMP-004). 272px project navigation — NOT an AI panel.
// Two tabs plus a Rules entry row, per the authoritative composition
// (WORKSPACE_SPEC §2: Left = Pages, Layers, Rules):
//   Pages  — honest rows: name, spec status (draft/approved), frame status
//            text, coverage as TEXT (never colour-only, A2), start-page
//            marker. Real commands: add_page (New page), rename_page /
//            remove_page / set_starting_page via the row's More menu.
//   Layers — the layer tree for the active page (LayersPanel, reused).
//   Rules  — an entry with the real approved-decision count, opening the
//            existing central Rules surface.
// Decision evidence stays in Review mode (centre) — regions are not mixed.
// The nav never mutates state directly; all changes go through the store.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import { MoreHorizontal, Plus } from 'lucide-react'
import type { ElementId, PageId, ProjectState } from '../../core'
import {
  newCommandId,
  newId,
  type QuilStore,
} from '../../engine'
import { LayersPanel } from './LayersPanel'
import { useWorkspace } from './controller'
import { Button } from '../../ui/primitives/Button'
import { Icon } from '../../ui/Icon'

type NavTab = 'pages' | 'layers'

const TABS: { id: NavTab; label: string }[] = [
  { id: 'pages', label: 'Pages' },
  { id: 'layers', label: 'Layers' },
]

const READ_ONLY_REASON = 'Read-only — another tab is editing this project'

/** Coverage derived from the document (ScreenTabs' rule, kept verbatim):
 * 0 sections = empty, then a rough sections-vs-elements ratio. Rendered as
 * text, never a colour-only dot. */
export type ScreenCoverage = 'full' | 'half' | 'empty'

export function coverageOf(state: ProjectState, pageId: PageId): ScreenCoverage {
  const page = state.pages.get(pageId)
  if (!page || page.sectionIds.length === 0) return 'empty'
  const elementCount = page.sectionIds.reduce((acc, sectionId) => {
    const section = state.nodes.get(sectionId)
    return acc + (section ? 1 + section.childIds.length : 0)
  }, 0)
  return elementCount >= page.sectionIds.length * 3 ? 'full' : 'half'
}

const COVERAGE_TEXT: Record<ScreenCoverage, string> = {
  empty: 'Empty',
  half: 'Half covered',
  full: 'Full coverage',
}

/** Worst-first frame status summary for a page: the most demanding state
 * wins, with a count. Derived from the page spec's real FrameStatus values. */
function frameStatusText(state: ProjectState, pageId: PageId): string | null {
  const spec = state.pageSpecs.get(pageId)
  if (!spec || spec.sections.length === 0) return null
  const counts = { 'needs-approval': 0, generating: 0, 'spec-changed': 0, pending: 0, approved: 0 } as Record<string, number>
  for (const section of spec.sections) counts[section.status] = (counts[section.status] ?? 0) + 1
  if (counts['needs-approval']) return `${counts['needs-approval']} ${counts['needs-approval'] === 1 ? 'frame needs' : 'frames need'} approval`
  if (counts.generating) return `${counts.generating} ${counts.generating === 1 ? 'frame' : 'frames'} generating`
  if (counts['spec-changed']) return `${counts['spec-changed']} ${counts['spec-changed'] === 1 ? 'frame changed' : 'frames changed'} after spec edit`
  if (counts.pending) return `${counts.pending} ${counts.pending === 1 ? 'frame pending' : 'frames pending'}`
  return 'All frames approved'
}

export function LeftNav({ store }: { store: QuilStore }): React.ReactElement {
  const { activePageId, setActivePageId, selectedId, setSelectedId, readOnly, mode, setMode, previewOpen, setPreviewOpen } = useWorkspace()
  const [tab, setTab] = React.useState<NavTab>('pages')
  const [menuPageId, setMenuPageId] = React.useState<PageId | null>(null)
  const [renamingPageId, setRenamingPageId] = React.useState<PageId | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<PageId | null>(null)

  // Pages slice: a joined key is Object.is-stable (PRE_UI_AUDIT C1 class).
  const pagesKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => `${s.pages.size}:${[...s.pages.keys()].join(',')}`, cb),
    () => `${store.getState().pages.size}:${[...store.getState().pages.keys()].join(',')}`
  )
  void pagesKey
  const state = store.getState()
  const pages = [...state.pages.values()]

  const addPage = () => {
    if (readOnly) return
    const s = store.getState()
    store.dispatch({
      type: 'add_page',
      commandId: newCommandId('page') as never,
      baseRev: s.rev,
      pageId: newId('page') as never,
      name: `Page ${s.pages.size + 1}`,
    })
  }

  const commitRename = (pageId: PageId, name: string) => {
    if (!name.trim()) return
    store.dispatch({
      type: 'rename_page',
      commandId: newCommandId('rename') as never,
      baseRev: store.getState().rev,
      pageId,
      name: name.trim(),
    })
  }

  const deletePage = (pageId: PageId) => {
    store.dispatch({
      type: 'remove_page',
      commandId: newCommandId('remove') as never,
      baseRev: store.getState().rev,
      pageId,
    })
  }

  const setStartPage = (pageId: PageId) => {
    store.dispatch({
      type: 'set_starting_page',
      commandId: newCommandId('start') as never,
      baseRev: store.getState().rev,
      pageId,
    })
  }

  // Rules count is derived from the live decision registry.
  const approvedRules = [...state.decisions.values()].filter((d) => d.status === 'approved').length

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
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-1)',
          padding: 'var(--space-2) var(--space-2) 0',
          borderBottom: 'var(--border-width) solid var(--separator)',
          flex: '0 0 auto',
        }}
      >
        <div role="tablist" aria-label="Navigation sections" style={{ display: 'flex', gap: 'var(--space-1)' }}>
          {TABS.map((t) => {
            const active = tab === t.id
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={active}
                data-testid={`nav-${t.id}`}
                onClick={() => {
                  setTab(t.id)
                  if (mode === 'rules') {
                    setMode('design')
                    if (previewOpen) setPreviewOpen(false)
                  }
                }}
                style={{
                  minHeight: 'var(--hit-area-standard)',
                  padding: '0 var(--space-3)',
                  background: 'transparent',
                  color: active ? 'var(--text)' : 'var(--text-secondary)',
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
        <button
          type="button"
          data-testid="nav-rules"
          aria-pressed={mode === 'rules'}
          onClick={() => {
            setMode('rules')
            if (previewOpen) setPreviewOpen(false)
          }}
          style={{
            minHeight: 'var(--hit-area-standard)',
            padding: '0 var(--space-3)',
            display: 'flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            background: mode === 'rules' ? 'var(--selected)' : 'transparent',
            color: 'var(--text)',
            border: 'none',
            borderBottom: mode === 'rules' ? 'var(--focus-width) solid var(--accent)' : 'var(--focus-width) solid transparent',
            fontFamily: 'var(--font-sans)',
            fontSize: 'var(--type-control)',
            fontWeight: 'var(--weight-control)',
            cursor: 'pointer',
          }}
        >
          <Icon name="rules" dense={true} aria-hidden="true" />
          <span>Rules · {approvedRules}</span>
        </button>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        {tab === 'pages' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)', padding: 'var(--space-2)' }}>
            {pages.map((page) => {
              const active = page.id === activePageId
              const spec = state.pageSpecs.get(page.id)
              const isStart = state.startingPageId === page.id
              const menuOpen = menuPageId === page.id
              return (
                <div key={String(page.id)} style={{ position: 'relative', display: 'flex', alignItems: 'stretch', gap: 'var(--space-1)' }}>
                  {renamingPageId === page.id ? (
                    <input
                      data-testid="page-rename-input"
                      autoFocus
                      defaultValue={page.name}
                      aria-label="Page name"
                      onBlur={(e) => {
                        commitRename(page.id, e.currentTarget.value)
                        setRenamingPageId(null)
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          commitRename(page.id, e.currentTarget.value)
                          setRenamingPageId(null)
                        } else if (e.key === 'Escape') {
                          setRenamingPageId(null)
                        }
                      }}
                      style={{
                        flex: 1,
                        minHeight: 'var(--hit-area-standard)',
                        background: 'var(--panel)',
                        color: 'var(--text)',
                        border: 'var(--border-width) solid var(--border)',
                        borderRadius: 'var(--radius-control)',
                        padding: '0 var(--space-2)',
                        fontFamily: 'var(--font-sans)',
                        fontSize: 'var(--type-control)',
                      }}
                    />
                  ) : (
                    <>
                      <button
                        data-testid={`nav-page-${String(page.id)}`}
                        onClick={() => setActivePageId(page.id)}
                        aria-current={active ? 'page' : undefined}
                        style={{
                          flex: 1,
                          minHeight: 'var(--hit-area-standard)',
                          padding: 'var(--space-1) var(--space-2) var(--space-1) var(--space-3)',
                          background: active ? 'var(--selected)' : 'transparent',
                          color: 'var(--text)',
                          border: 'var(--border-width) solid transparent',
                          borderLeft: active ? '2px solid var(--accent)' : 'var(--border-width) solid transparent',
                          borderRadius: 'var(--radius-control)',
                          fontFamily: 'var(--font-sans)',
                          fontSize: 'var(--type-control)',
                          cursor: 'pointer',
                          textAlign: 'left',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'flex-start',
                          gap: 2,
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', maxWidth: '100%' }}>
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{page.name}</span>
                          {isStart && (
                            <span
                              style={{
                                fontSize: 'var(--type-data)',
                                color: 'var(--text-secondary)',
                                fontFamily: 'var(--font-mono)',
                                border: 'var(--border-width) solid var(--border)',
                                borderRadius: 'var(--radius-control)',
                                padding: '0 var(--space-1)',
                                flexShrink: 0,
                              }}
                            >
                              Start
                            </span>
                          )}
                        </span>
                        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                          <span>{spec ? (spec.status === 'draft' ? 'Spec: draft' : 'Spec: approved') : 'No spec'}</span>
                          <span>{frameStatusText(state, page.id) ?? `${page.sectionIds.length} ${page.sectionIds.length === 1 ? 'section' : 'sections'}`}</span>
                          <span>{COVERAGE_TEXT[coverageOf(state, page.id)]}</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        data-testid={`page-menu-${String(page.id)}`}
                        aria-label={`Page actions for ${page.name}`}
                        aria-haspopup="menu"
                        aria-expanded={menuOpen}
                        disabled={false}
                        onClick={() => {
                          setMenuPageId(menuOpen ? null : page.id)
                          setConfirmDeleteId(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Escape') setMenuPageId(null)
                        }}
                        style={{
                          minHeight: 'var(--hit-area-standard)',
                          minWidth: 'var(--hit-area-standard)',
                          background: 'var(--elevated)',
                          color: 'var(--text)',
                          border: 'var(--border-width) solid var(--border)',
                          borderRadius: 'var(--radius-control)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <MoreHorizontal size={14} strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  {menuOpen && (
                    <div
                      role="menu"
                      aria-label={`Actions for ${page.name}`}
                      style={{
                        position: 'absolute',
                        top: '100%',
                        right: 0,
                        zIndex: 'var(--z-popover)',
                        background: 'var(--elevated)',
                        border: 'var(--border-width) solid var(--border)',
                        borderRadius: 'var(--radius-control)',
                        padding: 'var(--space-1)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 'var(--space-1)',
                        minWidth: 180,
                      }}
                    >
                      <button
                        role="menuitem"
                        data-testid="page-menu-rename"
                        disabled={readOnly}
                        title={readOnly ? READ_ONLY_REASON : 'Rename this page'}
                        onClick={() => {
                          setRenamingPageId(page.id)
                          setMenuPageId(null)
                        }}
                        style={menuItemStyle(readOnly)}
                      >
                        Rename
                      </button>
                      <button
                        role="menuitem"
                        data-testid="page-menu-start"
                        disabled={readOnly || isStart}
                        title={readOnly ? READ_ONLY_REASON : isStart ? 'Already the start page' : 'Open this page first when a visitor arrives'}
                        onClick={() => {
                          setStartPage(page.id)
                          setMenuPageId(null)
                        }}
                        style={menuItemStyle(readOnly || isStart)}
                      >
                        Set as start page
                      </button>
                      <PageCopy store={store} id={page.id} close={()=>setMenuPageId(null)}/>
                      {confirmDeleteId === page.id ? (
                        <button
                          role="menuitem"
                          data-testid="page-menu-delete-confirm"
                          disabled={readOnly || pages.length === 1}
                          title={readOnly ? READ_ONLY_REASON : pages.length === 1 ? 'The last page cannot be deleted' : 'Deletes the page and its content — undo restores it'}
                          onClick={() => {
                            deletePage(page.id)
                            setMenuPageId(null)
                            setConfirmDeleteId(null)
                          }}
                          style={{ ...menuItemStyle(readOnly || pages.length === 1), color: 'var(--danger)' }}
                        >
                          Confirm delete
                        </button>
                      ) : (
                        <button
                          role="menuitem"
                          data-testid="page-menu-delete"
                          disabled={readOnly || pages.length === 1}
                          title={readOnly ? READ_ONLY_REASON : pages.length === 1 ? 'The last page cannot be deleted' : 'Two-step: confirms before deleting'}
                          onClick={() => setConfirmDeleteId(page.id)}
                          style={{ ...menuItemStyle(readOnly || pages.length === 1), color: 'var(--danger)' }}
                        >
                          Delete page
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
            {pages.length === 0 && (
              <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)', padding: 'var(--space-3)' }}>
                No pages yet. Approve the blueprint to create the first page.
              </p>
            )}
            <Button
              variant="solid"
              data-testid="nav-add-page"
              onClick={addPage}
              disabled={readOnly}
              title={readOnly ? READ_ONLY_REASON : 'Adds a page through the add_page command'}
              style={{ alignSelf: 'flex-start', marginTop: 'var(--space-2)' }}
            >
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
            onSelect={(id: ElementId) => setSelectedId(id)}
          />
        )}
      </div>
    </nav>
  )
}

/** Menu item style: disabled = solid --text-secondary + 1px dashed --border +
 * cursor not-allowed (the reason rides on the button's title). */
function menuItemStyle(disabled: boolean): React.CSSProperties {
  return {
    minHeight: 'var(--hit-area-standard)',
    padding: '0 var(--space-2)',
    background: 'transparent',
    color: disabled ? 'var(--text-secondary)' : 'var(--text)',
    border: disabled ? '1px dashed var(--border)' : 'var(--border-width) solid transparent',
    borderRadius: 'var(--radius-control)',
    fontFamily: 'var(--font-sans)',
    fontSize: 'var(--type-control)',
    textAlign: 'left',
    cursor: disabled ? 'not-allowed' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 'var(--space-2)',
  }
}
