/// <reference lib="es2022.intl" />
import type { z } from 'zod'
import { rangeSchema, type setTypographyCommandSchema } from './commands'
import { resolveElement, deepEqual } from './decisions'
import { catalogue, projectFont, fontFact } from './project-font'
import type { ElementId } from './ids'
import type { ProjectState, DesignDecision } from './state'
import { fail } from './apply-helpers'
import { propsSchemas } from './elements'

type Range = z.infer<typeof rangeSchema>
export type TypographyEdit = z.infer<typeof setTypographyCommandSchema>
const properties = ['fontFamily', 'fontWeight', 'fontSize', 'lineHeight', 'align'] as const
type Origin = { scope: string; ruleId?: string }

function boundaries(text: string) {
  // Never fall back to splitting surrogate pairs or combining characters.
  const Segmenter: typeof Intl.Segmenter | undefined = Reflect.get(Intl, 'Segmenter')
  if (typeof Segmenter !== 'function')
    fail('BLOCKED', 'unicode', 'selection', 'This browser cannot safely select text ranges.')
  return new Set([text.length, ...Array.from(new Segmenter().segment(text), (s) => s.index)])
}

export function typography(state: ProjectState, id: ElementId, selection?: Range) {
  const node = state.nodes.get(id)
  const result = resolveElement(state, id)
  if (!node || !result.ok || (node.kind !== 'heading' && node.kind !== 'text'))
    fail('TARGET_MISSING', 'text', id, 'Select an existing text element.')
  const { props, provenance } = result.result
  const text = props.text
  if (typeof text !== 'string' || text.length > 10000) fail('PROPERTY_INVALID', 'text', id, 'Invalid text.')
  const font = projectFont(state)
  if (!font && state.facts.has(fontFact))
    fail('PROPERTY_INVALID', 'font', id, 'Choose a supported project font.')
  const spans = rangesFor(state, id)
  if (spans.length > 256) fail('BOUNDS_EXCEEDED', 'ranges', id, 'Simplify text overrides.')
  const edges = selection !== undefined || spans.length > 0 ? boundaries(text) : null
  function check(range: Range) {
    if (!rangeSchema.safeParse(range).success || !edges?.has(range.start) || !edges.has(range.end))
      fail('PROPERTY_INVALID', 'selection', id, 'Select complete characters within the current text.')
  }
  if (selection) check(selection)
  const start = selection?.start ?? 0,
    end = selection?.end ?? text.length
  const cuts = new Set([start, end])
  for (const span of spans) {
    const r = span.range
    check(r)
    if (!properties.some((key) => key === span.property))
      fail('PROPERTY_INVALID', 'typography', id, 'Invalid range property.')
    if (r.start > start && r.start < end) cuts.add(r.start)
    if (r.end > start && r.end < end) cuts.add(r.end)
  }
  const points = [...cuts].sort((a, b) => a - b)
  if (!text.length) points.push(0)
  const runs = points.slice(1).map((end, i) => {
    const start = points.at(i)
    if (start === undefined || start > end)
      fail('INVARIANT_VIOLATION', 'range', id, 'Invalid text boundaries.')
    const values: Record<string, unknown> = {}
    const origins: Record<string, Origin> = {}
    for (const key of properties) {
      const matches = spans.filter((d) => d.property === key && d.range.start <= start && d.range.end >= end)
      if (matches.length > 1)
        fail('INVARIANT_VIOLATION', 'overlap', id, 'Overlapping rules must be repaired.')
      const ruleId = provenance.get(key)
      const decision = matches.at(0) ?? (ruleId ? state.decisions.get(ruleId) : undefined)
      if (ruleId && !decision) fail('INVARIANT_VIOLATION', 'rule', id, 'Missing text rule.')
      const inherited = key === 'fontFamily' && !decision && !props[key] && font
      const value = decision?.value ?? props[key] ?? (inherited ? inherited.name : undefined)
      if (value !== undefined && !propsSchemas.text.shape[key].safeParse(value).success)
        fail('PROPERTY_INVALID', key, id, 'Unsupported typography value.')
      values[key] = value
      origins[key] = decision
        ? { scope: decision.range ? 'range' : decision.scope.kind, ruleId: decision.id }
        : inherited
          ? { scope: 'global', ruleId: fontFact }
          : { scope: 'element' }
    }
    const family = catalogue.find((f) => f.name === values.fontFamily)
    if (family && typeof values.fontWeight === 'number' && !family.weights.includes(values.fontWeight))
      fail('PROPERTY_INVALID', 'font-weight', id, 'Choose a weight supported by the selected family.')
    return { start, end, values, origins }
  })
  const mixed = properties.filter((key) => runs.some((r) => !deepEqual(r.values[key], runs[0]?.values[key])))
  return structuredClone({
    catalogue,
    projectDefault: font,
    rev: state.rev,
    targetRev: node.rev,
    runs,
    mixed,
  })
}

export function typographyConflicts(state: ProjectState, cmd: TypographyEdit) {
  const { targetId, property, value, scope, range } = cmd
  if (value === null) return []
  const { runs } = typography(state, targetId, range)
  return runs.flatMap((run) => {
    const origin: Origin | undefined = Object.prototype.hasOwnProperty.call(run.origins, property)
      ? run.origins[property]
      : undefined
    if (!origin) fail('PROPERTY_INVALID', 'typography', targetId, 'Unsupported text property.')
    if (!origin.ruleId || deepEqual(value, run.values[property])) return []
    return [
      {
        code: 'shadowed-rule' as const,
        elementId: targetId,
        property,
        scope,
        selection: { start: run.start, end: run.end },
        inherited: run.values[property],
        decisionId: origin.ruleId,
        proposed: value,
        remedies: ['adopt-rule', 'make-exception', 'review'],
      },
    ]
  })
}

type RangedDecision = DesignDecision & { range: Range }
export function rangesFor(state: ProjectState, id: ElementId): RangedDecision[] {
  const spans: RangedDecision[] = []
  for (const d of state.decisions.values()) {
    if (
      d.status !== 'approved' ||
      d.scope.kind !== 'instance' ||
      d.scope.elementId !== id ||
      d.range === undefined
    )
      continue
    const parsed = rangeSchema.safeParse(d.range)
    if (!parsed.success) fail('PROPERTY_INVALID', 'selection', id, 'Invalid stored text range.')
    spans.push({ ...d, range: parsed.data })
  }
  return spans
}
