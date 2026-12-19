import type { Draft } from 'immer'
import type { ZodType } from 'zod'
import type {
  AddElementCommand,
  AddPageCommand,
  AddSectionCommand,
  MoveElementCommand,
  RemoveElementCommand,
  RemovePageCommand,
  RenamePageCommand,
  SetPropertyCommand,
  SetStartingPageCommand
} from './commands'
import { propsSchemas, type NodeKind } from './elements'
import type { ElementId } from './ids'
import { bounds, type DesignElement, type Page, type ProjectState } from './state'
import { upsertDecision } from './decisions'
import { fail } from './apply-helpers'

function schemaFor(kind: NodeKind) {
  return Object.prototype.hasOwnProperty.call(propsSchemas, kind) ? propsSchemas[kind] : undefined
}

export function applySetPropertyIn(draft: Draft<ProjectState>, cmd: SetPropertyCommand): ElementId[] {
  const node = draft.nodes.get(cmd.targetId)
  if (!node) {
    fail('TARGET_MISSING', 'element-exists', cmd.targetId, `Target element ${cmd.targetId} not found`)
  }

  const scope=cmd.scope
  if ((scope?.kind==='instance' && scope.elementId!==node.id) ||
      (scope?.kind==='page' && !draft.pages.has(scope.pageId))) {
    fail('PROPERTY_INVALID','scope',cmd.targetId,'Scope does not match the selected element.')
  }
  if(cmd.property==='fontFamily')fail('PROPERTY_INVALID','font',node.id,'Use the typography command to choose fonts.')
  if(cmd.property==='text'){
    for(const decision of draft.decisions.values()){
      if(!decision.range || decision.status!=='approved' || decision.scope.kind!=='instance')continue
      const other=draft.nodes.get(decision.scope.elementId)
      if(other && (other.id===node.id || (scope && scope.kind!=='instance' && other.kind===scope.targetType &&
         (scope.kind==='global'||scope.pageId===other.pageId))))
        fail('CONFLICT_NEEDS_CONFIRMATION','selection',node.id,'Clear highlighted overrides before replacing text.')
    }
  }
  // A rule may deliberately precede its first matching node.
  const kind=node.kind
  const schema = schemaFor(kind)
  if (!schema || !('shape' in schema)) {
    fail('PROPERTY_UNKNOWN', 'property-allowlist', `${cmd.targetId}.${cmd.property}`, `Kind ${node.kind} has no schema`)
  }

  const shape: Partial<Record<string, ZodType<unknown>>> = schema.shape
  const fieldSchema = Object.prototype.hasOwnProperty.call(shape, cmd.property) ? shape[cmd.property] : undefined
  if (!fieldSchema) {
    fail('PROPERTY_UNKNOWN', 'property-allowlist', `${cmd.targetId}.${cmd.property}`, `Property ${cmd.property} is not allowed for ${node.kind}`)
  }

  const parsed = fieldSchema.safeParse(cmd.value)
  if (!parsed.success) {
    fail(
      'PROPERTY_INVALID',
      'property-value',
      `${cmd.targetId}.${cmd.property}`,
      parsed.error.issues[0]?.message ?? `Invalid value for ${cmd.property}`
    )
  }

  // Scoped edit: create/update a decision instead of patching base props directly.
  if (cmd.scope) {
    upsertDecision(draft, cmd.scope, cmd.property, parsed.data, node.kind)
    return [cmd.targetId]
  }

  node.props[cmd.property] = parsed.data
  return [cmd.targetId]
}

export function applyAddElementIn(draft: Draft<ProjectState>, cmd: AddElementCommand): ElementId[] {
  if (draft.nodes.has(cmd.elementId)) {
    fail('DUPLICATE_ID', 'unique-id', cmd.elementId, `Element id ${cmd.elementId} already exists`)
  }

  const parent = draft.nodes.get(cmd.parentId)
  if (!parent) {
    fail('PARENT_MISSING', 'parent-exists', cmd.parentId, `Parent element ${cmd.parentId} does not exist`)
  }

  const leafKinds: NodeKind[] = ['heading', 'text', 'image', 'button', 'navigation', 'form']
  if (leafKinds.includes(parent.kind)) {
    fail('PARENT_LEAF', 'container-kind', cmd.parentId, `Parent ${cmd.parentId} of kind ${parent.kind} cannot have children`)
  }

  const schema = schemaFor(cmd.kind)
  if (!schema) {
    fail('PROPERTY_INVALID', 'kind-valid', cmd.elementId, `Unknown element kind ${cmd.kind}`)
  }

  const parsedProps = schema.safeParse(cmd.props)
  if (!parsedProps.success) {
    fail(
      'PROPERTY_INVALID',
      'props-schema',
      cmd.elementId,
      parsedProps.error.issues[0]?.message ?? 'Invalid element props'
    )
  }

  const newElement: DesignElement = {
    id: cmd.elementId,
    kind: cmd.kind,
    pageId: parent.pageId,
    parentId: cmd.parentId,
    childIds: [],
    rev: 0,
    props: parsedProps.data
  }

  draft.nodes.set(cmd.elementId, newElement)
  parent.childIds.push(cmd.elementId)

  return [cmd.elementId, cmd.parentId]
}

