import { current, type Draft } from 'immer'
import type { z } from 'zod'
import type { copyDesignCommandSchema, registerImageCommandSchema } from './commands'
import { fail } from './apply-helpers'
import { bounds, type ProjectState, type DesignDecision, type DecisionScope } from './state'
import { deepEqual, scopesMatch, resolveElement } from './decisions'
import { decisionIdSchema, elementIdSchema, type ElementId } from './ids'
import { propsSchemas } from './elements'
import { typography, typographyConflicts, type TypographyEdit } from './typography'
import { validateProject } from './validate'

function insert(
  draft: Draft<ProjectState>,
  decision: Pick<DesignDecision, 'property' | 'value' | 'scope' | 'range' | 'intentional'>,
) {
  if (draft.decisions.size >= bounds.maxDecisions)
    fail('BOUNDS_EXCEEDED', 'decisions', 'design', 'Too many rules.')
  const seq = draft.nextDecisionSeq++
  const id = decisionIdSchema.parse('dec-' + seq)
  if (draft.decisions.has(id)) fail('DUPLICATE_ID', 'rule', id, 'Rule ID already exists.')
  draft.decisions.set(id, { ...decision, id, seq, status: 'approved' })
}

export function applySetTypographyIn(draft: Draft<ProjectState>, cmd: TypographyEdit): ElementId[] {
  const state = current(draft)
  const { targetId: id, range, property, value } = cmd
  const node = state.nodes.get(id)
  if (!node || (node.kind !== 'text' && node.kind !== 'heading'))
    fail('TARGET_MISSING', 'text', id, 'Select a text element.')
  if (node.rev !== cmd.targetRev) fail('STALE_BASE', 'text', id, 'Reselect the changed text.')
  if (range && cmd.scope !== 'instance')
    fail('PROPERTY_INVALID', 'scope', id, 'Use instance scope for highlighted words.')
  if (value !== null && !propsSchemas.text.shape[property].safeParse(value).success)
    fail('PROPERTY_INVALID', property, id, 'Unsupported typography value.')
  typography(state, id, range)
  const scope: DecisionScope =
    cmd.scope === 'instance'
      ? { kind: 'instance', elementId: id }
      : cmd.scope === 'page'
        ? { kind: 'page', pageId: node.pageId, targetType: node.kind }
        : { kind: 'global', targetType: node.kind }
  if (!cmd.confirmed && typographyConflicts(state, cmd).length)
    fail(
      'CONFLICT_NEEDS_CONFIRMATION',
      'typography',
      id,
      'Review the inherited typography and selected scope.',
    )
  for (const rule of state.decisions.values()) {
    if (
      rule.status !== 'approved' ||
      property !== rule.property ||
      !scopesMatch(rule.scope, scope) ||
      !!range !== !!rule.range
    )
      continue
    const old = rule.range
    if (range && old && (old.end <= range.start || range.end <= old.start)) continue
    if (deepEqual(rule.value, value) && deepEqual(old, range)) return []
    const currentRule = draft.decisions.get(rule.id)
    if (!currentRule) fail('INVARIANT_VIOLATION', 'rule', rule.id, 'Missing typography rule.')
    currentRule.status = 'superseded'
    if (range && old) {
      const part = { scope, property, value: rule.value, intentional: true }
      if (old.start < range.start) insert(draft, { ...part, range: { start: old.start, end: range.start } })
      if (old.end > range.end) insert(draft, { ...part, range: { start: range.end, end: old.end } })
    }
  }
  if (value !== null) insert(draft, { scope, property, value, range, intentional: true })
  const next = current(draft)
  const affected: ElementId[] = []
  for (const target of next.nodes.values()) {
    if (
      target.kind !== node.kind ||
      (scope.kind === 'page' && target.pageId !== node.pageId) ||
      (scope.kind === 'instance' && target.id !== id)
    )
      continue
    typography(next, target.id)
    affected.push(target.id)
  }
  return affected
}

export function templates(state: ProjectState) {
  return [...state.pages.values()]
    .filter((page) => {
      const spec = state.pageSpecs.get(page.id)
      return (
        page.sectionIds.length &&
        spec?.status === 'approved' &&
        spec.sections.length > 0 &&
        spec.sections.every(
          (s) =>
            s.status === 'approved' &&
            s.elements.every((el) => {
              if (!el.elementId) return !el.required
              const node = state.nodes.get(el.elementId)
              return node?.pageId === page.id && node.kind === el.kind
            }),
        )
      )
    })
    .map(({ id, name }) => ({ id, name, revision: state.rev }))
}

