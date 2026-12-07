// ENG-EXTRACT-001 Phase 4a — characterization tests for buildProjectFromIntake.
// These pin the behaviour previously encoded in IntakeFlow.handleApproveStack
// (adversarial/negative cases first per AGENTS.md).
import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState, type ProjectState } from '../../src/core'
import { buildProjectFromIntake } from '../../src/engine/usecases/create-project'

function setSlot(state: ProjectState, slot: string, value: string): ProjectState {
  const r = applyCommand(state, {
    type: 'set_intake_slot',
    commandId: `cmd-${slot.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`,
    baseRev: state.rev,
    scope: { kind: 'project' },
    slot,
    value,
  })
  if (!r.ok) throw new Error(r.error.message)
  return r.state
}

function intakeState(opts: { purpose?: string; businessName?: string } = {}): ProjectState {
  let s = createProjectState('proj-fixture' as never, 'Draft')
  if (opts.businessName !== undefined) s = setSlot(s, 'businessName', opts.businessName)
  if (opts.purpose !== undefined) s = setSlot(s, 'purpose', opts.purpose)
  return s
}

const PAGES = [
  { name: 'Home', purpose: 'landing' },
  { name: 'About', purpose: 'company story' },
]

describe('buildProjectFromIntake — carry-over', () => {
  it('carries all 9 intake fields into the new project state', () => {
    const intake = intakeState({ purpose: 'Sell widgets', businessName: 'Acme' })
    const r = buildProjectFromIntake(intake, PAGES)
    if (!r.ok) throw new Error(r.error.message)
    // The intake map carries every pre-existing slot (set_intake_slot then adds
    // the pages slot to the carried map).
    for (const [k, v] of intake.intake) {
      expect(r.state.intake.get(k)).toEqual(v)
    }
    expect(r.state.intakeAnswers).toBe(intake.intakeAnswers)
    expect(r.state.facts).toBe(intake.facts)
    expect(r.state.pageIntake).toBe(intake.pageIntake)
    expect(r.state.brief).toBe(intake.brief)
    expect(r.state.turnRecords).toBe(intake.turnRecords)
    expect(r.state.seenTurnIds).toBe(intake.seenTurnIds)
    // set_intake_slot + confirm_intake each bump intakeRev; add_page does not.
    expect(r.state.intakeRev).toBe(intake.intakeRev + 2)
    expect(r.state.nextFactSeq).toBe(intake.nextFactSeq)
  })

  it('records the approved stack as the pages slot and adds the pages', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'Sell widgets' }), PAGES)
    if (!r.ok) throw new Error(r.error.message)
    const pagesSlot = r.state.intake.get('pages')
    expect(pagesSlot?.value).toEqual(PAGES)
    const pages = [...r.state.pages.values()]
    expect(pages.map((p) => p.name)).toEqual(['Home', 'About'])
    expect(pages.map((p) => p.id)).toEqual(['page-home-1', 'page-about-2'])
    expect(r.state.intakeStatus.project).toBe('confirmed')
  })
})

describe('buildProjectFromIntake — name derivation', () => {
  it('uses businessName when stated and non-blank', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p', businessName: 'Acme' }), PAGES)
    if (!r.ok) throw new Error(r.error.message)
    expect(r.state.name).toBe('Acme')
  })

  it('falls back to Untitled Project when businessName is missing', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), PAGES)
    if (!r.ok) throw new Error(r.error.message)
    expect(r.state.name).toBe('Untitled Project')
  })

  it('falls back to Untitled Project when businessName is blank', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p', businessName: '   ' }), PAGES)
    if (!r.ok) throw new Error(r.error.message)
    expect(r.state.name).toBe('Untitled Project')
  })
})

describe('buildProjectFromIntake — page-id slug rules (negative first)', () => {
  it('returns a typed error (not a throw) for a 200-character name', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), [
      { name: 'x'.repeat(200), purpose: 'p' },
    ])
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error.code).toBe('INVALID_PAGE_ID')
    expect(r.error.message).toContain('invalid id')
  })

  it('slugs spaces and symbols away', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), [{ name: 'My Home Page!', purpose: 'p' }])
    if (!r.ok) throw new Error(r.error.message)
    expect([...r.state.pages.values()][0]!.id).toBe('page-my-home-page--1')
  })

  it('slugs unicode names to a valid id', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), [{ name: 'Über Café', purpose: 'p' }])
    if (!r.ok) throw new Error(r.error.message)
    expect([...r.state.pages.values()][0]!.id).toBe('page--ber-caf--1')
  })

  it.each([
    ['__proto__', 'page--proto--1'],
  ])('sanitizes hostile page name %j to %j without throwing', (name, expectedId) => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), [{ name, purpose: 'p' }])
    if (!r.ok) throw new Error(r.error.message)
    expect([...r.state.pages.values()][0]!.id).toBe(expectedId)
    expect([...r.state.pages.values()][0]!.name).toBe(name)
  })

  it.each([
    ['\u202Eevil'],
    ['\u200Bx'],
  ])('rejects a page name with invisible/hostile control characters (fail closed): %j', (name) => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), [{ name, purpose: 'p' }])
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error.message).toBe("Each item in 'pages' must be { name, purpose } text")
  })
})

describe('buildProjectFromIntake — failure paths', () => {
  it('rejects confirmation when the purpose slot was never filled', () => {
    const r = buildProjectFromIntake(intakeState(), PAGES)
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error.code).toBe('COMMAND_REJECTED')
    expect(r.error.message).toBe(
      'Cannot confirm project intake: purpose must be stated and pages must have at least one entry',
    )
  })

  it('rejects an empty page stack via the confirm_intake precondition', () => {
    const r = buildProjectFromIntake(intakeState({ purpose: 'p' }), [])
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.error.message).toContain('pages must have at least one entry')
  })
})

describe('buildProjectFromIntake — determinism', () => {
  it('is idempotent for the same input modulo the fresh project id', () => {
    const intake = intakeState({ purpose: 'Sell widgets', businessName: 'Acme' })
    const a = buildProjectFromIntake(intake, PAGES)
    const b = buildProjectFromIntake(intake, PAGES)
    if (!a.ok || !b.ok) throw new Error('expected both to succeed')
    expect(b.state.name).toBe(a.state.name)
    expect([...b.state.pages.values()].map((p) => p.id)).toEqual([...a.state.pages.values()].map((p) => p.id))
    expect([...b.state.pages.values()].map((p) => p.name)).toEqual([...a.state.pages.values()].map((p) => p.name))
    expect(b.state.intakeStatus.project).toBe(a.state.intakeStatus.project)
    // Each call mints a fresh project id — the caller persists exactly once.
    expect(b.state.projectId).not.toBe(a.state.projectId)
  })
})
