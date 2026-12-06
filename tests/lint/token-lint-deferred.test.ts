// Token-lint strict-mode deferral tests (Phase 1). In fail mode, DEC-019
// violations are fatal unless the (file, class) is explicitly deferred to a
// named later phase with a reason — the escape hatch is itself under test.
import { describe, expect, it } from 'vitest'
import { DEFERRED, scanAntiSlop, splitDeferred } from '../../scripts/token-lint.mjs'

describe('deferral register', () => {
  it('each deferral names a file, a class, a phase and a reason', () => {
    for (const d of DEFERRED) {
      expect(d.file).toMatch(/^src\//)
      expect(DEFERRED.map((x: { cls: string }) => x.cls)).toContain(d.cls)
      expect(d.phase).toMatch(/^Phase \d+$/)
      expect(d.reason.length).toBeGreaterThan(10)
    }
  })
  it('is short and explicit — nothing is deferred by default', () => {
    expect(DEFERRED.length).toBeLessThanOrEqual(3)
  })
})

describe('splitDeferred', () => {
  it('sends the DecisionList dimmed-opacity finding to Phase 10, not the gate', () => {
    const findings = scanAntiSlop('opacity: dimmed ? 0.55 : 1,', 'src/app/workspace/DecisionList.tsx')
    const { fatal, deferred } = splitDeferred(findings)
    expect(fatal).toEqual([])
    expect(deferred).toHaveLength(1)
    const first = deferred[0]
    if (!first) throw new Error('expected the DecisionList finding deferred')
    expect(first.deferredTo).toBe('Phase 10')
  })
  it('does NOT shield other classes in the same file', () => {
    const findings = scanAntiSlop(
      'opacity: dimmed ? 0.55 : 1,\nzIndex: 50,',
      'src/app/workspace/DecisionList.tsx'
    )
    const { fatal, deferred } = splitDeferred(findings)
    expect(deferred.map((f: { cls: string }) => f.cls)).toEqual(['opacity'])
    expect(fatal.map((f: { cls: string }) => f.cls)).toEqual(['z-index'])
  })
  it('non-deferred files stay fully fatal', () => {
    const findings = scanAntiSlop('opacity: 0.5;', 'src/ui/base.css')
    expect(splitDeferred(findings).deferred).toEqual([])
    expect(splitDeferred(findings).fatal).toHaveLength(1)
  })
})