export function applyCopyDesignIn(
  draft: Draft<ProjectState>,
  cmd: z.infer<typeof copyDesignCommandSchema>,
): ElementId[] {
  const state = current(draft)
  const { sourcePageId, sectionId, pageId, name, templatePurpose } = cmd
  const source = state.pages.get(sourcePageId)
  const spec = state.pageSpecs.get(sourcePageId)
  if (!source) fail('TARGET_MISSING', 'source', sourcePageId, 'Source page is missing.')
  if (sectionId) {
    if (
      !source.sectionIds.includes(sectionId) ||
      !state.pages.has(pageId) ||
      name !== undefined ||
      templatePurpose !== undefined
    )
      fail('TARGET_MISSING', 'section', pageId, 'Select a section and an existing destination.')
    const frame = spec?.sections.find((s) => 'sec-' + sourcePageId + '-' + s.key === sectionId)
    if (frame && frame.status !== 'approved')
      fail('BLOCKED', 'approval', sectionId, 'Approve the section first.')
  } else {
    if (state.pages.has(pageId)) fail('DUPLICATE_ID', 'page', pageId, 'Choose a new page ID.')
    if (!name?.trim() || name.length > bounds.maxNameLength || state.pages.size >= bounds.maxPages)
      fail('BOUNDS_EXCEEDED', 'page', pageId, 'Check the page name and page limit.')
    if (templatePurpose && (!templatePurpose.trim() || !templates(state).some((p) => p.id === sourcePageId)))
      fail('BLOCKED', 'template', sourcePageId, 'Select an approved template.')
    draft.pages.set(pageId, { id: pageId, name, sectionIds: [] })
  }
  const map = new Map<ElementId, ElementId>()
  const link = (value: unknown) =>
    propsSchemas.navigation.shape.items.parse(value).map((item) => {
      if (!state.pages.has(item.pageId))
        fail('TARGET_MISSING', 'link', item.pageId, 'Repair the missing link first.')
      return { ...item, pageId: !sectionId && item.pageId === sourcePageId ? pageId : item.pageId }
    })
  const visit = (old: ElementId, parent: ElementId | null, depth: number): ElementId => {
    const n = state.nodes.get(old)
    if (
      !n ||
      n.pageId !== sourcePageId ||
      map.has(old) ||
      depth > bounds.maxDepth ||
      map.size >= bounds.maxNodesPerPage ||
      (parent === null
        ? n.parentId !== null || n.kind !== 'section'
        : !n.parentId || map.get(n.parentId) !== parent)
    )
      fail('INVARIANT_VIOLATION', 'copy', old, 'Repair the source hierarchy.')
    const frame = !sectionId && spec?.sections.find((s) => 'sec-' + sourcePageId + '-' + s.key === old)
    const raw = frame ? 'sec-' + pageId + '-' + frame.key : 'dup-' + cmd.commandId + '-' + map.size
    const parsed = elementIdSchema.safeParse(raw)
    if (!parsed.success || draft.nodes.has(parsed.data))
      fail('DUPLICATE_ID', 'copy', old, 'Choose a shorter, fresh ID.')
    const id = parsed.data
    map.set(old, id)
    const props = structuredClone(n.props)
    if (n.kind === 'navigation') props.items = link(props.items)
    const children = n.childIds.map((child) => visit(child, id, depth + 1))
    draft.nodes.set(id, { ...n, id, pageId, parentId: parent, childIds: children, props, rev: 0 })
    return id
  }
  const destination = draft.pages.get(pageId)
  if (!destination) fail('TARGET_MISSING', 'page', pageId, 'Destination no longer exists.')
  for (const root of sectionId ? [sectionId] : source.sectionIds)
    destination.sectionIds.push(visit(root, null, 1))
  if (!sectionId && spec) {
    const copy = structuredClone(spec)
    copy.name = destination.name
    copy.pageId = pageId
    copy.version = 1
    copy.status = 'draft'
    copy.basedOnIntakeRev = state.intakeRev
    if (templatePurpose) copy.purpose = templatePurpose
    for (const frame of copy.sections) {
      frame.status = 'pending'
      for (const el of frame.elements) {
        if (templatePurpose) delete el.draftCopy
        if (!el.elementId) continue
        const mapped = map.get(el.elementId)
        if (!mapped) fail('TARGET_MISSING', 'trace', el.elementId, 'Blueprint reference is missing.')
        el.elementId = mapped
      }
    }
    draft.pageSpecs.set(pageId, copy)
  }
  for (const rule of state.decisions.values()) {
    if (rule.status !== 'approved' || rule.scope.kind === 'global') continue
    let scope: DecisionScope
    if (rule.scope.kind === 'page') {
      if (sectionId !== undefined || rule.scope.pageId !== sourcePageId) continue
      scope = { ...rule.scope, pageId }
    } else {
      const elementId = map.get(rule.scope.elementId)
      if (!elementId) continue
      scope = { kind: 'instance', elementId }
      if (sectionId && pageId !== sourcePageId && !cmd.confirmed) {
        const resolved = resolveElement(current(draft), elementId)
        if (!resolved.ok)
          fail('INVARIANT_VIOLATION', 'destination', elementId, 'Cannot resolve destination rules.')
        if (
          resolved.result.provenance.has(rule.property) &&
          !deepEqual(resolved.result.props[rule.property], rule.value)
        )
          fail(
            'CONFLICT_NEEDS_CONFIRMATION',
            'destination',
            elementId,
            'Review the copied exception against destination rules.',
          )
      }
    }
    insert(draft, {
      scope,
      property: rule.property,
      value: rule.property === 'items' ? link(rule.value) : structuredClone(rule.value),
      range: rule.range,
      intentional: rule.intentional,
    })
  }
  const next = current(draft)
  if (validateProject(next).length)
    fail('INVARIANT_VIOLATION', 'copy', pageId, 'Copy would break project constraints.')
  for (const id of map.values()) {
    const n = next.nodes.get(id)
    if (!n) fail('INVARIANT_VIOLATION', 'copy', id, 'Copied node is missing.')
    if (n.kind === 'text' || n.kind === 'heading') typography(next, id)
  }
  return [...map.values()]
}

export function applyRegisterImageIn(
  draft: Draft<ProjectState>,
  cmd: z.infer<typeof registerImageCommandSchema>,
): ElementId[] {
  const { assetId: id, digest, width, height, alt } = cmd
  if (cmd.projectId !== draft.projectId) fail('TARGET_MISSING', 'project', id, 'Wrong project.')
  if (draft.assets.has(id)) fail('DUPLICATE_ID', 'image', id, 'Image already exists.')
  if (width * height > 16000000 || draft.assets.size >= 256)
    fail('BOUNDS_EXCEEDED', 'image', id, 'Reduce image dimensions or count.')
  draft.assets.set(id, { id, digest, width, height, alt, kind: 'image' })
  return []
}
