import { z } from 'zod'
import { layoutArchetypes } from './elements'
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
  copy: z.array(shortTextValue).min(1).max(12),
}).strict()
export type PatternRequest = z.infer<typeof patternRequest>
