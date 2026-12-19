import type { Draft } from 'immer'
import type {
  ApprovePageSpecCommand,
  EditPageSpecCommand,
  InstantiateSpecSkeletonCommand,
  SetPageSpecCommand
} from './commands'
import { applySpecOps } from './spec-ops'
import { validatePageSpec, type PageSpec, type SpecElement, type SpecSection } from './specs'
import type { NodeKind } from './elements'
import type { AssetId, DecisionId, ElementId } from './ids'
import { bounds, type ProjectState } from './state'
import { fail } from './apply-helpers'

export function applyEditPageSpecIn(draft: Draft<ProjectState>, cmd: EditPageSpecCommand): ElementId[] {
  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }

  const existingSpec = draft.pageSpecs.get(cmd.pageId)
  if (!existingSpec) {
    fail('TARGET_MISSING', 'spec-missing', cmd.pageId, `No page spec for ${cmd.pageId}`)
  }

  // STALE_SPEC: baseSpecVersion must match current spec version.
  if (existingSpec.version !== cmd.baseSpecVersion) {
    fail(
      'STALE_SPEC',
      'spec-version',
      cmd.pageId,
      `Spec baseSpecVersion ${cmd.baseSpecVersion} does not match current version ${existingSpec.version}`
    )
  }

  // BOUNDS_EXCEEDED: the 20-section bound is enforced on the growth path too
  // (set_page_spec enforces it via the schema; edit_page_spec must not
  // circumvent it with add_section ops).
  const addedSections = cmd.ops.filter((op) => op.op === 'add_section').length
  if (existingSpec.sections.length + addedSections > bounds.maxSpecSections) {
    fail(
      'BOUNDS_EXCEEDED',
      'spec-sections',
      cmd.pageId,
      `A page spec holds at most ${bounds.maxSpecSections} sections (this edit would reach ${existingSpec.sections.length + addedSections})`
    )
  }

  // Apply ops atomically.
  const result = applySpecOps(existingSpec, cmd.ops)
  if (!result.ok) {
    fail(
      'SPEC_OP_FAILED',
      'spec-op',
      `opIndex:${result.error.opIndex}`,
      result.error.message
    )
  }

  // If the page has a skeleton, check whether removing sections/elements
  // would orphan approved instance decisions. If so and confirmOrphans is
  // not true, fail with CONFLICT_NEEDS_CONFIRMATION listing the decision ids.
  const removedElementIds: ElementId[] = []
  for (const op of cmd.ops) {
    if (op.op === 'remove_section') {
      const section = existingSpec.sections.find((s) => s.key === op.key)
      if (section) {
        for (const el of section.elements) {
          if (el.elementId) removedElementIds.push(el.elementId)
        }
      }
    } else if (op.op === 'remove_element') {
      const section = existingSpec.sections.find((s) => s.key === op.sectionKey)
      const el = section?.elements.find((e) => e.key === op.key)
      if (el?.elementId) removedElementIds.push(el.elementId)
    }
  }

  if (removedElementIds.length > 0) {
    const orphanedDecisionIds: DecisionId[] = []
    for (const [id, dec] of draft.decisions) {
      if (
        dec.scope.kind === 'instance' &&
        removedElementIds.includes(dec.scope.elementId) &&
        dec.status === 'approved'
      ) {
        orphanedDecisionIds.push(id)
      }
    }
    if (orphanedDecisionIds.length > 0 && !cmd.confirmOrphans) {
      fail(
        'CONFLICT_NEEDS_CONFIRMATION',
        'spec-conflict',
        cmd.pageId,
        `Edit would orphan approved decisions: ${orphanedDecisionIds.join(', ')}`
      )
    }
  }

  const nextSpec: PageSpec = {
    ...(result.spec as PageSpec),
    pageId: cmd.pageId,
    version: existingSpec.version + 1,
    status: existingSpec.status,
    basedOnIntakeRev: existingSpec.basedOnIntakeRev
  }

  // Frame status: editing the content of an approved frame flags it
  // 'spec-changed' — the old frame stays on the canvas until a replacement is
  // approved. An explicit status patch (the generation flow setting
  // 'generating' / 'needs-approval') is honoured as-is.
  const touched = new Set<string>()
  const explicitlySet = new Set<string>()
  for (const op of cmd.ops) {
    if (op.op === 'update_section') {
      touched.add(op.key)
      if (op.patch.status !== undefined) explicitlySet.add(op.key)
    } else if (op.op === 'add_element' || op.op === 'remove_element' || op.op === 'update_element') {
      touched.add(op.sectionKey)
    } else if (op.op === 'move_element') {
      touched.add(op.fromSectionKey)
      touched.add(op.toSectionKey)
    }
  }
  for (const key of touched) {
    if (explicitlySet.has(key)) continue
    const section = nextSpec.sections.find((s) => s.key === key)
    if (section && section.status === 'approved') section.status = 'spec-changed'
  }

  draft.pageSpecs.set(cmd.pageId, nextSpec)
  draft.intakeRev = draft.intakeRev + 1
  return [cmd.pageId as unknown as ElementId]
}

