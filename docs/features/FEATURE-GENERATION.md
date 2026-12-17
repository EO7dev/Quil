# Feature contract for controlled generation

**Status** Implemented, pending joint review. **Outcome** A designer can generate a structured section, then vary its layout or refine any blueprint element while keeping approved decisions.

## Commands and state

Use existing strict set_page_spec, instantiate_spec_skeleton, record_candidate and apply_candidate commands. Optional borderWidth (0–32) and borderColor use the existing props and decision format for buttons, cards and sections. Existing documents need no defaults. Older strict readers may reject new border properties. The model can request a section using patternRequest in src/core/section-patterns.ts, for example
`{"key":"plans","pattern":"pricing","purpose":"Compare tiers","copy":["Starter","Team","Scale"]}`.
Optional details supply three descriptions for features, pricing, testimonials or FAQ. Pricing with details can add three actions. The adapter expands it to existing typed elements. The blueprint is reviewed before instantiation. An explicit blueprint layout updates the section's base layout on reconciliation. Existing child identity, unrelated authored properties and approved layout decisions are preserved. A winning layout decision continues to override the base. Without an explicit layout, an existing section keeps its current layout.
Required properties are checked on the effective design, including inherited colors. Only changed, unlocked properties are proposed. A page-spec version change while the provider is running invalidates the response. Terminal proposal outcomes cannot be reversed by delayed writes.
GeneratePanel reads page, nodes, pageSpecs and decision provenance. Preview is ephemeral. Approval uses the existing atomic batch.

## API and errors

proposeCandidates accepts an optional layoutOnly boolean for section requests. Output remains one to three VariantCandidates. Reject invalid provider data before preview. Show CONTEXT_INVALID on changed targets or when no unlocked changes remain. CANDIDATE_INVALID requires regeneration. Keep explicit rule conflict review for historical proposals. No new error codes or barrel exports.

## Fixtures, budget and accessibility

Use test-only providers for three layouts and a conflicting color. Keep the 30 second timeout, bounded schema, existing BYOK transport and command budgets. Run npm run bench. Use native keyboard controls, visible labels and existing status announcements.

## Test plan

Logic covers wrong target, malformed fields, duplicates, changed rules, stale revisions and atomic failure. UI covers target selection, layout restriction, preview and approval. Verify all seven kinds, generic sections, hero and ten patterns.

## Open questions

No dedicated existing unresolved issue. Both owners review before merge. Image generation controls presentation and alt text only. No generated asset URLs or live form submission.
