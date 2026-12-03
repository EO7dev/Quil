# Quil — MVP distillation plan

**Status:** Release scope and implementation contract; not a claim of shipped functionality.

## 1. Document authority

Read `design_plan.md` and `UX_redesign.md` (Revision 2) in full before implementation. This document narrows their release scope, including requirements previously marked P0/P1. It does not replace either document or authorize weaker correctness, accessibility, persistence or visual quality.

- `MVP_distill_plan.md`: final authority on what ships, sequence and MVP acceptance gates.
- `UX_redesign.md`: authority on behavior of retained interactions, including mixed canvas, editable skeletons, selection, approvals and expansion.
- `design_plan.md`: authority on Paper / Ink visual identity, component styling and applicable quality gates.
- Actual repository contracts: authority on current capabilities; inspect and test before changing. Preserve security and data integrity. If a retained behavior conflicts with existing schema, implement a tested minimal migration rather than bypassing validation.

Do not implement deferred features merely because the earlier plans call them mandatory. Do not delete existing working domain capabilities to reduce UI scope. Update conflicting agent instructions to reference these three documents.

## 2. Hypothesis and audience

Quil lets a founder progressively design and expand a web product without losing control, consistency or previous design decisions. Generation attracts attention; persistent design intent is the retention hypothesis. The MVP must demonstrate both. It is not a generic prompt-to-page generator or a production full-stack builder.

Initial audience: greenfield founders building small multi-page web products. Start with supported marketing and simple application layouts; choose one flagship application fixture and ensure the renderer can actually represent it. No external project import, arbitrary code generation or working business logic promise. Existing projects means native Quil projects.

Core loop: describe → answer essential questions → arrange empty skeleton → generate targeted alternatives → accept design → establish scoped rules → add another page or section → inherit rules → change a rule and observe consistent updates. The next page should require less repeated design instruction than the first. This is a hypothesis to measure, not an established outcome.

## 3. Release scope

| Capability | Ship now | Boundary |
|---|---|---|
| Projects | Create, open, resume, rename if supported | No gallery analytics, collaboration or external imports |
| Discovery | Brief, adaptive questions, editable summary, manual start | No exhaustive interview or feature dependency graph |
| Blueprint | Product brief and editable page list | No separate product overview destination |
| Skeleton | Empty placeholders, add/edit/delete/reorder sections and elements, supported layout presets | No arbitrary freeform canvas or advanced nested containers |
| Canvas | Mixed accepted design and empty skeleton in one workspace | No separate Skeleton/Design/Review destinations |
| Generation | Page, section or supported element target; two alternatives; refine | No mandatory layer approvals, stage dashboard or autonomous multi-page generation |
| Governance | Existing global/page/instance scope, rule editing, inheritance and exceptions | No linked pattern library or complex impact graph |
| Expansion | Add page with existing context; add sections/elements to existing pages | No automated multi-page feature orchestration |
| Reconciliation | Preserve stable IDs and accepted design; mark affected targets for update | No generalized dependency engine |
| Reliability | Save/resume, undo/redo, stale request protection, provider errors | Not optional |

Defer natural-language spec patching, product gallery, feature management, reusable linked components/patterns, advanced responsive authoring, dark mode, command palette, separate review mode, extensive landing marketing and automated cross-page impact proposals. Preserve underlying support where it already exists. No disabled future-feature buttons in the MVP.

## 4. Three primary screens

### Projects
Use a simple project list with name, updated date, open and New project. Empty, loading, error and retry states. Root may redirect to Projects; no marketing landing required for pilot. Settings/provider configuration may be a dialog or existing utility route, not another core workflow. Never substitute demo data for failed user data.

### Discovery
Centered composer, “What are you building?”, editable examples, Continue and blank-project option. Use the existing intake orchestrator where possible. Extract multiple facts from a detailed description; ask one consequential question at a time, with reason, choices/custom answer and delegate/skip where safe. Aim for 0–5 follow-ups, not a quota. Essential facts are purpose, audience and core task only where missing information blocks a useful skeleton. Pages and visual tone are recommendations. Distinguish confirmed facts, assumptions and delegated choices. Show editable brief and proposed page names/purposes; user accepts or edits the proposal before creation. A detailed prompt can go straight to proposal. No fabricated progress percentage. Provider failure is not readiness. Preserve answers on retry/back/reload; offer manual start if blocked.

