import { z } from 'zod'
import type { ElementId } from './ids'
import { colorValue, fontSizeValue, fontWeightValue, radiusValue, shortTextValue, spacingValue } from './values'
import { propsSchemas, type NodeKind } from './elements'
import type { ProjectState } from './state'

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
  text: definition('text', { text: 'text', color: 'color', fontSize: 'fontSize', fontWeight: 'fontWeight', lineHeight: 'lineHeight', align: 'align' }),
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

export function getTargetDef(targetType: string): ComponentDef | undefined {
  const definitions: Partial<Record<string, ComponentDef>> = targetDefs
  return Object.prototype.hasOwnProperty.call(definitions, targetType) ? definitions[targetType] : undefined
}

export function isAllowedProp(targetType: TargetType, property: string): boolean {
  return getTargetDef(targetType)?.props.some(p => p.property === property) ?? false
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
