// Module E (Phase 6): Targeted generation — "valid by design" component
// definitions.
//
// The AI does not render components. It outputs a component instance that
// conforms to a strict ComponentDef schema. Quil validates that the candidate
// conforms to its definition (allowlisted props, value constraints, hard
// constraints like contrast). The user/rendering layer takes the validated
// candidate and renders it.
//
// Pure — no React, DOM, network, or AI-provider imports. Runs in Node tests.

import { z } from 'zod'
import { candidateIdSchema, elementIdSchema, type ElementId } from './ids'
import {
  colorValue,
  fontSizeValue,
  fontWeightValue,
  radiusValue,
  shortTextValue,
  spacingValue
} from './values'
import { propsSchemas, type NodeKind } from './elements'
import type { PageSpec } from './specs'
import type { ProjectState } from './state'
import { resolveElement } from './decisions'
import { renderBrief } from './intake-schema'

// culori is a pure color library (no React/DOM/network/AI), safe for core/.
import { wcagContrast as contrast } from 'culori'

export function contrastRatioCore(foreground: string, background: string): number {
  try {
    const c = contrast(foreground, background)
    return typeof c === 'number' ? c : 1
  } catch {
    return 1
  }
}

export function contrastPassesCore(foreground: string, background: string, level: 'AA' | 'AAA' = 'AA'): boolean {
  const ratio = contrastRatioCore(foreground, background)
  return ratio >= (level === 'AAA' ? 7 : 4.5)
}

// ── Component definition schema ─────────────────────────────────────────────
//
// A ComponentDef is the "shape" that makes a component valid by design.
// Every candidate must conform to exactly one definition.

export interface ComponentPropDef {
  property: string
  required: boolean
  type: keyof typeof PROPERTY_VALIDATORS
  min?: number
  max?: number
}

export interface ComponentDef {
  id: string                 // e.g. 'hero', 'button', 'card'
  kind: NodeKind             // underlying element kind
  props: ComponentPropDef[]  // which props can be set + which are required
  constraints: ComponentConstraint[]  // hard constraints evaluated in code
}

export interface ComponentConstraint {
  name: string
  check: 'contrast:text-background' | 'finite-number' | 'positive-number'
  // which two props are involved (for contrast)
  foregroundProp?: string
  backgroundProp?: string
  // which prop (for finite/positive)
  prop?: string
}

function definition(kind: NodeKind, fields: Record<string, ComponentPropDef['type']>): ComponentDef {
  return { id: kind, kind, constraints: [],
    props: Object.entries(fields).map(([property, type]) => ({ property, type, required: false })) }
}

export function generationTarget(state: ProjectState, id: ElementId): string | null {
  const node = state.nodes.get(id)
  if (!node) return null
  if (node.kind !== 'section') return node.kind
  const frame = state.pageSpecs.get(node.pageId)?.sections.find(s => 'sec-' + node.pageId + '-' + s.key === id)
  return frame?.role === 'hero' ? 'hero' : 'section'
}