### Workspace
One controller, one renderer, one active page and selection. Left: Pages, Structure outline and Rules access. Center: Mixed canvas. Right: Build / Inspect tabs. Header: project name, save status, undo/redo, preview if supported. Add page beside Pages; Add section/element in context. No Product/Workspace navigation switch required. Retain Paper / Ink tokens, Inter, restrained cobalt, neutral chrome and actual rendered user design. At 1440 use approximately 272px left, flexible center, 332px right; collapse docks on narrower screens, no chrome overflow. Use actual supported zoom/fit controls. Do not ship fake toolbar actions.

```text
Quil / Project                         Saved  Undo Redo  Preview
Pages +        Invoices / Invoice table              Build | Inspect
Overview       [accepted navigation]                 Target: Invoice table
Invoices       [accepted summary]                    Inherited rules
Clients        [selected empty table skeleton]       Optional instruction
Structure      [empty pagination]                    Design section
Rules
```

## 5. Editable skeleton: minimum coherent contract

A skeleton is intentionally empty of finished visual design, not a loading indicator. It communicates purpose, containment, order and supported layout. Labels such as Header, Search and Table are structural placeholders, not fabricated final copy. Accepted content and empty placeholders coexist on the same canvas. Users can begin with an empty page or AI-proposed structure.

Required operations: add, rename, edit purpose/requirements, remove and reorder sections; add, edit, remove and reorder elements; move elements between legal sections; select supported layout presets (stack, split, grid etc. only as implemented). Use dnd-kit with keyboard/menu alternatives. No unrestricted absolute positioning. Preserve stable IDs, spec-to-render trace and accepted decisions during moves. Direct safe edits commit immediately and are undoable; destructive removal of accepted content requires a concise impact confirmation. Invalid moves do not mutate state. Existing header/footer and uniqueness constraints remain unless a tested migration deliberately changes them.

Existing schema reportedly requires nonempty sections/elements. Inspect `src/core/specs.ts` and `src/core/spec-ops.ts`; introduce the smallest valid draft representation or versioned migration for truly empty skeletons. Distinguish editable draft validity from generation readiness. Do not insert fake nodes to satisfy validation. Application-specific elements must be implemented in schema, renderer, inspector and generation validation before being offered. Limit the pilot to the supported vocabulary.

Selection is shared across outline, canvas and Build/Inspect. Highlight selected node and show breadcrumb (page / section / element), target scope and status. Clicking Design beside a placeholder uses that exact target. A request captures project ID, page ID, node ID and relevant revisions at launch; later selection changes never retarget it. Deleted or stale targets cannot accept old candidates. Preserve selection after valid edits, fall back to nearest surviving ancestor on deletion.

## 6. Progressive generation and approvals

One workflow: Structure → Design → Refine. Structure is the editable skeleton. Design produces alternatives for the selected page, section or supported element. Refine generates a new candidate for the same target or allows direct inspector edits. Internal generation may proceed layer by layer, but do not build a separate stage-management UI. Users can design one section while others remain empty or request a whole page candidate. Whole-page generation must not silently replace accepted content: default to unfinished targets or explicitly identify replacements for review.

Show two alternatives by default, one if provider limits require it; explain actual failures. Preview in context, compare alternatives and accept one. Candidate preview never mutates canonical state. Reject/cancel leaves accepted design unchanged. Accept is one atomic undoable action. Enforce approved rules deterministically, not just through prompt text. Validate provider output against actual target definitions and supported properties. If no valid candidate, show retry/error, never fake success. Preserve unaffected nodes and rules.

Just-in-time questions: reuse the same simple question component in Build. Ask at most one per interruption when a missing fact materially changes the selected design; otherwise show safe assumptions in review. Store answer with scope/provenance and reuse it. No separate contextual interview subsystem required. Keep target visible while asking or generating.

## 7. Governance — non-negotiable core

Reuse existing decision registry, command bus, resolver and preview overlay. Inspect actual supported property keys and precedence. Do not introduce a competing rules store or treat AI prompt memory as enforcement.

Inspector exposes supported visual properties and effective value, with simple scope choices: Only this element; matching elements on this page; matching elements in this project. Make matching criteria explicit (e.g. primary buttons only if the model supports that role; otherwise use the actual supported component type). Show source/inheritance and a concise affected count or list derived from real state. A project rule applies to existing and future matching elements; local exceptions retain their precedence. Allow edit/remove/reset override through supported commands. A candidate acceptance is not automatic approval of a project-wide rule; explicitly choose broader scope. Global changes require concise impact review; ordinary manual local edits do not require repeated confirmations. Preserve current resolver semantics, including preview isolation, unless tested migration is necessary.

