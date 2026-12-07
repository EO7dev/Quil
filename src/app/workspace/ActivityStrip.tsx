// src/app/workspace/ActivityStrip.tsx
// Region — Activity strip (CMP-005). 48px contextual strip between header and
// workspace: AI generation/processing status, save and approval feedback,
// context-specific warnings. It is NOT a permanent activity log or notification
// feed and never reduces canvas space (fixed grid row). Every status carries
// text — the dot is decorative only (aria-hidden), never the sole signal.

import * as React from 'react'
import { getStoredByokKey } from '../../engine/ai/byok'
import type { QuilStore } from '../../engine/store'
import { useWorkspaceSelector, useControllerInstance } from './controller'
import { describeApplyError } from './apply-messages'
import { Icon } from '../../ui/Icon'
import { deriveStripState } from './strip-state'
import type { CommandError } from '../../core/commands'

export function ActivityStrip({ store }: { store: QuilStore }): React.ReactElement {
  const { mode: _mode, previewOpen, readOnly, commandError, setCommandError } = useStripContextSafe(store)
  void _mode
  const activePageId = useWorkspaceSelectorSafe((s) => s.activePageId)
  const requestState = useWorkspaceSelectorSafe((s) => s.requestState)
  const [saveStatus, setSaveStatus] = React.useState(store.getSaveStatus())
  const [hasKey, setHasKey] = React.useState(getStoredByokKey() !== null)

  // Document changes move the AI derivation (frame statuses, candidate trail,
  // page specs): re-render on rev — a stable primitive (C1-safe).
  const revKey = React.useSyncExternalStore(
    (cb) => store.subscribeSlice((st) => st.rev, cb),
    () => store.getState().rev
  )
  void revKey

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

  const tone = saveStatus === 'error' ? 'var(--danger)' : saveStatus === 'unsaved' ? 'var(--warning)' : 'var(--text-secondary)'
  // The seven-row priority table (strip-state.ts) — derived from real signals,
  // each row naming its source. One row at a time; never invented progress.
  const ai = deriveStripState({ store, activePageId, requestState, saveStatus })
  const aiTone = {
    danger: 'var(--danger)',
    warning: 'var(--warning)',
    accent: 'var(--accent)',
    success: 'var(--success)',
    'text-secondary': 'var(--text-secondary)',
  }[ai.tone]
  const keyText = hasKey ? 'Provider key set' : 'No provider key — offline mock only'

  return (
    <div
      data-testid="activity-strip"
      role="status"
      aria-live="polite"
      style={{
        minHeight: 'var(--strip-h)', // grows to wrap on narrow screens — text never clips
        background: 'var(--shell)',
        borderTop: 'var(--border-width) solid var(--separator)',
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        rowGap: 'var(--space-1)',
        gap: 'var(--space-4)',
        padding: '0 var(--space-4)',
        fontSize: 'var(--type-data)',
        color: 'var(--text-secondary)', // --text-muted is banned for text
        fontFamily: 'var(--font-mono)',
        overflow: 'hidden',
        whiteSpace: 'normal',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: tone }}>
        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: tone, display: 'inline-block' }} />
        {saveText}
      </span>
      <span
        data-testid="strip-ai-state"
        style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: aiTone, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', flexShrink: 1, minWidth: 0 }}
      >
        <Icon name={ai.priority <= 2 ? 'error' : ai.priority <= 5 ? 'loading' : 'check'} dense={true} aria-hidden="true" />
        <span>{ai.text}</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
        <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: '50%', background: hasKey ? 'var(--success)' : 'var(--border)', display: 'inline-block' }} />
        {keyText}
      </span>
      {commandError && (
        <span
          data-testid="command-error"
          role="alert"
          style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', color: 'var(--danger)' }}
        >
          <Icon name="error" dense={true} aria-hidden="true" />
          <span>{describeApplyError(commandError)}</span>
          <button
            type="button"
            data-testid="command-error-dismiss"
            aria-label="Dismiss error"
            onClick={() => setCommandError(null)}
            style={{ background: 'none', border: 'none', color: 'var(--text)', cursor: 'pointer', minHeight: 'var(--hit-area)', display: 'flex', alignItems: 'center' }}
          >
            <Icon name="close" dense={true} aria-hidden="true" />
          </button>
        </span>
      )}
      {readOnly && <span style={{ color: 'var(--warning)' }}>Read-only — another tab is editing</span>}
      {previewOpen && <span style={{ color: 'var(--accent)' }}>Preview — read-only page view</span>}
    </div>
  )
}

/** The strip renders inside the controller provider; context may be absent in
 * isolation tests, in which case only store-derived statuses show. */
/** Selector with an isolation-safe fallback (strip renders bare in some tests). */
function useWorkspaceSelectorSafe<T>(selector: (s: import('./controller').WorkspaceState) => T): T {
  try {
    return useWorkspaceSelector(selector)
  } catch {
    return selector(FALLBACK_STATE)
  }
}

const FALLBACK_STATE: import('./controller').WorkspaceState = {
  mode: 'design', dockTab: 'build', dockOpen: false, leftOpen: false, focusMode: false, paletteOpen: false, panning: false,
  activePageId: null, selectedId: null, zoom: 100, previewOpen: false, tool: 'select',
  viewportPreset: 'auto', inspectorFocusReq: 0,
  candidatePreview: { candidates: [], activeId: null }, requestState: { status: 'idle', error: null },
  commandError: null, narrow: false, compact: false, phone: false, readOnly: false,
  setMode: () => {}, setDockTab: () => {}, setDockOpen: () => {}, setLeftOpen: () => {},
  setFocusMode: () => {}, setPaletteOpen: () => {}, setPanning: () => {}, setActivePageId: () => {}, setSelectedId: () => {}, setZoom: () => {},
  setPreviewOpen: () => {}, setTool: () => {}, setViewportPreset: () => {},
  requestInspectorFocus: () => {}, setCandidatePreview: () => {},
  setRequestState: () => {}, setCommandError: () => {},
}

function useStripContextSafe(store: QuilStore): {
  mode: string
  previewOpen: boolean
  readOnly: boolean
  commandError: CommandError | null
  setCommandError: (error: null) => void
} {
  // Narrow selectors: the strip re-renders only when one of ITS signals
  // changes — a canvas selection change leaves it untouched (render-isolation
  // regression test).
  try {
    const mode = useWorkspaceSelector((s) => s.mode)
    const previewOpen = useWorkspaceSelector((s) => s.previewOpen)
    const readOnly = useWorkspaceSelector((s) => s.readOnly)
    const commandError = useWorkspaceSelector((s) => s.commandError)
    const controller = useControllerInstance()
    return {
      mode,
      previewOpen,
      readOnly,
      commandError,
      setCommandError: () => controller.setCommandError(null),
    }
  } catch {
    return {
      mode: 'design',
      previewOpen: false,
      readOnly: !store.isLeader() && store.getLifecycle() === 'ready',
      commandError: null,
      setCommandError: () => {},
    }
  }
}
