import { z } from 'zod'
import { layoutArchetypes, type ElementKind, type LayoutArchetype } from './elements'
import { specKeySchema } from './specs'
import { shortTextValue } from './values'

// Compact alternative to an explicit element list. Only Quil assigns IDs.
export const patternNames = ['hero', 'features', 'pricing', 'testimonials', 'faq',
  'contact', 'cta', 'footer', 'product-showcase', 'logo-cloud'] as const
export const patternRequest = z.object({
  key: specKeySchema,
  pattern: z.enum(patternNames),
  purpose: shortTextValue,
  layout: z.enum(layoutArchetypes).optional(),
  copy: z.array(shortTextValue).length(3),
  details: z.array(shortTextValue).length(3).optional(),
  actions: z.array(shortTextValue).length(3).optional(),
}).strict().refine(s => (!s.details || ['pricing', 'features', 'testimonials', 'faq'].includes(s.pattern)) &&
  (!s.actions || (s.pattern === 'pricing' && s.details !== undefined)))
export type PatternRequest = z.infer<typeof patternRequest>

// One copy string per child, in reading order. No arbitrary HTML or asset paths.
export const patterns: Record<PatternRequest['pattern'], {
  layout: LayoutArchetype
  children: [ElementKind, ElementKind, ElementKind]
}> = {
  hero: { layout: 'centered', children: ['heading', 'text', 'button'] },
  features: { layout: 'grid-3', children: ['text', 'text', 'text'] },
  pricing: { layout: 'grid-3', children: ['text', 'text', 'text'] },
  testimonials: { layout: 'list', children: ['text', 'text', 'text'] },
  faq: { layout: 'stack', children: ['heading', 'text', 'text'] },
  contact: { layout: 'stack', children: ['heading', 'text', 'form'] },
  cta: { layout: 'centered', children: ['heading', 'text', 'button'] },
  footer: { layout: 'split', children: ['text', 'navigation', 'text'] },
  'product-showcase': { layout: 'split', children: ['image', 'heading', 'text'] },
  'logo-cloud': { layout: 'grid-3', children: ['image', 'image', 'image'] },
}

export function patternElements(input: PatternRequest) {
  const children = patterns[input.pattern].children
  const slots = input.copy.map((purpose, i) => ({
    kind: input.details ? 'heading' as const : children[i]!, purpose,
  }))
  if (input.details) {
    const descriptions = input.details.map(purpose => ({ kind: 'text' as const, purpose }))
    if ((input.layout ?? patterns[input.pattern].layout) === 'grid-3') {
      slots.push(...descriptions)
      for (const purpose of input.actions ?? []) slots.push({ kind: 'button', purpose })
    } else {
      return slots.flatMap((title, i) => [
        title, descriptions[i]!, ...(input.actions ? [{ kind: 'button' as const, purpose: input.actions[i]! }] : []),
      ])
    }
  }
  return slots
}

export const patternGuide = Object.entries(patterns).map(([name, def]) =>
  name + ' (' + def.children.join(', ') + ')').join(', ')