export function applyApprovePageSpecIn(draft: Draft<ProjectState>, cmd: ApprovePageSpecCommand): ElementId[] {
  const existingSpec = draft.pageSpecs.get(cmd.pageId)

  // Idempotent: already approved at this version.
  if (existingSpec?.status === 'approved' && existingSpec.version === cmd.baseSpecVersion) {
    return []
  }

  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }

  if (!existingSpec) {
    fail('TARGET_MISSING', 'spec-missing', cmd.pageId, `No page spec for ${cmd.pageId}`)
  }

  // STALE_SPEC: baseSpecVersion must match current spec version.
  if (existingSpec.version !== cmd.baseSpecVersion) {
    fail(
      'STALE_SPEC',
      'spec-version',
      cmd.pageId,
      `Spec baseSpecVersion ${cmd.baseSpecVersion} does not match current version ${existingSpec.version}`
    )
  }

  // Structural validation (hard errors).
  const errors = validatePageSpec(existingSpec)
  if (errors.length > 0) {
    fail('PROPERTY_INVALID', 'spec-validation', cmd.pageId, errors.join('; '))
  }

  const nextSpec: PageSpec = {
    ...existingSpec,
    status: 'approved',
    version: existingSpec.version + 1
  }
  draft.pageSpecs.set(cmd.pageId, nextSpec)
  draft.intakeRev = draft.intakeRev + 1

  // Reconcile skeleton: instantiate only missing nodes, never reset existing.
  applyInstantiateSpecSkeletonIn(draft, {
    type: 'instantiate_spec_skeleton',
    commandId: cmd.commandId,
    baseRev: draft.rev,
    pageId: cmd.pageId
  })

  return [cmd.pageId as unknown as ElementId]
}

export function applyInstantiateSpecSkeletonIn(draft: Draft<ProjectState>, cmd: InstantiateSpecSkeletonCommand): ElementId[] {
  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }

  const spec = draft.pageSpecs.get(cmd.pageId)
  if (!spec) {
    fail('TARGET_MISSING', 'spec-missing', cmd.pageId, `No page spec for ${cmd.pageId}`)
  }

  const created: ElementId[] = []

  for (const section of spec.sections) {
    // Assign deterministic section id.
    const sectionElementId = `sec-${spec.pageId}-${section.key}` as ElementId

    // Layout is blueprint-owned. Instance decisions still override this base
    // value through the resolver. Leave every other existing property intact.
    let sectionNode = draft.nodes.get(sectionElementId)
    if (!sectionNode) {
      sectionNode = {
        id: sectionElementId,
        kind: 'section',
        pageId: cmd.pageId,
        parentId: null,
        childIds: [],
        rev: 0,
        props: { bgColor: '#ECECE8', padding: { value: 24 }, layout: section.layout ?? 'stack' }
      }
      draft.nodes.set(sectionElementId, sectionNode)
      if (!page.sectionIds.includes(sectionElementId)) {
        page.sectionIds.push(sectionElementId)
      }
      created.push(sectionElementId)
    } else if (sectionNode.kind !== 'section' || sectionNode.pageId !== page.id) {
      fail('CANDIDATE_INVALID', 'section-identity', sectionElementId, 'Blueprint frame conflicts with an existing node.')
    } else if (section.layout !== undefined && sectionNode.props.layout !== section.layout) {
      sectionNode.props.layout = section.layout
    }

    for (const element of section.elements) {
      // Reuse existing elementId from spec trace if present and node exists,
      // otherwise assign a deterministic id.
      let elementId: ElementId
      if (element.elementId && draft.nodes.has(element.elementId)) {
        elementId = element.elementId
      } else {
        elementId = `el-${spec.pageId}-${section.key}-${element.key}` as ElementId
        let suffix = 2
        while (draft.nodes.has(elementId)) {
          elementId = `el-${spec.pageId}-${section.key}-${element.key}-${suffix}` as ElementId
          suffix += 1
        }
      }

      let elementNode = draft.nodes.get(elementId)
      if (!elementNode) {
        const props = defaultSkeletonProps(element.kind, element.purpose)

        // For images, create a placeholder asset.
        if (element.kind === 'image') {
          const assetId = `asset-${spec.pageId}-${element.key}` as AssetId
          draft.assets.set(assetId, {
            id: assetId,
            kind: 'image',
            width: 800,
            height: 600,
            alt: element.purpose
          })
          props.assetId = assetId
        }

        elementNode = {
          id: elementId,
          kind: element.kind,
          pageId: cmd.pageId,
          parentId: sectionElementId,
          childIds: [],
          rev: 0,
          props
        }
        draft.nodes.set(elementId, elementNode)
        created.push(elementId)
      }

      // Ensure the element is a child of its section (idempotent).
      if (!sectionNode.childIds.includes(elementId)) {
        sectionNode.childIds.push(elementId)
      }

      // Record elementId into the spec trace.
      const specEl = spec.sections.find((s) => s.key === section.key)?.elements.find((e) => e.key === element.key)
      if (specEl && specEl.elementId !== elementId) {
        specEl.elementId = elementId
      }
    }
  }

  return created
}