export function applyAddSectionIn(draft: Draft<ProjectState>, cmd: AddSectionCommand): ElementId[] {
  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }
  if (draft.nodes.has(cmd.sectionId)) {
    fail('DUPLICATE_ID', 'unique-id', cmd.sectionId, `Element id ${cmd.sectionId} already exists`)
  }

  const parsedProps = propsSchemas.section.safeParse(cmd.props)
  if (!parsedProps.success) {
    fail(
      'PROPERTY_INVALID',
      'props-schema',
      cmd.sectionId,
      parsedProps.error.issues[0]?.message ?? 'Invalid section props'
    )
  }

  const section: DesignElement = {
    id: cmd.sectionId,
    kind: 'section',
    pageId: cmd.pageId,
    parentId: null,
    childIds: [],
    rev: 0,
    props: parsedProps.data
  }

  draft.nodes.set(cmd.sectionId, section)
  page.sectionIds.push(cmd.sectionId)

  return [cmd.sectionId]
}

function collectDescendants(nodes: Map<ElementId, DesignElement> | Draft<Map<ElementId, DesignElement>>, rootId: ElementId): ElementId[] {
  const result: ElementId[] = []
  const stack = [rootId]
  while (stack.length > 0) {
    const curId = stack.pop()
    if (curId === undefined) break
    result.push(curId)
    const node = nodes.get(curId)
    if (node) {
      for (const c of node.childIds) stack.push(c)
    }
  }
  return result
}

export function applyRemoveElementIn(draft: Draft<ProjectState>, cmd: RemoveElementCommand): ElementId[] {
  const node = draft.nodes.get(cmd.elementId)
  if (!node) {
    fail('TARGET_MISSING', 'element-exists', cmd.elementId, `Element ${cmd.elementId} not found`)
  }

  const toRemove = collectDescendants(draft.nodes, cmd.elementId)
  const removedSet = new Set(toRemove)

  if (node.parentId !== null) {
    const parent = draft.nodes.get(node.parentId)
    if (parent) {
      parent.childIds = parent.childIds.filter((cid) => cid !== cmd.elementId)
    }
  } else {
    const page = draft.pages.get(node.pageId)
    if (page) {
      page.sectionIds = page.sectionIds.filter((sid) => sid !== cmd.elementId)
    }
  }

  for (const id of toRemove) {
    draft.nodes.delete(id)
  }

  // Orphan policy: mark instance decisions targeting deleted elements as orphaned
  for (const dec of draft.decisions.values()) {
    if (dec.scope.kind === 'instance' && removedSet.has(dec.scope.elementId)) {
      dec.status = 'orphaned'
    }
  }

  return node.parentId ? [...toRemove, node.parentId] : toRemove
}

