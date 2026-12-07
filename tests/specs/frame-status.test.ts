// Frame status — the progressive-spec state machine.
//
// A frame's status must survive a reload (it is persisted in the spec), and
// editing an approved frame must flag it 'spec-changed' without silently
// mutating what is on the canvas.

import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState } from '../../src/core'
import type { PageId, ProjectId } from '../../src/core'
import { newCommandId } from '../../src/engine/command-id'

function build(): { state: ReturnType<typeof createProjectState>; pageId: PageId } {
  const pageId = 'page-home' as PageId
  let state = createProjectState('proj-frames' as ProjectId, 'Frames')

  const page = applyCommand(state, {
    type: 'add_page', commandId: newCommandId('p') as never, baseRev: state.rev, pageId, name: 'Home',
  })
  if (!page.ok) throw new Error('page failed')
  state = page.state

  const spec = applyCommand(state, {
    type: 'set_page_spec', commandId: newCommandId('spec') as never, baseRev: state.rev, pageId,
    spec: {
      pageId,
      name: 'Home',
      purpose: 'Landing',
      version: 1,
      sections: [
        {
          key: 'hero', role: 'hero', purpose: 'Welcome', goal: 'Convert', layout: 'stack', emphasis: 'primary', status: 'pending',
          elements: [{ key: 'title', kind: 'heading', purpose: 'Headline', required: true }],
        },
      ],
    },
  })
  if (!spec.ok) throw new Error('spec failed: ' + spec.error.message)
  state = spec.state

  const approved = applyCommand(state, {
    type: 'approve_page_spec', commandId: newCommandId('approve') as never, baseRev: state.rev, pageId, baseSpecVersion: 1,
  })
  if (!approved.ok) throw new Error('approve failed: ' + approved.error.message)
  state = approved.state

  return { state, pageId }
}

function frameStatus(state: ReturnType<typeof createProjectState>, pageId: PageId, key: string): string | undefined {
  return state.pageSpecs.get(pageId)?.sections.find((s) => s.key === key)?.status
}

describe('frame status', () => {
  it('accepts an explicit status patch', () => {
    const { state, pageId } = build()
    const spec = state.pageSpecs.get(pageId)!
    const result = applyCommand(state, {
      type: 'edit_page_spec', commandId: newCommandId('status') as never, baseRev: state.rev, pageId,
      baseSpecVersion: spec.version,
      ops: [{ op: 'update_section', key: 'hero', patch: { status: 'generating' } }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(frameStatus(result.state, pageId, 'hero')).toBe('generating')
  })

  it('flags an approved frame as spec-changed when its content is edited', () => {
    const { state: built, pageId } = build()

    // A frame becomes approved when its variant is approved (the generation
    // flow sets that explicitly) — approving the blueprint approves the plan,
    // not each frame.
    const spec = built.pageSpecs.get(pageId)!
    const approved = applyCommand(built, {
      type: 'edit_page_spec', commandId: newCommandId('approve-frame') as never, baseRev: built.rev, pageId,
      baseSpecVersion: spec.version,
      ops: [{ op: 'update_section', key: 'hero', patch: { status: 'approved' } }],
    })
    if (!approved.ok) throw new Error('frame approve failed: ' + approved.error.message)
    expect(frameStatus(approved.state, pageId, 'hero')).toBe('approved')

    const approvedSpec = approved.state.pageSpecs.get(pageId)!
    const result = applyCommand(approved.state, {
      type: 'edit_page_spec', commandId: newCommandId('edit') as never, baseRev: approved.state.rev, pageId,
      baseSpecVersion: approvedSpec.version,
      ops: [{ op: 'update_element', sectionKey: 'hero', key: 'title', patch: { purpose: 'A different headline' } }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(frameStatus(result.state, pageId, 'hero')).toBe('spec-changed')
  })

  it('does not flag a frame when the edit only sets the status', () => {
    const { state, pageId } = build()
    const spec = state.pageSpecs.get(pageId)!
    const result = applyCommand(state, {
      type: 'edit_page_spec', commandId: newCommandId('status') as never, baseRev: state.rev, pageId,
      baseSpecVersion: spec.version,
      ops: [{ op: 'update_section', key: 'hero', patch: { status: 'needs-approval' } }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(frameStatus(result.state, pageId, 'hero')).toBe('needs-approval')
  })

  it('adds a new frame as pending', () => {
    const { state, pageId } = build()
    const spec = state.pageSpecs.get(pageId)!
    const result = applyCommand(state, {
      type: 'edit_page_spec', commandId: newCommandId('add') as never, baseRev: state.rev, pageId,
      baseSpecVersion: spec.version,
      ops: [{
        op: 'add_section', afterKey: 'hero',
        section: {
          key: 'pricing', role: 'pricing', purpose: 'Plans', goal: 'Convert', layout: 'stack', emphasis: 'primary',
          elements: [{ key: 'pricing-title', kind: 'heading', purpose: 'Plans headline', required: true }],
        },
      }],
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(frameStatus(result.state, pageId, 'pricing')).toBe('pending')
  })

  it('rejects a stale spec version', () => {
    const { state, pageId } = build()
    const result = applyCommand(state, {
      type: 'edit_page_spec', commandId: newCommandId('stale') as never, baseRev: state.rev, pageId,
      baseSpecVersion: 99,
      ops: [{ op: 'update_section', key: 'hero', patch: { status: 'approved' } }],
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('STALE_SPEC')
  })
})
