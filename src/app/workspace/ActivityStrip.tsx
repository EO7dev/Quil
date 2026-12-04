// src/app/workspace/ActivityStrip.tsx
// Region — Activity strip (CMP-005). 48px contextual strip between header and
// workspace: AI generation/processing status, save and approval feedback,
// context-specific warnings. It is NOT a permanent activity log or notification
// feed and never reduces canvas space (fixed grid row). Every status carries
// text — the dot is decorative only (aria-hidden), never the sole signal.

import * as React from 'react'
import { getStoredByokKey } from '../byok'
import type { QuilStore } from '../store'
import { useWorkspace } from './controller'

export function ActivityStrip({ store }: { store: QuilStore }): React.ReactElement {
  const { mode, previewOpen, readOnly } = useStripContextSafe(store)
  const [saveStatus, setSaveStatus] = React.useState(store.getSaveStatus())
  const [hasKey, setHasKey] = React.useState(getStoredByokKey() !== null)

  React.useEffect(() => {
    return store.onSaveStatus(setSaveStatus)
  }, [store])

  // The key only changes via Settings; re-check when the strip mounts or the
  // user navigates back to the workspace.
  React.useEffect(() => {
    setHasKey(getStoredByokKey() !== null)
  }, [])

  const saveText = {
    saved: 'All changes saved',
    saving: 'Saving…',
    unsaved: 'Unsaved changes',
    error: 'Save failed — retrying',
  }[saveStatus] ?? 'All changes saved'

  const tone = saveStatus === 'error' ? 'var(--danger)' : saveStatus === 'unsaved' ? 'var(--warning)' : 'var(--text-muted)'
  const aiText = hasKey ? 'AI key set' : 'No key — offline suggestions'

  return (
    <div
      data-testid="activity-strip"
      role="status"
      aria-live="polite"
      style={{
        height: 'var(--strip-h)',
        background: 'var(--shell)',
        borderTop: 'var(--border-width) solid var(--separator)',
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-4)',
        padding: '0 var(--space-4)',
        fontSize: 'var(--type-data)',
        color: 'var(--text-muted)',
        fontFamily: 'var(--font-mono)',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: tone }}>
        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: tone, display: 'inline-block' }} />
        {saveText}
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: hasKey ? 'var(--success)' : 'var(--border)', display: 'inline-block' }} />
        {aiText}
      </span>
      {readOnly && <span style={{ color: 'var(--warning)' }}>Read-only — another tab is editing</span>}
      {previewOpen && <span style={{ color: 'var(--accent)' }}>Preview — read-only page view</span>}
      {mode === 'blueprint' && <span>Blueprint — approve the page spec to unlock design work</span>}
    </div>
  )
}

/** The strip renders inside the controller provider; context may be absent in
 * isolation tests, in which case only store-derived statuses show. */
function useStripContextSafe(store: QuilStore): { mode: string; previewOpen: boolean; readOnly: boolean } {
  try {
    const ws = useWorkspace()
    return { mode: ws.mode, previewOpen: ws.previewOpen, readOnly: ws.readOnly }
  } catch {
    return { mode: 'design', previewOpen: false, readOnly: !store.isLeader() && store.getLifecycle() === 'ready' }
  }
}
