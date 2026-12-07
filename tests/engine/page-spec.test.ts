// ENG-EXTRACT-001 Phase 4c — tests for buildPageSpecFromSuggestion.
import { describe, expect, it } from 'vitest'
import { buildPageSpecFromSuggestion } from '../../src/engine/usecases/page-spec'
import { sectionRoles } from '../../src/core/specs'
import type { GeneratedPageSpec } from '../../src/modules/intake/provider'

function suggestion(overrides: Partial<GeneratedPageSpec> = {}): GeneratedPageSpec {
  return {
    name: 'Landing',
    purpose: 'Convert visitors',
    sections: [
      {
        key: 'hero',
        purpose: 'Above the fold',
        elements: [{ key: 'ignored-by-mapping', kind: 'heading', purpose: 'Big title', required: true }],
      },
    ],
    ...overrides,
  }
}

const BASE = { pageId: 'page-home-1' as never, pageName: 'Home', intakeRev: 4 }

describe('buildPageSpecFromSuggestion — role canonicalization', () => {
  it('maps a canonical section key to its role and clears roleLabel', () => {
    const canonical = sectionRoles[0]!
    const r = buildPageSpecFromSuggestion({ ...BASE, suggested: suggestion({ sections: suggestion().sections.map((s) => ({ ...s, key: canonical })) }) })
    if (!r.ok) throw new Error(r.errors.join('; '))
    expect(r.spec.sections[0]!.role).toBe(canonical)
    expect(r.spec.sections[0]!.roleLabel).toBeUndefined()
  })

  it('maps an unknown section key to the custom role and keeps the provider key as roleLabel', () => {
    const r = buildPageSpecFromSuggestion({ ...BASE, suggested: suggestion({ sections: suggestion().sections.map((s) => ({ ...s, key: 'definitely-not-a-role' })) }) })
    if (!r.ok) throw new Error(r.errors.join('; '))
    expect(r.spec.sections[0]!.role).toBe('custom')
    expect(r.spec.sections[0]!.roleLabel).toBe('definitely-not-a-role')
  })

  it('keys elements as `${sectionKey}-el-${index}` dropping provider element keys', () => {
    const r = buildPageSpecFromSuggestion(BASE_ARGS())
    if (!r.ok) throw new Error(r.errors.join('; '))
    expect(r.spec.sections[0]!.elements.map((e) => e.key)).toEqual(['hero-el-0'])
  })

  function BASE_ARGS() {
    return { ...BASE, suggested: suggestion() }
  }
})

describe('buildPageSpecFromSuggestion — fallbacks', () => {
  it('falls back to the page name and empty purpose when the provider sends empty fields', () => {
    const r = buildPageSpecFromSuggestion({
      ...BASE,
      suggested: suggestion({ name: '', purpose: '' }),
    })
    if (!r.ok) throw new Error(r.errors.join('; '))
    expect(r.spec.name).toBe('Home')
    expect(r.spec.purpose).toBe('')
    expect(r.spec.basedOnIntakeRev).toBe(4)
    expect(r.spec.version).toBe(1)
    expect(r.spec.status).toBe('draft')
  })
})

describe('buildPageSpecFromSuggestion — validation failures (negative first)', () => {
  it('returns the validation errors as data when the provider sends duplicate section keys', () => {
    const dup = suggestion().sections[0]!
    const r = buildPageSpecFromSuggestion({
      ...BASE,
      suggested: suggestion({ sections: [dup, { ...dup }] }),
    })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.code).toBe('SPEC_INVALID')
    expect(r.errors).toEqual([`duplicate section key 'hero'`, `at most one 'hero' section allowed, found 2`])
  })

  it('enforces header-first through the canonical role mapping', () => {
    const sections = [
      suggestion().sections[0]!,
      { key: 'header', purpose: 'nav', elements: [{ key: 'x', kind: 'navigation' as const, purpose: 'nav', required: true }] },
    ]
    const r = buildPageSpecFromSuggestion({ ...BASE, suggested: suggestion({ sections }) })
    expect(r.ok).toBe(false)
    if (r.ok) return
    expect(r.errors.some((e) => e.includes("role 'header' but is not the first section"))).toBe(true)
  })

  it('reports empty sections/elements as valid (they are allowed by the schema)', () => {
    const r = buildPageSpecFromSuggestion({
      ...BASE,
      suggested: suggestion({ sections: [{ key: 'hero', purpose: 'p', elements: [] }] }),
    })
    expect(r.ok).toBe(true)
  })
})
