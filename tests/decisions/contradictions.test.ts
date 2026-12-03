import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState } from '../../src/core'
import type { ElementId, PageId, ProjectId, ProjectState } from '../../src/core'
import {
  affectedCount,
  detectContradictions,
  scopeLabel,
} from '../../src/core/contradictions'

function newCommandId(seed: string): string {
  return `cmd-${seed}-${Math.random().toString(36).slice(2, 10)}`
}

function baseState(): ProjectState {
  return createProjectState('proj-contradictions' as ProjectId, 'Contradictions')
}

/** A page with one section and one button. */
function withButton(): ProjectState {
  let state = baseState()
  const pageId = 'page-1' as PageId
  const sectionId = 'sec-1' as ElementId
  const buttonId = 'el-btn' as ElementId

  const page = applyCommand(state, {
    type: 'add_page',
    commandId: newCommandId('page') as never,
    baseRev: state.rev,
    pageId,
    name: 'Home',
  })
  expect(page.ok).toBe(true)
  if (!page.ok) throw new Error("command failed")
  state = page.state

  const section = applyCommand(state, {
    type: 'add_section',
    commandId: newCommandId('section') as never,
    baseRev: state.rev,
    sectionId,
    pageId,
    props: {},
  })
  expect(section.ok).toBe(true)
  if (!section.ok) throw new Error("command failed")
  state = section.state

  const button = applyCommand(state, {
    type: 'add_element',
    commandId: newCommandId('button') as never,
    baseRev: state.rev,
    elementId: buttonId,
    parentId: sectionId,
    kind: 'button',
    props: { label: 'Go', bgColor: '#111113', textColor: '#ECECE8' },
  })
  expect(button.ok).toBe(true)
  if (!button.ok) throw new Error("command failed")
  return button.state
}

describe('zero-match rules', () => {
  it('accepts a global rule created before its elements exist', () => {
    const state = baseState()
    const result = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('global') as never,
      baseRev: state.rev,
      targetId: 'el-missing' as ElementId,
      property: 'bgColor',
      value: '#101014',
      scope: { kind: 'global', targetType: 'button' },
    } as never)

    // The element does not exist, so this command is rejected on the target —
    // but the point of the test is that the rule itself is not rejected for
    // matching zero elements. Use a real element on a page with no buttons.
    expect(result.ok).toBe(false)

    // A rule on a kind that exists nowhere is created through a real element.
    const withButtonState = withButton()
    const rule = applyCommand(withButtonState, {
      type: 'set_property',
      commandId: newCommandId('rule') as never,
      baseRev: withButtonState.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#202024',
      scope: { kind: 'global', targetType: 'text' },
    })
    expect(rule.ok).toBe(true)
    if (!rule.ok) throw new Error("command failed")
  })

  it('surfaces a rule that matches nothing as an advisory contradiction', () => {
    const state = withButton()
    const rule = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('rule') as never,
      baseRev: state.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#202024',
      scope: { kind: 'global', targetType: 'text' },
    })
    expect(rule.ok).toBe(true)
    if (!rule.ok) throw new Error("command failed")

    const contradictions = detectContradictions(rule.state)
    const zeroMatch = contradictions.find((c) => c.code === 'zero-match-rule')
    expect(zeroMatch).toBeTruthy()
    expect(zeroMatch?.property).toBe('bgColor')
    // Advisory only — it never blocks.
    expect(zeroMatch?.severity).toBe('info')
  })
})

describe('shadowed rules', () => {
  it('reports a global rule overridden by a narrower scope', () => {
    let state = withButton()

    const globalRule = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('global') as never,
      baseRev: state.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#202024',
      scope: { kind: 'global', targetType: 'button' },
    })
    expect(globalRule.ok).toBe(true)
    if (!globalRule.ok) throw new Error("command failed")
    if (!globalRule.ok) throw new Error('command failed')
    state = globalRule.state

    const instanceRule = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('instance') as never,
      baseRev: state.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#303034',
      scope: { kind: 'instance', elementId: 'el-btn' as ElementId },
    })
    expect(instanceRule.ok).toBe(true)
    if (!instanceRule.ok) throw new Error("command failed")
    if (!instanceRule.ok) throw new Error('command failed')
    state = instanceRule.state

    const contradictions = detectContradictions(state)
    const shadowed = contradictions.filter((c) => c.code === 'shadowed-rule')
    expect(shadowed.length).toBe(1)

    // The losing rule is the global one; the winner is the instance one.
    const globalDecision = [...state.decisions.values()].find(
      (d) => d.scope.kind === 'global' && d.property === 'bgColor'
    )
    const instanceDecision = [...state.decisions.values()].find(
      (d) => d.scope.kind === 'instance' && d.property === 'bgColor'
    )
    expect(shadowed[0]?.decisionId).toBe(globalDecision?.id)
    expect(shadowed[0]?.winningDecisionId).toBe(instanceDecision?.id)
    expect(shadowed[0]?.elementId).toBe('el-btn')
    expect(shadowed[0]?.property).toBe('bgColor')
  })

  it('does not report two rules that agree on the value', () => {
    let state = withButton()
    const globalRule = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('global') as never,
      baseRev: state.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#202024',
      scope: { kind: 'global', targetType: 'button' },
    })
    if (!globalRule.ok) throw new Error("command failed")
    state = globalRule.state
    const instanceRule = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('instance') as never,
      baseRev: state.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#202024',
      scope: { kind: 'instance', elementId: 'el-btn' as ElementId },
    })
    if (!instanceRule.ok) throw new Error("command failed")
    state = instanceRule.state

    const shadowed = detectContradictions(state).filter((c) => c.code === 'shadowed-rule')
    expect(shadowed.length).toBe(0)
  })
})

describe('drift', () => {
  it('reports an element whose own value is overridden by a rule', () => {
    const state = withButton()
    const rule = applyCommand(state, {
      type: 'set_property',
      commandId: newCommandId('rule') as never,
      baseRev: state.rev,
      targetId: 'el-btn' as ElementId,
      property: 'bgColor',
      value: '#202024',
      scope: { kind: 'global', targetType: 'button' },
    })
    expect(rule.ok).toBe(true)
    if (!rule.ok) throw new Error("command failed")

    const drift = detectContradictions(rule.state).filter((c) => c.code === 'drift')
    expect(drift.length).toBeGreaterThan(0)
    expect(drift[0]?.elementId).toBe('el-btn')
    expect(drift[0]?.property).toBe('bgColor')
  })
})

describe('affected counts', () => {
  it('counts elements per scope', () => {
    const state = withButton()
    expect(
      affectedCount(state, { kind: 'global', targetType: 'button' })
    ).toBe(1)
    expect(
      affectedCount(state, { kind: 'page', pageId: 'page-1' as PageId, targetType: 'button' })
    ).toBe(1)
    expect(
      affectedCount(state, { kind: 'page', pageId: 'page-1' as PageId, targetType: 'heading' })
    ).toBe(0)
    expect(
      affectedCount(state, { kind: 'instance', elementId: 'el-btn' as ElementId })
    ).toBe(1)
  })
})

describe('scope labels', () => {
  it('uses product language for the page scope', () => {
    expect(scopeLabel({ kind: 'global', targetType: 'button' })).toBe('Global')
    expect(scopeLabel({ kind: 'page', pageId: 'p' as PageId, targetType: 'button' })).toBe('Screen')
    expect(scopeLabel({ kind: 'instance', elementId: 'e' as ElementId })).toBe('Instance')
  })
})
