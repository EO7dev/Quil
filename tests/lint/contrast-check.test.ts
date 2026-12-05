// Contrast-gate tests (Phase 1). The script under test reads the REAL hex
// values out of src/ui/tokens.css — never a copy — and enforces the DEC-019
// 7:1 text gate over the allowed-pairs table, plus the 3:1 non-text mark gate.
import { describe, expect, it } from 'vitest'
import {
  ALLOWED_MARK_PAIRS,
  ALLOWED_TEXT_PAIRS,
  checkPairs,
  loadTokenColours,
  ratio,
} from '../../scripts/contrast-check.mjs'

describe('contrast ratio math', () => {
  it('matches the WCAG definition (black on white = 21:1)', () => {
    expect(ratio('#000000', '#FFFFFF')).toBeCloseTo(21, 1)
  })
  it('is symmetric up to ordering (same colour = 1:1)', () => {
    expect(ratio('#8BA7FF', '#8BA7FF')).toBe(1)
  })
  it('rejects malformed colours instead of silently scoring them', () => {
    expect(() => ratio('#12345', '#FFFFFF')).toThrow()
    expect(() => ratio('red', '#FFFFFF')).toThrow()
    expect(() => ratio('', '#FFFFFF')).toThrow()
  })
})

describe('token sheet parsing (real file, not a copy)', () => {
  const colours = loadTokenColours()
  it('finds the immutable anchors at their approved values (DEC-002)', () => {
    expect(colours['--shell']).toBe('#090B0F')
    expect(colours['--panel']).toBe('#141820')
    expect(colours['--elevated']).toBe('#202733')
    expect(colours['--accent']).toBe('#8BA7FF')
    expect(colours['--canvas']).toBe('#0E1219')
    expect(colours['--text']).toBe('#F2F4F8')
  })
  it('no shadow tokens remain (DEC-019: shadows removed from chrome)', () => {
    expect(Object.keys(colours).filter(k => k.includes('shadow'))).toEqual([])
  })
})

describe('allowed-pairs gate over the real sheet', () => {
  it('every allowed text pair is >= 7:1', () => {
    const failures = checkPairs(ALLOWED_TEXT_PAIRS, 7)
    expect(failures).toEqual([])
  })
  it('every allowed non-text mark pair is >= 3:1', () => {
    const failures = checkPairs(ALLOWED_MARK_PAIRS, 3)
    expect(failures).toEqual([])
  })
  it('accent text is allowed ONLY on shell/canvas/panel (DEC-019)', () => {
    const accentTextSurfaces = ALLOWED_TEXT_PAIRS
      .filter(([fg]: [string, string]) => fg === '--accent')
      .map(([, bg]: [string, string]) => bg)
    expect(accentTextSurfaces.sort()).toEqual(['--canvas', '--panel', '--shell'])
  })
  it('--text-muted is in NO text pair and fails 7:1 on every surface (muted-as-text swap fails the gate)', () => {
    const colours = loadTokenColours()
    const muted = colours['--text-muted']
    if (!muted) throw new Error('--text-muted missing from token sheet')
    expect(ALLOWED_TEXT_PAIRS.some(([fg]: [string, string]) => fg === '--text-muted')).toBe(false)
    for (const bg of ['--shell', '--canvas', '--panel', '--hover', '--selected', '--accent-soft', '--elevated']) {
      const surface = colours[bg]
      if (!surface) throw new Error(`surface ${bg} missing from token sheet`)
      expect(ratio(muted, surface), `muted on ${bg}`).toBeLessThan(7)
    }
  })
})

describe('adversarial: the gate fails when a sub-gate pair is added', () => {
  it('swapping --text-muted in as text on --elevated fails with its real ratio (5.15:1)', () => {
    const failures = checkPairs([['--text-muted', '--elevated']], 7)
    expect(failures).toHaveLength(1)
    const first = failures[0]
    if (!first) throw new Error('expected one failure')
    expect(first.ratio).toBeCloseTo(5.15, 1)
  })
  it('an unknown token name is reported as an error, never a pass', () => {
    expect(() => checkPairs([['--text', '--not-a-real-token']], 7)).toThrow(/unknown token/)
  })
})
