// src/app/workspace/AIRail.tsx
// Region B — AI rail (left, 320-360px, resizable).
//
// Three tabs, per the workspace spec: Generate / Spec / Decisions.
//   Generate  — target chip, pinned prompt box, variant tray, variant trail
//   Spec      — the editable page blueprint with per-frame status
//   Decisions — every rule, its scope, what it overrides, and any
//               contradiction between rules and the current design
//
// The rail never mutates state directly: every change is a command dispatched
// through the store.

import * as React from 'react'
import { useSyncExternalStore } from 'react'
import type { ElementId, PageId } from '../../core'
import type { QuilStore } from '../store'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../ui/primitives/Tabs'
import { ScrollArea } from '../../ui/primitives/ScrollArea'
import { SpecPanel } from '../intake-flow/SpecPanel'
import { GeneratePanel } from './GeneratePanel'
import { DecisionList } from './DecisionList'
import { getStoredByokKey } from '../byok'

export type RailTab = 'generate' | 'spec' | 'decisions'

export function AIRail({ store }: { store: QuilStore }): React.ReactElement {
  const pageCountKey = useSyncExternalStore(
    (cb) => store.subscribeSlice((s) => s.pages.size, cb),
    () => store.getState().pages.size
  )
  void pageCountKey // forces re-render when pages are added/removed

  const [tab, setTab] = React.useState<RailTab>('spec')
  const [pageId, setPageId] = React.useState<PageId | null>(null)
  const [targetId, setTargetId] = React.useState<ElementId | null>(null)

  // Keep the selected screen valid and default it to the first page.
  React.useEffect(() => {
    if (!pageId || !store.getState().pages.has(pageId)) {
      const first = [...store.getState().pages.keys()][0] ?? null
      setPageId(first)
    }
  }, [pageCountKey, pageId])

  const hasKey = getStoredByokKey() !== null

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Tabs value={tab} onValueChange={(v) => setTab(v as RailTab)}>
        <TabsList style={{ flex: '0 0 auto' }}>
          <TabsTrigger value="generate">Generate</TabsTrigger>
          <TabsTrigger value="spec">Spec</TabsTrigger>
          <TabsTrigger value="decisions">Decisions</TabsTrigger>
        </TabsList>

        <TabsContent value="generate">
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <GeneratePanel store={store} pageId={pageId} targetId={targetId} onTargetChange={setTargetId} />
          </div>
        </TabsContent>

        <TabsContent value="spec">
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <SpecPanel store={store} pageId={pageId} onPageChange={setPageId} onApproved={() => setTab('generate')} />
          </div>
        </TabsContent>

        <TabsContent value="decisions">
          <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
            <DecisionList
              store={store}
              onSelectElement={(id) => setTargetId(id)}
              onReviewSpec={() => setTab('spec')}
            />
          </div>
        </TabsContent>
      </Tabs>

      <footer
        style={{
          flex: '0 0 auto',
          display: 'flex',
          alignItems: 'center',
          gap: 'var(--space-2)',
          padding: 'var(--space-2) var(--space-3)',
          borderTop: 'var(--border-width) solid var(--border)',
          fontSize: 'var(--type-data)',
          fontFamily: 'var(--font-mono)',
          color: 'var(--text-muted)',
        }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: hasKey ? 'var(--success)' : 'var(--border)',
            display: 'inline-block',
          }}
        />
        <span>{hasKey ? 'AI key set' : 'No key — offline suggestions'}</span>
      </footer>
    </div>
  )
}