export const targetDefs: Record<string, ComponentDef> = {
  heading: definition('heading', { text: 'text', level: 'level', color: 'color', fontSize: 'fontSize', fontWeight: 'fontWeight', align: 'align' }),
  text: definition('text', { text: 'text', color: 'color', fontSize: 'fontSize', lineHeight: 'lineHeight', align: 'align' }),
  image: definition('image', { alt: 'text', width: 'dimension', height: 'dimension', fit: 'fit' }),
  card: definition('card', { borderWidth: 'borderWidth', borderColor: 'color', bgColor: 'color', radius: 'radius', padding: 'spacing', gap: 'spacing', shadow: 'shadow' }),
  navigation: definition('navigation', { bgColor: 'color', items: 'items' }),
  form: definition('form', { bgColor: 'color', submitLabel: 'text', fields: 'fields' }),
  section: definition('section', { borderWidth: 'borderWidth', borderColor: 'color', bgColor: 'color', layout: 'layout', gap: 'spacing', padding: 'spacing' }),
  hero: {
    id: 'hero',
    kind: 'section',
    props: [
      { property: 'borderWidth', required: false, type: 'borderWidth', min: 0, max: 32 },
      { property: 'borderColor', required: false, type: 'color' },
      { property: 'bgColor', required: true, type: 'color' },
      { property: 'layout', required: false, type: 'layout' },
      { property: 'gap', required: false, type: 'spacing' },
      { property: 'padding', required: false, type: 'spacing' }
    ],
    constraints: [
      {
        name: 'contrast:text-background',
        check: 'contrast:text-background',
        foregroundProp: 'textColor',
        backgroundProp: 'bgColor'
      }
    ]
  },
  button: {
    id: 'button',
    kind: 'button',
    props: [
      { property: 'borderWidth', required: false, type: 'borderWidth', min: 0, max: 32 },
      { property: 'borderColor', required: false, type: 'color' },
      { property: 'bgColor', required: true, type: 'color' },
      { property: 'label', required: false, type: 'text' },
      { property: 'textColor', required: true, type: 'color' },
      { property: 'radius', required: false, type: 'radius', min: 0, max: 256 },
      { property: 'fontWeight', required: false, type: 'fontWeight' }
    ],
    constraints: [
      {
        name: 'contrast:text-background',
        check: 'contrast:text-background',
        foregroundProp: 'textColor',
        backgroundProp: 'bgColor'
      },
      {
        name: 'radius:finite',
        check: 'finite-number',
        prop: 'radius'
      },
      {
        name: 'fontWeight:finite',
        check: 'finite-number',
        prop: 'fontWeight'
      }
    ]
  }
} as const

export type TargetType = keyof typeof targetDefs

export function getTargetDef(targetType: TargetType): ComponentDef {
  const def = targetDefs[targetType]
  if (!def || !Object.prototype.hasOwnProperty.call(targetDefs, targetType)) {
    throw new Error(`Unknown target type '${targetType}'`)
  }
  return def
}

export function isAllowedProp(targetType: TargetType, property: string): boolean {
  return getTargetDef(targetType).props.some((p) => p.property === property)
}

// ── Per-property value validators ───────────────────────────────────────────

const PROPERTY_VALIDATORS = {
  borderWidth: propsSchemas.section.shape.borderWidth.unwrap(),
  level: propsSchemas.heading.shape.level,
  align: propsSchemas.heading.shape.align.unwrap(),
  fit: propsSchemas.image.shape.fit,
  dimension: propsSchemas.image.shape.width.unwrap(),
  lineHeight: propsSchemas.text.shape.lineHeight.unwrap(),
  layout: propsSchemas.section.shape.layout.unwrap(),
  shadow: propsSchemas.card.shape.shadow.unwrap(),
  fields: propsSchemas.form.shape.fields,
  items: propsSchemas.navigation.shape.items,
  color: colorValue,
  fontSize: fontSizeValue,
  fontWeight: fontWeightValue,
  radius: radiusValue,
  spacing: spacingValue,
  text: shortTextValue,
  number: z.number().finite()
} as const

export function validatePropertyValue(propertyType: string, value: unknown): { ok: true; data: unknown } | { ok: false; message: string } {
  const schema = Object.prototype.hasOwnProperty.call(PROPERTY_VALIDATORS, propertyType)
    ? PROPERTY_VALIDATORS[propertyType as keyof typeof PROPERTY_VALIDATORS] : undefined
  if (!schema) {
    return { ok: false, message: `No validator for property type '${propertyType}'` }
  }
  const result = schema.safeParse(value)
  if (!result.success) {
    return { ok: false, message: result.error.issues[0]?.message ?? `Invalid value` }
  }
  return { ok: true, data: result.data }
}

// ── Candidate schema ────────────────────────────────────────────────────────
//
// A candidate is a component instance that must conform to a ComponentDef.
// The AI outputs this; Quil validates it; the user renders it.

export const candidateSchema = z.object({
  candidateId: candidateIdSchema,
  componentDefId: z.string(),
  targetId: elementIdSchema,
  props: z.record(z.unknown()),
  explanation: shortTextValue.optional()
})

