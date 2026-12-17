import type { VariantProvider } from '../../src/modules/variants/provider'

export const sectionVariants = {
  async proposeVariants() {
    return { candidates: ['split', 'grid-3', 'stack'].map(layout => ({
      componentDefId: 'section', props: { layout, bgColor: '#ff0000' },
      explanation: 'Compare plans with ' + layout, uses: [], deviatesFrom: [],
    })) }
  },
} satisfies VariantProvider
