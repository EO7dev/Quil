// Anti-slop linter tests (Phase 0, DEC-019 draft). Adversarial and negative
// cases first, then the seeded happy-path violation for each of the seven
// pattern classes. The linter under test is scripts/token-lint.mjs (imported
// as a module — it runs its CLI only when executed directly).
import { describe, expect, it } from 'vitest'
import { ANTI_SLOP_CLASSES, scanAntiSlop } from '../../scripts/token-lint.mjs'

const classes = () => ANTI_SLOP_CLASSES.map((c: { cls: string }) => c.cls)
const classesCaught = (content: string) => new Set(scanAntiSlop(content).map((f: { cls: string }) => f.cls))

describe('token-lint anti-slop scan: negative cases (must NOT be flagged)', () => {
  it('accepts token references and sanctioned transparency', () => {
    const clean = [
      "style={{ position: 'absolute', background: 'var(--backdrop)', zIndex: 'var(--z-dock)' }}",
      'zIndex: calc(var(--z-dock) + 1),',
      'color: var(--text-secondary),',
      'opacity: visible ? 1 : 0,', // enter/exit fade endpoints; nothing rests partial
      'opacity: 1,',
      'opacity: 0,',
      'transition: opacity var(--motion-fast),',
      'const opacityTokens = { panel: var(--panel) }',
    ].join('\n')
    expect(scanAntiSlop(clean)).toEqual([])
  })

  it('does not flag a bare word that merely contains a class substring', () => {
    expect(scanAntiSlop('const gradientSpec = readSpec()')).toEqual([])
    expect(scanAntiSlop('background: var(--panel);')).toEqual([])
  })

  it('exempts tokens.css itself (sanctioned --backdrop/--overlay/--shadow definitions live there)', () => {
    const tokenDefs = '--overlay: rgba(0, 0, 0, 0.85);\n--backdrop: rgba(0, 0, 0, 0.6);\n--shadow-1: 0 1px 3px rgba(0, 0, 0, 0.45);'
    expect(scanAntiSlop(tokenDefs, 'src/ui/tokens.css')).toEqual([])
  })
})

describe('token-lint anti-slop scan: adversarial / boundary cases (must be flagged)', () => {
  it('flags fractional opacity hidden in a ternary (S3: nothing rests at partial opacity)', () => {
    const f = scanAntiSlop('opacity: dimmed ? 0.55 : 1,')
    expect(f.map((x: { cls: string }) => x.cls)).toContain('opacity')
  })

  it('flags JS camelCase and CSS kebab-case forms alike', () => {
    expect(scanAntiSlop('boxShadow: var(--shadow-2),').map((x: { cls: string }) => x.cls)).toContain('shadow')
    expect(scanAntiSlop('backdropFilter: blur(8px),').map((x: { cls: string }) => x.cls)).toContain('filter')
  })

  it('flags a --backdrop/--overlay DEFINITION outside tokens.css', () => {
    const f = scanAntiSlop('--backdrop: rgba(0, 0, 0, 0.6);', 'src/app/workspace/Shell.tsx')
    expect(f.map((x: { cls: string }) => x.cls)).toContain('color-function')
  })

  it('flags every alpha colour function literal', () => {
    for (const line of ['color: rgba(0, 0, 0, 0.4);', 'border-color: hsla(220, 10%, 20%, 0.5);']) {
      expect(scanAntiSlop(line).map((x: { cls: string }) => x.cls)).toContain('color-function')
    }
  })

  it('reports correct 1-based line numbers and a bounded snippet', () => {
    const content = 'ok\nok\nbackground: linear-gradient(90deg, #000, #fff);'
    const f = scanAntiSlop(content, 'fixture.css')
    expect(f).toHaveLength(1)
    const first = f[0]
    if (!first) throw new Error('expected exactly one finding')
    expect(first.line).toBe(3)
    expect(first.snippet.length).toBeLessThanOrEqual(120)
  })
})

describe('token-lint anti-slop scan: seeded violation per class (the gate)', () => {
  it('catches each of the seven pattern classes', () => {
    const seeds: Record<string, string> = {
      gradient: '.x { background: linear-gradient(90deg, #000, #111); }',
      shadow: '.x { box-shadow: 0 1px 3px rgba(0,0,0,0.45); }',
      filter: '.x { filter: blur(4px); }',
      opacity: '.x { opacity: 0.5; }',
      'color-function': '.x { color: rgba(9, 11, 15, 0.6); }',
      'color-mix': '.x { color: color-mix(in srgb, var(--accent) 50%, transparent); }',
      'z-index': 'const s = { zIndex: 50 }',
    }
    // The class list is exactly these seven — a new or removed class must
    // update this test deliberately, not silently.
    expect(classes().sort()).toEqual(
      ['color-function', 'color-mix', 'filter', 'gradient', 'opacity', 'shadow', 'z-index'].sort()
    )
    for (const cls of classes()) {
      // noUncheckedIndexedAccess: record lookup is string | undefined; the seed
      // table above is exhaustive over the class list (asserted first).
      const seed = seeds[cls]
      if (seed === undefined) throw new Error(`no fixture seeded for class ${cls}`)
      const caught = classesCaught(seed)
      expect(caught, `seeded ${cls} violation was not caught`).toContain(cls)
    }
  })

  it('catches drop-shadow and text-shadow within the shadow class', () => {
    expect(classesCaught('filter: drop-shadow(0 1px 2px black);')).toContain('shadow')
    expect(classesCaught('text-shadow: 0 1px 2px black;')).toContain('shadow')
  })

  it('catches backdrop-filter within the filter class', () => {
    expect(classesCaught('.glass { backdrop-filter: blur(12px); }')).toContain('filter')
  })
})