export type Candidate = z.infer<typeof candidateSchema>

// ── Generation context ──────────────────────────────────────────────────────

export interface NeighborElement {
  id: string
  kind: string
  props: Record<string, unknown>
}

export interface GenerationContext {
  brief: string
  pageSpec: PageSpec | null
  target: {
    id: string
    kind: string
    props: Record<string, unknown>
    pageId: string
  }
  neighbors: NeighborElement[]
  applicableDecisions: Array<{ id: string; property: string; value: unknown; scope: unknown }>
  targetRev: number
  decisionRegistryVersion: number
}

export function buildGenerationContext(
  state: ProjectState,
  targetId: string,
  _targetType: TargetType
): { ok: true; context: GenerationContext } | { ok: false; error: { code: string; message: string } } {
  const element = state.nodes.get(targetId as never)
  if (!element) {
    return { ok: false, error: { code: 'TARGET_MISSING', message: `Target element ${targetId} not found` } }
  }

  const page = state.pages.get(element.pageId)
  const siblings = page ? page.sectionIds.flatMap((sid) => {
    const section = state.nodes.get(sid as never)
    if (!section || section.kind !== 'section') return []
    return section.childIds.filter((cid) => cid !== targetId).map((cid) => {
      const child = state.nodes.get(cid as never)
      return child ? { id: cid, kind: child.kind, props: child.props } : null
    }).filter(Boolean) as NeighborElement[]
  }) : []

  const resolved = resolveElement(state, targetId as never)
  const applicable = resolved.ok ? resolved.result.provenance : new Map<string, string>()

  const applicableDecisionsList = Array.from(applicable.entries()).map(([property, decId]) => {
    const dec = state.decisions.get(decId as never)
    return dec ? { id: decId, property, value: dec.value, scope: dec.scope } : { id: decId, property, value: undefined, scope: undefined }
  })

  const pageSpec = state.pageSpecs.get(element.pageId as never) ?? null

  const context: GenerationContext = {
    brief: state.brief,
    pageSpec,
    target: {
      id: element.id,
      kind: element.kind,
      props: { ...(resolved.ok ? resolved.result.props : element.props) },
      pageId: element.pageId
    },
    neighbors: siblings,
    applicableDecisions: applicableDecisionsList,
    targetRev: element.rev,
    decisionRegistryVersion: state.rev
  }

  return { ok: true, context }
}

// ── Variant context (Part 5.2) ─────────────────────────────────────────────
//
// A richer, deterministic context built purely from state. Every field is
// derived from the document, never from the UI. Used by the variant generator
// so proposals reflect the page choices and purpose the user confirmed.

export interface VariantProject {
  brief: string // renderBrief(state): the single source of truth for the project
}

export interface VariantPage {  name: string
  purpose: string
  position: number // 1-based index among the site's pages
  otherPages: Array<{ name: string; purpose: string }>
}

export interface VariantSection {
  key: string
  purpose: string
  position: number // 1-based index on the page
  elements: Array<{ id: string; kind: string; purpose: string }>
}

export interface VariantTarget {
  id: string
  kind: string
  componentDefId: string | null // null when no definition matches this element
  purpose: string
  required: boolean
  props: Record<string, unknown>
}

export interface VariantHouseRule {
  id: string
  property: string
  value: unknown
  scope: unknown
}

export interface VariantHistoryEntry {
  componentDefId: string
  props: Record<string, unknown>
}

export interface VariantRevisions {
  targetRev: number
  decisionVersion: number // monotonic state.rev
  specVersion: number
}

export interface VariantContext {
  allowedProperties?: string[]
  navigationPages?: Array<{ pageId: string; name: string }>
  project: VariantProject
  page: VariantPage
  section: VariantSection
  target: VariantTarget
  houseRules: VariantHouseRule[]
  palette: string[] // distinct colours resolved on the page, max 8
  history: VariantHistoryEntry[] // rejected candidates for this target, max 5
  revisions: VariantRevisions
}

