// supersede_decision — the "remove this rule" action.
//
// A rule must be able to stop applying without losing its history: the record
// stays with status 'superseded', and the elements it governed fall back to
// the next scope down (the resolver decides, deterministically).

import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState, resolveElement } from '../../src/core'
import type { ElementId, PageId, ProjectId } from '../../src/core'
import { newCommandId } from '../../src/engine/command-id'

function build(): { state: ReturnType<typeof createProjectState>; pageId: PageId; buttonId: ElementId } {
  const pageId = 'page-home' as PageId
  const buttonId = 'el-cta' as ElementId
  let state = createProjectState('proj-supersede' as ProjectId, 'Supersede')

  const page = applyCommand(state, {
    type: 'add_page', commandId: newCommandId('p') as never, baseRev: state.rev, pageId, name: 'Home',
  })
  if (!page.ok) throw new Error('page failed')
  state = page.state

  const section = applyCommand(state, {
    type: 'add_section', commandId: newCommandId('s') as never, baseRev: state.rev, sectionId: 'sec-home' as ElementId, pageId,
    props: { bgColor: '#101014', padding: { value: 24 } },
  })
  if (!section.ok) throw new Error('section failed')
  state = section.state

  const button = applyCommand(state, {
    type: 'add_element', commandId: newCommandId('e') as never, baseRev: state.rev, elementId: buttonId, parentId: 'sec-home' as ElementId,
    kind: 'button', props: { label: 'Go', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
  })
  if (!button.ok) throw new Error('element failed')
  state = button.state

  // A global rule over every button.
  const rule = applyCommand(state, {
    type: 'set_property', commandId: newCommandId('r') as never, baseRev: state.rev, targetId: buttonId,
    property: 'bgColor', value: '#202024', scope: { kind: 'global', targetType: 'button' },
  })
  if (!rule.ok) throw new Error('rule failed: ' + rule.error.message)
  state = rule.state

  return { state, pageId, buttonId }
}

describe('supersede_decision', () => {
  it('stops the rule from applying and keeps its history', () => {
    const { state, buttonId } = build()
    const decisionId = [...state.decisions.keys()][0]!

    // Before: the rule governs the button.
    const before = resolveElement(state, buttonId)
    expect(before.ok).toBe(true)
    if (!before.ok) return
    expect(before.result.props.bgColor).toBe('#202024')

    const superseded = applyCommand(state, {
      type: 'supersede_decision', commandId: newCommandId('sup') as never, baseRev: state.rev, decisionId,
    })
    expect(superseded.ok).toBe(true)
    if (!superseded.ok) return

    // The rule is no longer live, and the element falls back to its base prop.
    const decision = superseded.state.decisions.get(decisionId)
    expect(decision?.status).toBe('superseded')

    const after = resolveElement(superseded.state, buttonId)
    expect(after.ok).toBe(true)
    if (!after.ok) return
    expect(after.result.props.bgColor).toBe('#1C1C1A')
  })

  it('is idempotent — superseding twice changes nothing', () => {
    const { state } = build()
    const decisionId = [...state.decisions.keys()][0]!

    const first = applyCommand(state, {
      type: 'supersede_decision', commandId: newCommandId('sup1') as never, baseRev: state.rev, decisionId,
    })
    if (!first.ok) throw new Error('first failed')

    const second = applyCommand(first.state, {
      type: 'supersede_decision', commandId: newCommandId('sup2') as never, baseRev: first.state.rev, decisionId,
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return
    // A no-op command produces no patches — the document is unchanged.
    expect(second.patches.length).toBe(0)
  })

  it('rejects an unknown decision id without touching state', () => {
    const { state } = build()
    const result = applyCommand(state, {
      type: 'supersede_decision', commandId: newCommandId('sup') as never, baseRev: state.rev, decisionId: 'dec-does-not-exist' as never,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('TARGET_MISSING')
  })

  it('rejects a stale base revision', () => {
    const { state } = build()
    const result = applyCommand(state, {
      type: 'supersede_decision', commandId: newCommandId('sup') as never, baseRev: state.rev + 5, decisionId: [...state.decisions.keys()][0]!,
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error.code).toBe('STALE_BASE')
  })
})