export function applyMoveElementIn(draft: Draft<ProjectState>, cmd: MoveElementCommand): ElementId[] {
  const node = draft.nodes.get(cmd.elementId)
  if (!node) {
    fail('TARGET_MISSING', 'element-exists', cmd.elementId, `Element ${cmd.elementId} not found`)
  }

  if (cmd.newParentId === null) {
    if (node.kind !== 'section') {
      fail('CYCLE', 'section-root', cmd.elementId, 'Only sections can be top-level')
    }
    const page = draft.pages.get(node.pageId)
    if (!page) {
      fail('TARGET_MISSING', 'page-exists', node.pageId, 'Page not found')
    }
    if (node.parentId !== null) {
      const oldParent = draft.nodes.get(node.parentId)
      if (oldParent) oldParent.childIds = oldParent.childIds.filter((cid) => cid !== cmd.elementId)
      node.parentId = null
    }
    const idx = cmd.index ?? page.sectionIds.length
    const boundedIdx = Math.max(0, Math.min(idx, page.sectionIds.length))
    page.sectionIds = page.sectionIds.filter((sid) => sid !== cmd.elementId)
    page.sectionIds.splice(boundedIdx, 0, cmd.elementId)
    return [cmd.elementId]
  }

  const newParent = draft.nodes.get(cmd.newParentId)
  if (!newParent) {
    fail('PARENT_MISSING', 'parent-exists', cmd.newParentId, `New parent ${cmd.newParentId} not found`)
  }

  if (newParent.pageId !== node.pageId) {
    fail('CROSS_PAGE_MOVE', 'same-page', cmd.elementId, 'Cannot move elements across pages in Phase 1')
  }

  const leafKinds: NodeKind[] = ['heading', 'text', 'image', 'button', 'navigation', 'form']
  if (leafKinds.includes(newParent.kind)) {
    fail('PARENT_LEAF', 'container-kind', cmd.newParentId, `New parent ${cmd.newParentId} cannot have children`)
  }

  // Cycle check: newParent cannot be in subtree of elementId
  const descendants = new Set(collectDescendants(draft.nodes, cmd.elementId))
  if (descendants.has(cmd.newParentId)) {
    fail('CYCLE', 'acyclic-tree', cmd.elementId, `Cannot move ${cmd.elementId} into its own descendant ${cmd.newParentId}`)
  }

  // Detach from old parent
  const oldParentId = node.parentId
  if (oldParentId !== null) {
    const oldParent = draft.nodes.get(oldParentId)
    if (oldParent) {
      oldParent.childIds = oldParent.childIds.filter((cid) => cid !== cmd.elementId)
    }
  } else {
    const page = draft.pages.get(node.pageId)
    if (page) {
      page.sectionIds = page.sectionIds.filter((sid) => sid !== cmd.elementId)
    }
  }

  node.parentId = cmd.newParentId
  const idx = cmd.index ?? newParent.childIds.length
  const boundedIdx = Math.max(0, Math.min(idx, newParent.childIds.length))
  newParent.childIds.splice(boundedIdx, 0, cmd.elementId)

  return oldParentId ? [cmd.elementId, oldParentId, cmd.newParentId] : [cmd.elementId, cmd.newParentId]
}

export function applyAddPageIn(draft: Draft<ProjectState>, cmd: AddPageCommand): ElementId[] {
  if (draft.pages.size >= bounds.maxPages) {
    fail('BOUNDS_EXCEEDED', 'page-count', 'pages', `Too many pages (max ${bounds.maxPages})`)
  }
  if (draft.pages.has(cmd.pageId)) {
    fail('DUPLICATE_ID', 'page-id', cmd.pageId, `Page id ${cmd.pageId} already exists`)
  }
  const page: Page = { id: cmd.pageId, name: cmd.name, sectionIds: [] }
  draft.pages.set(cmd.pageId, page)
  return [cmd.pageId as unknown as ElementId]
}

export function applyRemovePageIn(draft: Draft<ProjectState>, cmd: RemovePageCommand): ElementId[] {
  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }

  // Remove all elements in sections of this page
  const removed: ElementId[] = []
  for (const sectionId of page.sectionIds) {
    const toRemove = collectDescendants(draft.nodes, sectionId)
    for (const id of toRemove) {
      draft.nodes.delete(id)
      removed.push(id)
    }
  }
  removed.push(...page.sectionIds)

  draft.pages.delete(cmd.pageId)

  // Remove page spec if any
  draft.pageSpecs.delete(cmd.pageId)
  draft.pageIntake.delete(cmd.pageId)
  draft.intakeStatus.pages.delete(cmd.pageId)

  // Mark instance decisions targeting deleted elements as orphaned
  const removedSet = new Set(removed)
  for (const dec of draft.decisions.values()) {
    if (dec.scope.kind === 'instance' && removedSet.has(dec.scope.elementId)) {
      dec.status = 'orphaned'
    }
  }

  // Clear starting page if it was removed
  if (draft.startingPageId === cmd.pageId) {
    draft.startingPageId = null
  }

  return removed
}

export function applyRenamePageIn(draft: Draft<ProjectState>, cmd: RenamePageCommand): ElementId[] {
  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }
  page.name = cmd.name
  return [cmd.pageId as unknown as ElementId]
}

export function applySetStartingPageIn(draft: Draft<ProjectState>, cmd: SetStartingPageCommand): ElementId[] {
  if (!draft.pages.has(cmd.pageId)) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }
  draft.startingPageId = cmd.pageId
  return []
}