export function buildVariantContext(
  state: ProjectState,
  targetId: string,
  targetType: TargetType,
  history: VariantHistoryEntry[] = []
): { ok: true; context: VariantContext } | { ok: false; error: { code: string; message: string } } {
  const element = state.nodes.get(targetId as never)
  if (!element) {
    return { ok: false, error: { code: 'TARGET_MISSING', message: `Target element ${targetId} not found` } }
  }

  const page = state.pages.get(element.pageId)
  if (!page) {
    return { ok: false, error: { code: 'TARGET_MISSING', message: `Target page ${element.pageId} not found` } }
  }

  // Project block: renderBrief is the single source of truth for how Quil
  // describes the project to the model.
  const pageOrder = [...state.pages.values()]
  const pageIndex = pageOrder.findIndex((p) => p.id === element.pageId)
  const position = pageIndex >= 0 ? pageIndex + 1 : 1
  const otherPages = pageOrder
    .filter((p) => p.id !== element.pageId)
    .slice(0, 12)
    .map((p) => ({ name: p.name, purpose: state.pageSpecs.get(p.id)?.purpose ?? '' }))

  const pageSpec = state.pageSpecs.get(element.pageId as never)
  const pagePurpose = pageSpec?.purpose ?? ''

  // Section block: the spec section that contains this target, if any.
  let sectionKey = ''
  let sectionPurpose = ''
  let sectionPosition = 0
  let sectionElements: Array<{ id: string; kind: string; purpose: string }> = []
  let targetRequired = false
  let targetPurpose = ''
  if (pageSpec) {
    let secIndex = 0
    for (const section of pageSpec.sections) {
      secIndex++
      // A section TARGET is the section node itself (sec-<pageId>-<key>); an
      // element target is one of the section's spec elements. Without the
      // first match, sections could never generate alternatives (defect:
      // state — owning layer fixed here, 2026-12-06 Phase 12).
      const sectionElementId = `sec-${pageSpec.pageId}-${section.key}`
      const el =
        sectionElementId === targetId
          ? { elementId: targetId, kind: 'section', purpose: section.purpose, required: true } as never
          : section.elements.find((e) => e.elementId === targetId)
      if (el) {
        sectionKey = section.key
        sectionPurpose = section.purpose
        sectionPosition = secIndex
        targetRequired = el.required
        targetPurpose = el.purpose
        sectionElements = section.elements.map((e) => ({
          id: e.elementId ?? '',
          kind: e.kind,
          purpose: e.purpose
        }))
        break
      }
    }
  }

  const actual = generationTarget(state, element.id)
  const componentDefId = actual === targetType ? actual : null

  const resolved = resolveElement(state, targetId as never)
  const applicable = resolved.ok ? resolved.result.provenance : new Map<string, string>()
  const houseRules: VariantHouseRule[] = Array.from(applicable.entries()).map(([property, decId]) => {
    const dec = state.decisions.get(decId as never)
    return { id: decId, property, value: dec ? dec.value : undefined, scope: dec ? dec.scope : undefined }
  })

  // Palette: distinct colours resolved on this page (using resolved/approved
  // decisions), max 8. Resolving per element ensures approved decisions are
  // reflected, not just base props.
  const paletteSet = new Set<string>()
  const collectColors = (props: Record<string, unknown>) => {
    for (const v of Object.values(props)) {
      if (typeof v === 'string' && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v)) {
        paletteSet.add(v)
      }
    }
  }
  if (pageSpec) {
    for (const section of pageSpec.sections) {
      // Collect from the section node itself
      const sectionElementId = `sec-${pageSpec.pageId}-${section.key}` as ElementId
      const sectionNode = state.nodes.get(sectionElementId)
      if (sectionNode) {
        const resolved = resolveElement(state, sectionElementId)
        if (resolved.ok) {
          collectColors(resolved.result.props)
        } else {
          collectColors(sectionNode.props)
        }
      }
      // Collect from section elements
      for (const el of section.elements) {
        if (el.elementId) {
          const node = state.nodes.get(el.elementId as never)
          if (node) {
            const resolved = resolveElement(state, el.elementId as never)
            if (resolved.ok) {
              collectColors(resolved.result.props)
            } else {
              collectColors(node.props)
            }
          }
        }
      }
    }
  }
  // Also resolve the target element itself.
  const targetResolved = resolveElement(state, targetId as never)
  if (targetResolved.ok) {
    collectColors(targetResolved.result.props)
  } else {
    collectColors(element.props)
  }
  const palette = [...paletteSet].slice(0, 8)

  const specVersion = pageSpec?.version ?? 0

  const context: VariantContext = {
    project: { brief: renderBrief({ slots: state.intake, pages: [] }) },
    page: { name: page.name, purpose: pagePurpose, position, otherPages },
    section: { key: sectionKey, purpose: sectionPurpose, position: sectionPosition, elements: sectionElements },
    target: {
      id: element.id,
      kind: element.kind,
      componentDefId,
      purpose: targetPurpose,
      required: targetRequired,
      props: { ...(resolved.ok ? resolved.result.props : element.props) }
    },
    ...(element.kind === 'navigation' ? { navigationPages: pageOrder.map(p => ({ pageId: p.id, name: p.name })) } : {}),
    houseRules,
    palette,
    history: history.slice(0, 5),
    revisions: {
      targetRev: element.rev,
      decisionVersion: state.rev,
      specVersion
    }
  }

  return { ok: true, context }
}

