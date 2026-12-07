// src/app/workspace/strip-state.ts
// The activity strip's AI state, derived honestly from real signals — the
// seven-row priority table verbatim from WORKSPACE_STATE_CONTRACT §5.2:
//
//   1 Failed                provider request errored, or save status `error`
//   2 Waiting — Review      any frame `needs-approval` or any candidate `proposed`
//   3 Waiting — Spec        active page spec `draft`
//   4 Running — Decisions   variant provider request in flight
//   5 Running — Generating  any frame `generating`
//   6 Completed             all frames `approved` and no unresolved candidates
//   7 Idle                  none of the above
//
// Rules (binding): never fabricate percentages or counts of work not
// observable in state; every row names its real source; "waiting" and
// "running" are visually distinct tones; DEC-007 — the strip is contextual
// status, never an event log.

import type { PageId } from '../../core'
import type { QuilStore } from '../../engine/store'
import type { RequestState } from './controller'

export type StripTone = 'danger' | 'warning' | 'accent' | 'success' | 'text-secondary'

export interface StripAiState {
  priority: 1 | 2 | 3 | 4 | 5 | 6 | 7
  /** State text naming the real source (page, provider, repository). */
  text: string
  tone: StripTone
}

interface StripInputs {
  store: QuilStore
  activePageId: PageId | null
  requestState: RequestState
  saveStatus: 'saved' | 'saving' | 'unsaved' | 'error'
}

/** Frame status across the active page's spec sections. */
function framesOf(store: QuilStore, activePageId: PageId | null): string[] {
  if (!activePageId) return []
  const spec = store.getState().pageSpecs.get(activePageId)
  return spec ? spec.sections.map((s) => s.status) : []
}

/** Candidates still awaiting a decision whose target element lives on the
 * active page (node lookup through the document — no copies). */
function proposedOnPage(store: QuilStore, activePageId: PageId | null): number {
  const state = store.getState()
  return state.candidateTrail.filter((entry) => {
    if (entry.outcome !== 'proposed') return false
    if (!activePageId) return true
    const node = state.nodes.get(entry.targetId)
    return !node || node.pageId === activePageId
  }).length
}

export function deriveStripState({ store, activePageId, requestState, saveStatus }: StripInputs): StripAiState {
  const state = store.getState()
  const page = activePageId ? state.pages.get(activePageId) : undefined
  const pageName = page?.name ?? 'this page'
  const frames = framesOf(store, activePageId)
  const proposed = proposedOnPage(store, activePageId)

  // 1 — Failed: provider request errored, or save status `error`.
  if (requestState.status === 'error') {
    return {
      priority: 1,
      text: `${requestState.error ?? 'Generation failed'} (source: provider request)`,
      tone: 'danger',
    }
  }
  if (saveStatus === 'error') {
    return {
      priority: 1,
      text: 'Save failed — Quil retries automatically; if it keeps failing, check browser storage (source: repository)',
      tone: 'danger',
    }
  }

  // 2 — Waiting for user — Review: needs-approval frames or proposed candidates.
  const needsApproval = frames.filter((s) => s === 'needs-approval').length
  if (needsApproval > 0 || proposed > 0) {
    return {
      priority: 2,
      text: `Waiting for you — review generated alternatives in Review mode (source: ${needsApproval > 0 ? `frame status on '${pageName}'` : 'candidate tray'})`,
      tone: 'warning',
    }
  }

  // 3 — Waiting for user — Page Specification: active page spec `draft`.
  const spec = activePageId ? state.pageSpecs.get(activePageId) : undefined
  if (spec?.status === 'draft') {
    return {
      priority: 3,
      text: `Blueprint draft on '${pageName}' — approve the page spec to unlock design work (source: page specification)`,
      tone: 'warning',
    }
  }

  // 4 — Running — Design Decisions: variant provider request in flight.
  if (requestState.status === 'running') {
    return {
      priority: 4,
      text: 'Generating alternatives with your provider — cancel from the Build tab (source: provider request)',
      tone: 'accent',
    }
  }

  // 5 — Running — Generating: any frame `generating`.
  const generating = frames.find((s) => s === 'generating')
  if (generating) {
    const generatingKey = spec?.sections.find((s) => s.status === 'generating')?.key
    return {
      priority: 5,
      text: `Generating section '${generatingKey ?? '…'}' on '${pageName}' (source: frame status)`,
      tone: 'accent',
    }
  }

  // 6 — Completed: all frames `approved` and no unresolved candidates here.
  if (spec && spec.sections.length > 0 && frames.every((s) => s === 'approved') && proposed === 0) {
    return {
      priority: 6,
      text: `Page complete — every frame approved on '${pageName}' (source: frame status)`,
      tone: 'success',
    }
  }

  // 7 — Idle.
  return {
    priority: 7,
    text: 'Idle — select an element and generate alternatives, or edit the blueprint',
    tone: 'text-secondary',
  }
}
