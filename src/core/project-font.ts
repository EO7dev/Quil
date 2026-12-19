import type { FactId } from './ids'
import type { ProjectState } from './state'

// Project-wide typography is an explicit brand answer. Only a manual edit
// can set it. Neither intake suggestions nor component variants choose fonts.
export const fontFact = 'brand-typeface' as FactId
const standard = [400, 500, 600, 700, 800]
export const catalogue = [
  { name: 'Inter', package: 'inter', weights: standard },
  { name: 'Archivo', package: 'archivo', weights: standard },
  { name: 'Bricolage Grotesque', package: 'bricolage-grotesque', weights: standard },
  { name: 'IBM Plex Mono', package: 'ibm-plex-mono', weights: [400, 500, 600, 700] },
  { name: 'Martian Mono', package: 'martian-mono', weights: standard },
  { name: 'Space Mono', package: 'space-mono', weights: [400, 700] },
]

export function projectFont(state: ProjectState) {
  const fact = state.facts.get(fontFact)
  if (fact?.basis !== 'stated' || fact.turnId !== null || fact.evidence !== 'user') return
  return catalogue.find(font => font.name === fact.answer)
}