// ── Candidate validation ────────────────────────────────────────────────────
//
// Validates that a candidate conforms to its ComponentDef definition.
// All checks are automated in code — nothing is trusted from the model.

export interface ValidationConstraint {
  name: string
  automated: true
  pass: boolean
  message?: string
}

export type CandidateValidationResult =
  | { ok: true; candidate: Candidate; constraints: ValidationConstraint[] }
  | { ok: false; candidate: Candidate; constraints: ValidationConstraint[]; errors: string[] }

function patchesAreNearIdentical(a: Array<{ property: string; value: unknown }>, b: Array<{ property: string; value: unknown }>): boolean {
  if (a.length !== b.length) return false
  const aSorted = [...a].sort((x, y) => x.property.localeCompare(y.property))
  const bSorted = [...b].sort((x, y) => x.property.localeCompare(y.property))
  return aSorted.every((p, i) => p.property === bSorted[i]!.property && JSON.stringify(p.value) === JSON.stringify(bSorted[i]!.value))
}

export function validateCandidate(
  context: GenerationContext,
  candidate: Candidate,
  existingCandidates: Candidate[] = []
): CandidateValidationResult {
  const errors: string[] = []
  const constraints: ValidationConstraint[] = []

  const def = targetDefs[candidate.componentDefId as TargetType]
  if (!def || !Object.prototype.hasOwnProperty.call(targetDefs, candidate.componentDefId)) {
    errors.push(`Unknown component definition '${candidate.componentDefId}'`)
    return { ok: false, candidate, constraints, errors }
  }

  if (candidate.targetId !== context.target.id || def.kind !== context.target.kind || !Object.keys(candidate.props).length) {
    errors.push('Expected a nonempty patch for the selected target')
  }
  const effective = { ...context.target.props, ...candidate.props }
  // 1. Each patch property must be in the allowlist for this definition
  const definedProps = new Set(def.props.map((p) => p.property))
  for (const [property] of Object.entries(candidate.props)) {
    if (!definedProps.has(property)) {
      errors.push(`Property '${property}' is not allowed for '${def.id}' definition. Allowed: ${[...definedProps].join(', ')}`)
      constraints.push({
        name: `allowlist:${property}`,
        automated: true,
        pass: false,
        message: `Property '${property}' not allowed for '${def.id}'`
      })
    } else {
      constraints.push({
        name: `allowlist:${property}`,
        automated: true,
        pass: true
      })
    }
  }

  // 2. Required props must be present
  for (const p of def.props) {
    // A required value can be provided by a locked rule. A hero layout
    // change also inherits its existing background without approving it again.
    if (p.required && !(p.property in candidate.props) &&
        !context.applicableDecisions.some(d => d.property === p.property) &&
        !(def.id === 'hero' && candidate.props.layout !== undefined && effective.bgColor !== undefined)) {
      errors.push(`Required property '${p.property}' is missing for '${def.id}'`)
      constraints.push({
        name: `required:${p.property}`,
        automated: true,
        pass: false,
        message: `Required property '${p.property}' is missing`
      })
    } else if (p.required && p.property in candidate.props) {
      constraints.push({
        name: `required:${p.property}`,
        automated: true,
        pass: true
      })
    }
  }

  // 3. Per-property value validation
  for (const [property, value] of Object.entries(candidate.props)) {
    const propDef = def.props.find((p) => p.property === property)
    if (!propDef) continue
    const valueResult = validatePropertyValue(propDef.type, value)
    if (!valueResult.ok) {
      errors.push(`Invalid value for '${property}': ${valueResult.message}`)
      constraints.push({
        name: `value:${property}`,
        automated: true,
        pass: false,
        message: valueResult.message
      })
    } else {
      constraints.push({
        name: `value:${property}`,
        automated: true,
        pass: true
      })
    }
  }

  // 4. Hard constraints
  for (const constraint of def.constraints) {
    let passes = true
    let message = ''

    if (constraint.check === 'contrast:text-background') {
      const fgProp = constraint.foregroundProp!
      const bgProp = constraint.backgroundProp!
      const fg = effective[fgProp] as string | undefined
      const bg = effective[bgProp] as string | undefined
      if (fg && bg) {
        const ratio = contrastRatioCore(fg, bg)
        passes = ratio >= 4.5
        message = passes
          ? `Contrast ${ratio.toFixed(2)}:1 passes WCAG AA`
          : `Contrast ${ratio.toFixed(2)}:1 fails WCAG AA (need 4.5:1)`
        if (!passes) {
          errors.push(`Contrast ratio ${ratio.toFixed(2)}:1 between ${fgProp} (${fg}) and ${bgProp} (${bg}) is below WCAG AA (4.5:1)`)
        }
      }
    } else if (constraint.check === 'finite-number') {
      const prop = constraint.prop!
      const v = candidate.props[prop]
      // Optional props are only constrained when present.
      if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v))) {
        passes = false
        message = `Must be a finite number`
        errors.push(`Property '${prop}' must be a finite number, got ${typeof v}`)
      }
    } else if (constraint.check === 'positive-number') {
      const prop = constraint.prop!
      const v = candidate.props[prop]
      if (v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v <= 0)) {
        passes = false
        message = `Must be a positive finite number`
        errors.push(`Property '${prop}' must be a positive finite number, got ${typeof v} ${String(v)}`)
      }
    }

    constraints.push({
      name: constraint.name,
      automated: true,
      pass: passes,
      message
    })
  }

  // 4d. Dedupe near-identical candidates
  const isDuplicate = existingCandidates.some((c) =>
    c.componentDefId === candidate.componentDefId &&
    c.targetId === candidate.targetId &&
    patchesAreNearIdentical(
      Object.entries(c.props).map(([k, v]) => ({ property: k, value: v })),
      Object.entries(candidate.props).map(([k, v]) => ({ property: k, value: v }))
    )
  )
  constraints.push({
    name: 'dedupe:near-identical',
    automated: true,
    pass: !isDuplicate,
    message: isDuplicate ? 'Candidate is near-identical to an existing candidate' : 'Candidate is distinct'
  })
  if (isDuplicate) {
    errors.push('Candidate is near-identical to an existing candidate')
  }

  if (errors.length > 0) {
    return { ok: false, candidate, constraints, errors }
  }
  return { ok: true, candidate, constraints }
}

// ── Dedupe helper ─────────────────────────────────────────────────────────

export function dedupeCandidates(candidates: Candidate[]): Candidate[] {
  const seen = new Set<string>()
  const result: Candidate[] = []
  for (const c of candidates) {
    const key = `${c.componentDefId}:${c.targetId}:${JSON.stringify([...Object.entries(c.props)].sort(([a], [b]) => a.localeCompare(b)))}`
    if (!seen.has(key)) {
      seen.add(key)
      result.push(c)
    }
  }
  return result
}
