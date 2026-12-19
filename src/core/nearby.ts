import { resolveElement } from './decisions'
import type { ElementId } from './ids'
import type { ProjectState, DesignElement } from './state'
import { projectFont } from './project-font'

const visible = new Set([
  'fontFamily',
  'layout',
  'padding',
  'gap',
  'align',
  'color',
  'textColor',
  'bgColor',
  'fontSize',
  'fontWeight',
  'lineHeight',
  'radius',
  'borderColor',
  'borderWidth',
])

// Immutable Immer nodes survive unrelated edits. Weak keys keep deleted
// documents collectible and rule/fact identity prevents cross-revision hits.
const styles = new WeakMap<
  DesignElement,
  {
    project: ProjectState['projectId']
    decisions: ProjectState['decisions']
    facts: ProjectState['facts']
    value: Record<string, unknown>
  }
>()

function visualStyle(state: ProjectState, sibling: DesignElement) {
  const prior = styles.get(sibling)
  if (
    prior &&
    prior.project === state.projectId &&
    prior.decisions === state.decisions &&
    prior.facts === state.facts
  )
    return prior.value
  const resolved = resolveElement(state, sibling.id)
  if (!resolved.ok) return
  const value = Object.fromEntries(Object.entries(resolved.result.props).filter(([key]) => visible.has(key)))
  const font = projectFont(state)
  if (font && !value.fontFamily && ['heading', 'text', 'button'].includes(sibling.kind))
    value.fontFamily = font.name
  if (Object.isFrozen(sibling) && Object.isFrozen(state.decisions) && Object.isFrozen(state.facts))
    styles.set(sibling, { project: state.projectId, decisions: state.decisions, facts: state.facts, value })
  return value
}

export function nearby(state: ProjectState, id: ElementId) {
  const node = state.nodes.get(id)
  if (!node) return []
  const page = state.pages.get(node.pageId)
  const output: { relation: string; kind: string; style: Record<string, unknown> }[] = []
  const add = (other: ElementId | undefined, relation: string) => {
    if (!other || other === id) return
    const sibling = state.nodes.get(other)
    if (sibling?.pageId !== node.pageId) return
    const style = visualStyle(state, sibling)
    if (!style) return
    output.push({ relation, kind: sibling.kind, style })
  }
  let root = node
  if (node.parentId) {
    const parent = state.nodes.get(node.parentId)
    if (!parent || parent.pageId !== node.pageId) return []
    const index = parent.childIds.indexOf(id)
    if (index < 0) return []
    const result = resolveElement(state, parent.id)
    const layout = result.ok ? result.result.props.layout : undefined
    const columns =
      layout === 'grid-3' ? 3 : layout === 'grid-2' ? 2 : layout === 'split' ? parent.childIds.length : 0
    if (columns) {
      if (index % columns) add(parent.childIds[index - 1], 'left')
      if (index % columns < columns - 1) add(parent.childIds[index + 1], 'right')
      add(parent.childIds[index - columns], 'above')
      add(parent.childIds[index + columns], 'below')
    } else {
      const stacked = ['stack', 'list', 'centered'].includes(String(layout))
      add(parent.childIds[index - 1], stacked ? 'above' : 'previous')
      add(parent.childIds[index + 1], stacked ? 'below' : 'next')
    }
    root = parent
    for (let depth = 0; root.parentId && depth < 32; depth++) {
      const next = state.nodes.get(root.parentId)
      if (!next || next.pageId !== node.pageId) return []
      root = next
    }
  }
  const position = page?.sectionIds.indexOf(root.id) ?? -1
  if (page && position >= 0) {
    add(page.sectionIds[position - 1], 'section-above')
    add(page.sectionIds[position + 1], 'section-below')
  }
  return structuredClone(output)
}
