// Strict Zod schemas for every provider response. Separate operations, separate
// schemas — no mega-prompt. All objects are strict (extra keys rejected).
//
// These schemas are used to validate untrusted provider output before any state
// is touched.

import { z } from 'zod'
import { patternRequest, patterns, patternElements } from '../../core/section-patterns'
import { elementKinds, layoutSchema } from '../../core/elements'
import { specKeySchema } from '../../core/specs'
import { shortTextValue } from '../../core/values'

export const MAX_QUESTIONS = 6
export const MAX_PAGES = 12
export const MAX_PARAGRAPH = 280

// ── Intake turn output contract (Part 3.4) ──────────────────────────────────

export const slotUpdateSchema = z.object({
  slot: z.string(), // narrowed to slotKeys at application time
  value: z.unknown(), // re-parsed against that slot's SlotDef
  basis: z.enum(['stated', 'inferred']),
  confidence: z.number().min(0).max(1),
  evidence: shortTextValue
}).strict()

export const intakeTurnOutputSchema = z.object({
  updates: z.array(slotUpdateSchema).max(8),
  next: z.discriminatedUnion('kind', [
    z.object({
      kind: z.literal('ask'),
      slots: z.array(z.string()).min(1).max(2),
      question: shortTextValue,
      options: z.array(shortTextValue).max(5).optional(),
      why: shortTextValue
    }).strict(),
    z.object({
      kind: z.literal('confirm'),
      slots: z.array(z.string()).min(1)
    }).strict(),
    z.object({ kind: z.literal('done') }).strict()
  ])
}).strict()

export const followUpQuestionSchema = z.object({
  id: specKeySchema,
  question: shortTextValue,
  options: z.array(shortTextValue).max(8).optional(),
  skippable: z.boolean()
}).strict()

export const followUpQuestionsResponseSchema = z.object({
  questions: z.array(followUpQuestionSchema).min(1).max(MAX_QUESTIONS)
}).strict()

export const pageSuggestionSchema = z.object({
  name: shortTextValue,
  purpose: shortTextValue
}).strict()

export const suggestPagesResponseSchema = z.object({
  pages: z.array(pageSuggestionSchema).min(1).max(MAX_PAGES)
}).strict()

export const specElementSchema = z.object({
  key: specKeySchema,
  kind: z.enum([...elementKinds]),
  purpose: shortTextValue,
  required: z.boolean()
}).strict()

export const specSectionSchema = z.object({
  key: specKeySchema,
  purpose: shortTextValue,
  layout: layoutSchema,
  elements: z.array(specElementSchema).min(1).max(20)
}).strict()

const composite = patternRequest.transform((input, ctx) => {
  const elements = patternElements(input)
  if (!elements) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid section slots' })
    return z.NEVER
  }
  return {
    key: input.key, purpose: input.purpose, layout: input.layout ?? patterns[input.pattern].layout,
    pattern: input.pattern,
    elements: elements.map(({ kind, purpose }, i) => ({
      key: 'slot-' + i, kind, purpose, required: true,
    })),
  }
})

export const pageSpecResponseSchema = z.object({
  name: shortTextValue,
  purpose: shortTextValue,
  sections: z.array(z.union([specSectionSchema, composite])).min(1).max(20)
}).strict()

export type FollowUpQuestion = z.infer<typeof followUpQuestionSchema>
export type PageSuggestion = z.infer<typeof pageSuggestionSchema>
export type GeneratedPageSpec = z.infer<typeof pageSpecResponseSchema>
export type SlotUpdate = z.infer<typeof slotUpdateSchema>
export type IntakeTurnOutput = z.infer<typeof intakeTurnOutputSchema>

/** Parse provider output strictly, rejecting anything that doesn't match. */
export function parseProviderResponse<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, raw: unknown, target: string): T {
  const result = schema.safeParse(raw)
  if (!result.success) {
    const issues = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')
    throw new Error(`Invalid provider response for ${target}: ${issues}`)
  }
  return result.data
}
