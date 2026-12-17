import { z } from 'zod'
import { layoutArchetypes, type ElementKind, type LayoutArchetype } from './elements'
import { specKeySchema } from './specs'
import { shortTextValue } from './values'

// Compact alternative to an explicit element list. Only Quil assigns IDs.
export const patternNames = ['hero', 'features', 'pricing', 'testimonials', 'faq',
  'contact', 'cta', 'footer', 'product-showcase', 'logo-cloud'] as const
const slotsSchema = z.tuple([shortTextValue, shortTextValue, shortTextValue])
export const patternRequest = z.object({
  key: specKeySchema,
  pattern: z.enum(patternNames),
  purpose: shortTextValue,
  layout: z.enum(layoutArchetypes).optional(),
  copy: slotsSchema,
  details: slotsSchema.optional(),
  actions: slotsSchema.optional(),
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

export function patternElements(request: PatternRequest) {
  const parsed = patternRequest.safeParse(request)
  if (!parsed.success) return null
  const input = parsed.data
  const pattern = patterns[input.pattern]
  const grid = (input.layout ?? pattern.layout) === 'grid-3'
  const titles: Array<{ kind: ElementKind; purpose: string }> = []
  const details: typeof titles = []
  const actions: typeof titles = []
  for (const i of [0, 1, 2] as const) {
    titles.push({ kind: input.details ? 'heading' : pattern.children[i], purpose: input.copy[i] })
    if (input.details) {
      const row = grid ? details : titles
      row.push({ kind: 'text', purpose: input.details[i] })
      if (input.actions) {
        const buttons = grid ? actions : titles
        buttons.push({ kind: 'button', purpose: input.actions[i] })
      }
    }
  }
  return [...titles, ...details, ...actions]
}

export const patternGuide = Object.entries(patterns).map(([name, def]) =>
  name + ' (' + def.children.join(', ') + ')').join(', ')
