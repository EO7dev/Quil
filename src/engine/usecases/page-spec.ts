// src/engine/usecases/page-spec.ts (ENG-EXTRACT-001 Phase 4c)
//
// Extracted from SpecFlow.suggestSpec: map a provider's raw page-spec
// suggestion to the plain set_page_spec input shape and validate it against
// the command schema's authority (validatePageSpec). Pure — the provider call
// itself stays at the UI call site (DI); validation failure messages are
// returned as data so the component keeps its user-facing copy.

import { sectionRoles, validatePageSpec, type PageSpec } from '../../core/specs'
import type { PageId } from '../../core/ids'
import type { GeneratedPageSpec } from '../../modules/intake/provider'

export type BuildPageSpecResult =
  | { ok: true; spec: PageSpec }
  | { ok: false; code: 'SPEC_INVALID'; errors: string[] }

export interface BuildPageSpecArgs {
  suggested: GeneratedPageSpec
  pageId: PageId
  pageName: string
  intakeRev: number
}

export function buildPageSpecFromSuggestion(args: BuildPageSpecArgs): BuildPageSpecResult {
  const { suggested, pageId, pageName, intakeRev } = args

  // Built as plain input, not a typed PageSpec: the set_page_spec command
  // schema is the authority and applies any defaults (e.g. frame status).
  const spec = {
    pageId,
    name: suggested.name || pageName,
    purpose: suggested.purpose || '',
    version: 1,
    status: 'draft',
    basedOnIntakeRev: intakeRev,
    sections: suggested.sections.map((s, si) => ({
      key: s.key,
      // The provider's section key names the role when it matches a
      // canonical role; anything else becomes a custom frame.
      role: (sectionRoles as readonly string[]).includes(s.key)
        ? (s.key as PageSpec['sections'][number]['role'])
        : 'custom',
      roleLabel: (sectionRoles as readonly string[]).includes(s.key) ? undefined : s.key,
      purpose: s.purpose,
      goal: s.purpose,
      layout: 'stack',
      emphasis: 'primary',
      elements: s.elements.map((e, ei) => ({
        key: `${s.key}-el-${ei}`,
        kind: e.kind,
        purpose: e.purpose,
        required: e.required,
      })),
    })),
  }
  const errors = validatePageSpec(spec as PageSpec)
  if (errors.length > 0) {
    return { ok: false, code: 'SPEC_INVALID', errors }
  }
  return { ok: true, spec: spec as PageSpec }
}
