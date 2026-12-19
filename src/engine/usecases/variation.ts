import { getTargetDef } from '../../core'
import type { VariantProvider } from '../../modules/variants/provider'

const groups = [
  { label: 'Words', keys: ['text', 'label', 'alt', 'submitLabel'] },
  { label: 'Colour', keys: ['color', 'textColor', 'bgColor', 'borderColor'] },
  { label: 'Typography', keys: ['fontSize', 'fontWeight', 'lineHeight', 'align'] },
  { label: 'Spacing', keys: ['padding', 'gap'] },
  { label: 'Shape', keys: ['radius', 'borderWidth', 'shadow'] },
  { label: 'Image fit', keys: ['fit', 'width', 'height'] },
]

export function variationChoices(definition: string, locked: Set<string>) {
  const available = getTargetDef(definition)?.props.map(p => p.property) ?? []
  return groups.filter(group => group.keys.some(key => available.includes(key) && !locked.has(key)))
}

export class VariationError extends Error {}

// Restrict the request and check the response before any proposal is recorded.
// Reject a mixed batch so an explanation never describes a silently stripped edit.
export function restrictVariation(provider: VariantProvider, keys: string[]): VariantProvider {
  return {
    async proposeVariants(input) {
      const allowedProperties = input.context.allowedProperties?.filter(key => keys.includes(key)) ?? []
      if (!allowedProperties.length) throw new VariationError('These choices are locked. Choose a different detail.')
      const result = await provider.proposeVariants({ ...input, context: { ...input.context, allowedProperties } })
      if (result.candidates.some(c => Object.keys(c.props).some(key => !allowedProperties.includes(key)))) {
        throw new VariationError('The suggestions changed more than you asked for. Nothing was applied. Try again.')
      }
      return result
    },
  }
}
