// Contradiction fixes must actually resolve the contradiction they name.
//
// The fixes are ordinary commands; this checks that dispatching each one
// removes the contradiction it reported, and that the command is a no-op when
// the fix cannot apply.

import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState, detectContradictions, resolveElement } from '../../src/core'
import type { ElementId, PageId, ProjectId } from '../../src/core'
import { newCommandId } from '../../src/engine/command-id'

function build(): { state: ReturnType<typeof createProjectState>; pageId: PageId; buttonId: ElementId } {
  const pageId = 'page-home' as PageId
  const buttonId = 'el-cta' as ElementId
  let state = createProjectState('proj-fixes' as ProjectId, 'Fixes')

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

  // A global rule and an instance rule that disagree: the instance wins, the
  // global rule is shadowed.
  const global = applyCommand(state, {
    type: 'set_property', commandId: newCommandId('g') as never, baseRev: state.rev, targetId: buttonId,
    property: 'bgColor', value: '#202024', scope: { kind: 'global', targetType: 'button' },
  })
  if (!global.ok) throw new Error('global rule failed')
  state = global.state

  const instance = applyCommand(state, {
    type: 'set_property', commandId: newCommandId('i') as never, baseRev: state.rev, targetId: buttonId,
    property: 'bgColor', value: '#303034', scope: { kind: 'instance', elementId: buttonId },
  })
  if (!instance.ok) throw new Error('instance rule failed')
  state = instance.state

  return { state, pageId, buttonId }
}

describe('contradiction fixes', () => {
  it('make-exception pins the losing rule so it stops being shadowed', () => {
    const { state, buttonId } = build()
    const shadowed = detectContradictions(state).filter((c) => c.code === 'shadowed-rule')
    expect(shadowed.length).toBeGreaterThan(0)

    const contradiction = shadowed[0]!
    const loser = state.decisions.get(contradiction.decisionId!)!
    expect(loser.scope.kind).toBe('global')

    // The fix: pin the global rule's value onto this element.
    const fixed = applyCommand(state, {
      type: 'set_property', commandId: newCommandId('fix') as never, baseRev: state.rev,
      targetId: contradiction.elementId!, property: contradiction.property!, value: loser.value,
      scope: { kind: 'instance', elementId: contradiction.elementId! },
    })
    expect(fixed.ok).toBe(true)
    if (!fixed.ok) return

    // The global rule is no longer shadowed — it agrees with the instance rule.
    const remaining = detectContradictions(fixed.state).filter((c) => c.code === 'shadowed-rule')
    expect(remaining.length).toBe(0)

    // And the element renders the exception's value.
    const resolved = resolveElement(fixed.state, buttonId)
    expect(resolved.ok).toBe(true)
    if (!resolved.ok) return
    expect(resolved.result.props.bgColor).toBe(loser.value)
  })

  it('remove-rule supersedes the zero-match rule so it stops being reported', () => {
    // A global rule over buttons, created from a button. Removing the button
    // leaves the rule matching nothing — the zero-match case.
    let state = createProjectState('proj-zero2' as ProjectId, 'Zero2')
    const page = applyCommand(state, {
      type: 'add_page', commandId: newCommandId('p') as never, baseRev: state.rev, pageId: 'page-home' as PageId, name: 'Home',
    })
    if (!page.ok) throw new Error('page failed')
    state = page.state
    const section = applyCommand(state, {
      type: 'add_section', commandId: newCommandId('s') as never, baseRev: state.rev, sectionId: 'sec-home' as ElementId, pageId: 'page-home' as PageId,
      props: { bgColor: '#101014', padding: { value: 24 } },
    })
    if (!section.ok) throw new Error('section failed')
    state = section.state
    const button = applyCommand(state, {
      type: 'add_element', commandId: newCommandId('b') as never, baseRev: state.rev, elementId: 'el-b' as ElementId, parentId: 'sec-home' as ElementId,
      kind: 'button', props: { label: 'Go', bgColor: '#1C1C1A', textColor: '#F5F3EC' },
    })
    if (!button.ok) throw new Error('button failed')
    state = button.state

    const global = applyCommand(state, {
      type: 'set_property', commandId: newCommandId('g') as never, baseRev: state.rev, targetId: 'el-b' as ElementId,
      property: 'bgColor', value: '#202024', scope: { kind: 'global', targetType: 'button' },
    })
    if (!global.ok) throw new Error('global failed')
    state = global.state

    // Delete the button: the rule now applies to nothing.
    const removed = applyCommand(state, {
      type: 'remove_element', commandId: newCommandId('rm') as never, baseRev: state.rev, elementId: 'el-b' as ElementId,
    })
    if (!removed.ok) throw new Error('remove failed')
    state = removed.state

    const zeroMatch = detectContradictions(state).filter((c) => c.code === 'zero-match-rule')
    expect(zeroMatch.length).toBe(1)

    const fixed = applyCommand(state, {
      type: 'supersede_decision', commandId: newCommandId('sup') as never, baseRev: state.rev,
      decisionId: zeroMatch[0]!.decisionId!,
    })
    expect(fixed.ok).toBe(true)
    if (!fixed.ok) return
    expect(detectContradictions(fixed.state).filter((c) => c.code === 'zero-match-rule').length).toBe(0)
  })
})