Minimum demonstration: accept a design, set a shared colour/typography or supported button property, generate another page, observe inheritance, update the shared rule, observe existing matching nodes change, then create a page/instance exception. Test deterministic resolution independent of provider output. Do not promise unsupported tokens or component roles.

## 8. Expansion and basic reconciliation

Add page opens a small dialog: name, purpose, optional instruction; choose blank or propose skeleton using saved product brief, page list and active rules. Review AI proposal before adding. No repeat onboarding. New page has stable ID, editable skeleton and inherited decisions. Preserve existing pages and exceptions. Manual blank page works without AI.

Add feature in MVP means adding or modifying a section/element or adding a page in an existing project. Example: recurring invoices adds a scheduling section to Create invoice; user can manually add related controls on Invoices. No dedicated feature entity, task queue or atomic cross-page proposal required. Make this workflow discoverable through Add page and Insert controls, not a misleading automated Add feature button.

When editing a designed skeleton, a pure reorder preserves IDs and accepted visuals. New placeholders remain empty. A changed requirement marks the relevant designed target Needs update while preserving its current rendering until a replacement is accepted. Deleting accepted content shows affected target and confirms removal atomically. Reconciliation is local and explicit; no generalized dependency graph. If mapping cannot be preserved, block with explanation rather than silently regenerate. Save/reload and undo restore both structure and design consistently.

## 9. Engineering anchors and blockers

These anchors come from the source audits in the two parent plans; reverify in the actual working tree before implementation.

| Area | Action |
|---|---|
| `src/pages/Workspace.tsx` | Fix requested-project loading; use loaded state, not emptyProject; explicit missing/error recovery |
| `src/router.tsx`, `src/pages/Projects.tsx` | Register Projects and fix new-project route |
| `src/app/editor.tsx`, `src/app/workspace/` | Reuse real editor behavior in one shell; replace static canvas/rail and competing selection |
| `src/core/specs.ts`, `src/core/spec-ops.ts`, `src/core/commands.ts` | Minimal draft support, stable trace, atomic structural edits and targeted reconciliation |
| `src/modules/intake/`, `src/core/intake-schema.ts` | Simplify readiness and provider handling; retain evidence |
| `src/app/generation-panel.tsx`, variant adapters | Connect real provider, validate target-specific alternatives, cancel/stale handling |
| `src/app/store.ts`, repository | Verify leadership before mutation, save queue, retries, disposal, undo and reload |
| Dependencies | Verify actual shadcn, Radix, Lucide, Motion, dnd-kit and compatible setup; archive may differ |

Baseline typecheck, lint, tests and available benchmarks before changes. Record failures. Use real provider for pilot; explicitly labeled fixtures only for tests/demo. No secret exposure, fake AI or unsupported export. No new architecture unless a retained acceptance gate cannot be met with existing contracts.

## 10. AI prompt contracts

Use the detailed parent prompt templates only for retained capabilities. Match runtime schemas exactly; these short directives supplement, not replace, schema validation.

**Discovery:** Extract facts with evidence; distinguish recommendations and delegated choices. Ask the single highest-value question only if necessary to propose useful structure. Return readiness recommendation, assumptions and next question using actual schema. Never invent confirmed facts.

**Skeleton:** Given brief, existing page map and target purpose, propose supported sections/elements with stable logical references, meaningful labels and layout intent. No final styling or fabricated data. Return only valid schema fields. For expansion, propose only the requested page; preserve existing pages.

**Design/refine:** Given exact target, spec revision, accepted context, effective rules and allowed properties, return two distinct valid candidates when possible. Preserve out-of-target nodes and locked decisions. Use only supported node types and values. State assumptions in allowed fields. Do not claim backend functionality. Never apply commands directly.

**Critic:** Inspect actual rendered candidate for hierarchy, spacing, typography, alignment, contrast, clipping and consistency. Return concrete supported corrections. One bounded refinement pass if needed; no open-ended agent loop. Human acceptance and deterministic validation remain mandatory.

## 11. OpenCode execution plan

Use fewer parallel agents than the full redesign. Verify OpenCode conventions locally; if subagents unavailable, execute roles sequentially. Establish file ownership and shared interfaces before delegation. Do not let multiple agents edit the same domain files.