export function applySetPageSpecIn(draft: Draft<ProjectState>, cmd: SetPageSpecCommand): ElementId[] {
  const page = draft.pages.get(cmd.pageId)
  if (!page) {
    fail('TARGET_MISSING', 'page-exists', cmd.pageId, `Page ${cmd.pageId} not found`)
  }

  const validationErrors = validatePageSpec(cmd.spec)
  if (validationErrors.length > 0) {
    fail('PROPERTY_INVALID', 'spec-validation', cmd.pageId, validationErrors.join('; '))
  }

  // Carry over elementIds from the existing spec for keys that still exist,
  // so regeneration never orphans decisions targeting existing elements.
  const existingSpec = draft.pageSpecs.get(cmd.pageId)
  const carriedElementIds = new Map<string, ElementId>()
  if (existingSpec) {
    for (const section of existingSpec.sections) {
      for (const el of section.elements) {
        if (el.elementId) carriedElementIds.set(el.key, el.elementId)
      }
    }
  }

  const newSections: SpecSection[] = []
  for (const section of cmd.spec.sections) {
    const newElements: SpecElement[] = []
    for (const el of section.elements) {
      newElements.push({ ...el, elementId: carriedElementIds.get(el.key) })
    }
    newSections.push({ ...section, elements: newElements })
  }

  // Allowed only while the existing spec (if any) is draft; for approved specs
  // use edit_page_spec.
  if (existingSpec && existingSpec.status === 'approved') {
    fail('INVALID_COMMAND', 'spec-approved', cmd.pageId, `Spec for ${cmd.pageId} is already approved; use edit_page_spec`)
  }

  draft.pageSpecs.set(cmd.pageId, {
    pageId: cmd.pageId,
    name: cmd.spec.name,
    purpose: cmd.spec.purpose,
    version: (existingSpec?.version ?? 0) + 1,
    status: 'draft',
    basedOnIntakeRev: draft.intakeRev,
    sections: newSections
  })
  return [cmd.pageId as unknown as ElementId]
}

function defaultSkeletonProps(kind: NodeKind, purpose: string): Record<string, unknown> {
  switch (kind) {
    case 'heading': return { text: purpose, level: 2 }
    case 'text': return { text: purpose }
    case 'button': return { label: purpose, bgColor: '#7C3AED', textColor: '#F5F3EC' }
    case 'card': return { bgColor: '#141418', radius: 10, padding: { value: 24 }, shadow: 'shadow-1' }
    case 'navigation': return { items: [], bgColor: '#141418' }
    case 'form': return { submitLabel: purpose, fields: [] }
    case 'image':
      return { alt: purpose, fit: 'cover' } // assetId filled by caller if available
    default:
      return { text: purpose }
  }
}
