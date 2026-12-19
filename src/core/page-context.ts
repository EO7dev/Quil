import { fontFact, projectFont } from './project-font'
import type { PageId } from './ids'
import type { ProjectState } from './state'
import type { SlotValue } from './intake-schema'

// Match the original approved sitemap by its creation ID, never by current
// array position. Deleting or renaming another page must not move its brief.
export function plannedId(name: string, index: number) {
  return 'page-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 22) + '-' + (index + 1)
}

// Variants describe the current page, including an explicitly blank draft.
// Discovery and blueprint requests may only reuse confirmed answers.
export function pagePurpose(state: ProjectState, id: PageId): string {
  const slot = state.pageIntake.get(id)?.slots.get('purpose')
  const spec = state.pageSpecs.get(id)
  if (spec && (slot?.basis !== 'stated' || slot.stale === true || typeof slot.value !== 'string')) return spec.purpose
  return confirmedPurpose(state, id)
}

export function confirmedPurpose(state: ProjectState, id: PageId): string {
  const answer = state.pageIntake.get(id)?.slots.get('purpose')
  if (!answer?.stale && answer?.basis === 'stated' && typeof answer.value === 'string') return answer.value
  const spec = state.pageSpecs.get(id)
  if (spec?.status === 'approved') return spec.purpose
  const sitemap = state.intake.get('pages')
  if (!sitemap || sitemap.stale === true || sitemap.basis !== 'stated') return ''
  const planned = sitemap.value
  const row = Array.isArray(planned) && planned.find((p, i) => typeof p?.name === 'string' && plannedId(p.name, i) === id)
  return typeof row?.purpose === 'string' && row.purpose !== row.name ? row.purpose : ''
}

export function pageContext(state: ProjectState, id: PageId) {
  const answers: Record<string, string> = Object.create(null)
  function add(slots: Map<string, SlotValue>, prefix: string) {
    for (const [key, slot] of slots) {
      if (slot.stale === true || slot.value === undefined || key === 'pages') continue
      const value = typeof slot.value === 'string' ? slot.value : JSON.stringify(slot.value)
      answers[prefix + key] = slot.basis === 'stated' ? value : 'Unconfirmed suggestion: ' + value
    }
  }
  add(state.intake, '')
  add(state.pageIntake.get(id)?.slots ?? new Map(), 'page.')
  const family = projectFont(state)
  if (family) {
    answers.projectTypeface = family.name
    answers.availableWeights = family.weights.join(', ')
  }
  for (const fact of [...state.facts.values(), ...state.pageIntake.get(id)?.facts.values() ?? []]) {
    if (fact.id !== fontFact && fact.basis === 'stated') answers['fact.' + fact.id] = fact.question + ' ' + fact.answer
  }
  const purpose = confirmedPurpose(state, id)
  if (purpose) answers['page.purpose'] = purpose
  answers.pages = JSON.stringify([...state.pages.values()].map(p => ({ name: p.name, purpose: confirmedPurpose(state, p.id) })))
  const styleKeys = new Set(['fontFamily','align','layout','color','bgColor','textColor','radius','fontSize','fontWeight','lineHeight','gap','padding'])
  const approved = [...state.decisions.values()].filter(d => !d.range && d.status === 'approved' && styleKeys.has(d.property))
  answers.references = JSON.stringify([...state.pageSpecs.values()].filter(s => s.pageId !== id && s.status === 'approved')
    .slice(-4).map(s => ({ name: state.pages.get(s.pageId)?.name, sections: s.sections.map(f => f.roleLabel ?? f.role),
      // Examples provide visual context without making local decisions global.
      localExamples: approved.flatMap(({scope,property,value}) => {
        if (scope.kind === 'global') return []
        const node = scope.kind === 'instance' ? state.nodes.get(scope.elementId) : undefined
        if ((scope.kind === 'page' ? scope.pageId : node?.pageId) !== s.pageId) return []
        return [{kind: scope.kind === 'page' ? scope.targetType : node?.kind, property, value}]
      }).slice(-12) })))
  answers.approvedStyles = JSON.stringify(approved.filter(d =>
    d.scope.kind === 'global' || (d.scope.kind === 'page' && d.scope.pageId === id))
    .map(({ id, scope, property, value }) => ({ id, scope, property, value })))
  const brief = state.brief.length > 0 ? state.brief : state.turnRecords[0]?.userText ?? ''
  return { pageName: state.pages.get(id)?.name ?? '', brief, answers }
}