| Role | Assignment |
|---|---|
| Architecture guardian | Baseline, routing/persistence repairs, schema/command contracts, trace and migration tests |
| Discovery + AI engineer | Readiness, provider integration, skeleton proposal, targeted variants and request lifecycle |
| Workspace engineer | Real mixed canvas, selection, outline, structural editing, dnd-kit and responsive docks |
| Governance engineer | Scope controls, resolver integration, candidate acceptance, local reconciliation and expansion |
| Design director + QA | Independent rendered screenshot critique, keyboard/accessibility, golden path, regression and failure tests |

Orchestrator owns integration, sequencing and conflict resolution. Each delegation specifies owned/forbidden paths, dependencies, expected tests and screenshots. Return changed files, results and blockers. No agent may add deferred features without explicit scope approval.

Execution gates:
1. Baseline and repair project load/save and provider plumbing. Two distinct projects reopen correctly.
2. Build a manual vertical slice: blank page → skeleton edit → mixed canvas → save/reload. Establish stable target and trace contracts.
3. Connect discovery and real targeted generation; compare and accept alternatives without unrelated mutations.
4. Expose scoped decisions and add-page expansion; prove inheritance, exceptions and local reconciliation.
5. Polish and test the full journey. Fix observed defects before pilot. Do not start deferred features to compensate for a weak core loop.

## 12. Mandatory MVP acceptance tests

- Detailed brief avoids redundant questions; vague brief asks a useful question; delegated tone does not block; provider error does not report ready; manual start works.
- Blank skeleton, add/edit/reorder sections/elements, legal cross-section move, keyboard alternative, invalid drop rejection, undo and reload preserve identities.
- Mixed page displays accepted header and empty section; selection is synchronized and target visible. Generate section, navigate elsewhere, return result to original target. Cancel/stale/deleted target cannot mutate canonical state.
- Compare valid alternatives, reject one, accept another atomically. Other sections unchanged; rules enforced. Whole-page generation respects existing accepted content.
- Set shared supported property, add two pages and observe inheritance; update shared rule and see matching existing elements update; page and instance exceptions survive; reset override restores inheritance.
- Add a fourth page absent from original brief without repeating onboarding. Add a new section to an existing page. Reorder designed section without losing accepted content; requirement edit marks Needs update; reject replacement preserves prior design.
- Save, reload, undo/redo, switch between two projects, provider failure/retry, read-only ownership and persistence failure recovery. No demo fallback or silent data loss.
- Actual screenshots at 1440×900 and 1280×800 plus narrow dock behavior: discovery, empty skeleton, mixed page, selected target, candidate review, scope choice, add page and error. Apply parent Paper / Ink quality rubric to retained screens. No clipping, inaccessible controls, fake states or duplicate editors.

Flagship demo: create invoicing project, rearrange skeleton, design first page, approve shared rules, add two pages, add a fourth unplanned page, change global rule, create local exception, save/reopen. Use supported elements only; fixture is not evidence of production business functionality. Release requires passing applicable tests and real provider smoke test; record blockers and do not claim completion if core gates fail.

## 13. Pilot validation and next decisions

Recruit a small group of greenfield product builders (proposed 5–10, not a statistical sample). Observe them without coaching through first design and later page expansion. Record time to first accepted design, time for subsequent pages, repeated style instructions, unwanted changes, successful expansion, rule comprehension and voluntary return to existing projects. Compare first and later pages of similar complexity; avoid treating easier page content as evidence of governance value. Collect qualitative reasons for abandonment and whether users would use Quil for their next feature. With consent, use minimal event metadata rather than storing sensitive prompts for analytics.

Proposed decision criteria, not validated benchmarks: most pilot participants can complete the core loop without assistance; no silent unintended cross-target changes; users can explain scope and exceptions; subsequent page creation needs fewer repeated style instructions. If users cannot reach first design, simplify discovery/skeleton UX. If they generate pages but do not value rules, test whether governance is visible and useful before expanding scope. If manual multi-page feature updates are the dominant friction, prioritize feature proposals next. If repeated structures dominate, prioritize linked patterns. Do not build both merely because they are in the long-term plan.

## 14. Master implementation instruction

Read all three plans. This MVP document overrides release scope, UX_redesign Revision 2 governs retained interactions, and design_plan governs visual quality. Implement one excellent mixed workspace, not three disconnected editors. Reuse tested domain contracts. Deliver the smallest complete loop that proves persistent design intent during project expansion. Keep empty skeletons editable, generation targeted, approvals meaningful and rules deterministic. Verify actual provider, persistence, accessibility and rendered quality. Defer everything explicitly excluded. Report changed files, tests, screenshots, unresolved blockers and deviations. Do not declare success on compilation alone.
