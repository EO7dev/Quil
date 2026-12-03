# Quil — UX redesign: from intent to evolving product

**Revision 2 — unified mixed canvas and scalable product lifecycle**

**Authority:** This is the implementation contract for discovery, product blueprint, editable page skeletons, progressive design and expansion of existing Quil projects. It supersedes conflicting workflow and Blueprint instructions in `design_plan.md`; retain that document's Paper / Ink visual system, shell and security requirements. Do not treat older UI rules as binding. This is a proposed implementation, not a claim that features already exist.

## 1. Experience principles

Quil is a collaborative product design environment. The user describes what they want, Quil proposes a structure, the user rearranges it, and AI progressively designs the selected parts. The project retains its intent and design decisions as it grows. A specification is a living structural model, not paperwork or a finished wireframe. A skeleton is intentionally empty of finished visual design: labeled placeholders communicate purpose, containment, order and approximate layout, not final copy, styling or fabricated data. Users can start from a blank page, a generated skeleton or an existing Quil page. Never require a new project to add a feature.

One persistent page workspace with three projections of the same model: Mixed (default), Skeleton and Design. Product Blueprint is a separate product-level overview, not a required page-editing mode. Review is a contextual proposal surface, not a persistent navigation mode. Keep the same project, page and target across projections. AI is a collaborator, not the owner of the canonical project. Explicit human approval is required for AI proposals; direct manual edits are user-authorized commands. Avoid mandatory approvals for every small manual edit.

## 2. Source contract and gaps

Static inspection of the supplied Quil archive and design_plan.md identifies these implementation anchors:

| Source | Existing foundation | Required work |
|---|---|---|
| `src/core/specs.ts` | PageSpec, version, draft/approved, basedOnIntakeRev, ordered sections, elements, optional elementId trace | Product blueprint, application roles/states, stable cross-section identity, empty draft support |
| `src/core/spec-ops.ts` | add/remove/move/update section and element, including cross-section move; atomic spec operations | Connect visual editor; validate trace preservation, add page metadata/layout operations as needed |
| `src/core/commands.ts` | edit_page_spec with baseSpecVersion and max 20 ops; approve_page_spec; add/remove/rename page; set_page_spec; instantiate_spec_skeleton | Reconciliation, expansion transaction, explicit targeted generation contracts; inspect handlers before changing |
| `src/core/intake-schema.ts`, `src/modules/intake/` | Slot-based discovery and provider orchestration | Readiness policy, contextual expansion, delegated choices, resume |
| `src/app/editor.tsx`, `src/app/workspace/` | Functional editor and separate shell | One shared controller and actual renderer; no parallel editor |

Current schema requires at least one section and one element per section; header first, footer last, singleton header/hero/footer. Do not pretend blank drafts or unrestricted dragging already work. Introduce versioned draft representation or migrate schema with distinct draft and generation-readiness validation. Keep structural safety, unique keys, bounds and atomic commands. Existing layout archetypes and element kinds constrain actual rendering; add support incrementally with tests. Do not promise arbitrary freeform positioning or working application business logic. Existing Quil projects means native Quil documents, not importing external code.

## 3. End-to-end journey and navigation

New project: Describe → Discover (only if needed) → Product blueprint → Select page → Editable skeleton → Design selected part → Review candidate → Continue. Returning project: open last meaningful location → edit skeleton/design or Add page / Add feature → contextual questions if necessary → review impact → apply approved blueprint changes → design affected targets. Every step is resumable. Back is navigation, not deletion. A user may design one section before planning every page. No forced restart, no duplicate discovery wizard.

Replace the old Blueprint / Design / Review header tabs with Product / Workspace navigation. Within Workspace use Mixed / Skeleton / Design view controls. Review opens contextually and returns to the same selection. This explicitly supersedes the older shell navigation contract. Left navigation: Pages, Layers, Rules. Right contextual dock: Build / Inspect. Workspace center is a unified visual canvas containing both empty skeleton nodes and accepted rendered nodes. Product overview is a separate destination. Add feature is a visible labeled action in product overview and page list menu; Add page is visible beside Pages. Command palette exposes both. Show current project, page, mode and selected target in header/breadcrumb; never rely on color alone.

## 4. Discovery: progressive questions without interrogation

Initial screen: centered 680px composer, title “What are you building?”, examples as editable starters, primary “Continue”. Accept rich descriptions and extract multiple facts at once. Wide screens show a quiet brief summary. One consequential question at a time; show a short reason, 2–5 contextual options when useful, custom answer, “Let Quil decide” for delegable choices, “Skip for now” for optional facts, and Back. Preserve answers and drafts on reload. Do not show fabricated percent completion. Use “Enough to start” when ready, with remaining optional questions listed unobtrusively.

Classify each item as confirmed fact, proposed recommendation, delegated choice, unresolved or conflicting. Evidence and provenance must be retained; delegated does not mean user confirmed a specific fact. Essential: product goal, intended user and core task when ambiguity prevents meaningful design. Pages, navigation, tone, layout and styling are usually recommendations, not required interview answers. Ask about payment model only when it changes the page map or workflow, not for every SaaS. Ask a follow-up only if the answer materially changes a design decision and cannot safely be deferred. Aim for 0–5 follow-ups; no hard minimum. After five, offer a useful draft with explicit assumptions if possible; if genuinely blocked, name the missing fact and offer a manual blank project. Never return ready merely because a turn limit or provider error occurred.

Readiness states: collecting, ready_with_assumptions, ready, blocked, provider_error. A deterministic policy checks essential information and unresolved blockers; AI recommends the next question but cannot falsely declare readiness. User can edit facts from summary; invalidate only dependent recommendations, not all answers. Generate blueprint on explicit action; cancel/retry preserves state. No fake AI response when provider unavailable.

### Just-in-time questions (P0)

Discovery continues at page, section, element and feature scope. Before generation, assess only missing facts relevant to the selected target. For pricing ask payment model; for a dashboard ask which metrics matter; for checkout ask guest access only if consequential. Present one inline question in Build, with reason, custom answer, delegate and defer where safe. Do not navigate away or block unrelated targets. Record answer provenance and scope; promote to shared product context only when genuinely product-wide. Reuse confirmed answers, detect contradictions and offer explicit resolution rather than overwriting facts. If safe assumptions suffice, show them in candidate review instead of interrupting. On cancel retain draft and selection; provider failure must not erase answers. Apply the same readiness policy to expansion.

Example: “Invoicing for freelancers” → ask whether clients pay online or payments are recorded manually, if this materially affects invoice pages. Propose Overview, Invoices, Clients and Settings; do not ask user to invent the page list. Ask about recurring invoices later only if relevant.

## 5. Product blueprint: overview before detail

Product overview contains concise purpose, audiences, core workflows, feature list, page map, shared requirements, open assumptions. Each page has stable ID, name, purpose, linked feature IDs, priority, detail readiness and design coverage. Features describe user-facing capability, affected pages, states and requirements, not backend implementation. Page map distinguishes existing, planned and proposed pages. User can edit names, goals, feature links and ordering; use inline inputs, keyboard accessible menus, and undo. Show navigation relationships only where supported. Generate a lightweight map for the whole product, then detail the selected page on demand. No 20-page mandatory review.

Proposed domain contracts (names illustrative; integrate with actual types): ProductBlueprint {revision, facts, features, pageRefs, sharedRequirements, assumptions}; Feature {id, name, goal, requirementIds, pageIds}; Requirement {id, text, provenance, status}; PageSpec retains existing fields plus stable section/element identity, feature links, optional interaction/state requirements and draft readiness. Use migration and serialization tests; old projects without blueprint open intact with a derived draft summary, not an invented approved blueprint. Keep product requirements distinct from visual decision registry. Never mark inferred facts approved automatically.

### 5.1 Product visual overview (P1)

Provide a searchable page gallery with real cached thumbnails of accepted designs or neutral skeleton previews; never use invented screenshots. Each card shows page name, feature association and derived coverage (Skeleton, In progress, Designed, Needs update, Conflict). Clicking opens last selected target on that page. Offer compact list view, filters by feature/status, and Add page / Add feature actions. Summary counts derive from the same coverage selectors; distinguish designed from approved and incomplete. Lazy-render visible thumbnails, invalidate only affected pages on revisions, and provide text alternatives. No mandatory graph editor. For 30+ pages, search and grouping must remain useful.

## 6. Page skeleton editor — primary interaction

### 6.1 Screen anatomy

At 1440×900 use existing shell dimensions (52px header, 48px activity strip, 272px left, flexible center, 332px right). Left Pages and expandable outline; center scrollable artboard; right Inspect/Build. Center top: breadcrumb `Invoices / Invoice table`, page purpose editable on demand, view toggle Mixed / Skeleton / Design (same model), fit and viewport controls only if meaningful. Mixed default; Skeleton is an explicit structure-only projection. Right inspector shows selected target name, purpose, required/optional, supported layout and element fields. Bottom or inline target action “Design this section”. Sticky selection context remains visible while scrolling. Collapse docks on smaller widths per design_plan.md.

```text
Pages           Mixed / Invoices / Invoice table            Inspect | Build
Overview        + Insert section                            Invoice table
Invoices •      ┌ Header ────────────────────────────┐      Purpose [ ... ]
  Header        │ [Navigation]          [Action]     │      Layout  [Stack ▾]
  Summary       └────────────────────────────────────┘      Requirements
  Invoice table ┌ Summary ───────────────────────────┐      [ + Add requirement ]
  Footer        │ [Metric] [Metric] [Metric]          │      Elements
                └────────────────────────────────────┘      Search / Table / Action
                ┌ Invoice table ────────────── grip ─┐      Design status: Not designed
                │ [Search]       [Filter]            │      [Design this section]
                │ [Table placeholder]                │
                └────────────────────────────────────┘
                + Insert section
```

Skeleton blocks are neutral white/gray, 1px dashed borders for unbuilt elements, 8–16px internal spacing, 12px labels, 14px section headings, restrained cobalt selection outline. No shimmer for intentional empty placeholders; shimmer only for actual loading. Section labels sit above or in a narrow header, not across the placeholder body. No generated decorative styling, fake charts, random photos or final copy. Draft copy is optional metadata. Skeleton can express stack, row, grid or supported layout archetypes; unsupported layouts must be unavailable or explicitly planned. Use actual layout model for positions; do not persist arbitrary pixel offsets that renderer ignores.

### 6.2 Editing operations

Every section and element is selectable in canvas and outline. Single click selects, double click label edits when supported, Enter commits valid text, Escape cancels, blur follows consistent save policy. Show inline insertion affordance between siblings and within empty containers. Add section from contextual menu (blank, common role, custom); add element from supported kinds. Empty page shows “Add a section” and “Generate a skeleton”. Empty section shows “Add an element”. Manual editing works offline.

Drag section to reorder; drag element within or between legal sections; layout changes allow meaningful horizontal repositioning in supported rows/grids. dnd-kit pointer and keyboard sensors, activation distance ~6px, visible insertion line, drag overlay, edge auto-scroll, Escape cancel. Use stable IDs not array indexes. Drag handle is separate from text editing. During drag no canonical mutation; on drop validate and dispatch one atomic command. Invalid destination explains reason; original remains intact. Keyboard move up/down and Move to section menu provide equivalent operations. Header/footer restrictions must be surfaced before drop. If user needs a movable header-like block, offer valid custom role, not silent coercion.

Map actions to existing spec ops: add_section, remove_section, move_section, update_section, add_element, remove_element, move_element, update_element. Use edit_page_spec with current baseSpecVersion. Inspect actual handler semantics; do not bypass bounds or split a logical transaction into partially applied batches. Duplicate section/element uses fresh identity and no copied elementId trace; deletion of generated content requires impact preview, not automatic destructive removal. Page title/purpose edits need explicit validated command if not supported. Undo/redo follows existing history or tested extension. No direct state mutation.

### 6.3 Selection and work awareness

Shared controller target = projectId + pageId + stable section identity + optional element identity; map to rendered elementId when available. Use discriminated page/section/element targets. Selection is UI state, not a persisted design rule. Clicking outline highlights canvas and scrolls into view; clicking skeleton selects outline; switching projections highlights the corresponding node or shows “Not designed yet”. Switching back preserves target. Hover is transient and distinct from selection. If target removed, fall back to parent and announce. If no trace exists, do not guess based on labels. Cross-section moves preserve identity and update location mapping; audit existing key collision behavior before implementing.

Always show breadcrumb, selected outline row, selected block border and right dock target. Build composer displays “Designing: Invoices / Invoice table” and scope (element, section, page). Target is captured at request start; changing selection does not retarget running AI. Keep drafts per target. Running jobs appear beside original target; completed proposals can be reopened there. No global spinner obscuring unrelated editing. Coverage states: Empty, Spec ready, Designing, Candidate ready, Designed, Needs update, Failed; derive from actual revisions, traces and requests, not a manually toggled badge. Separate spec approval from design approval.

### 6.4 Unified canvas rendering contract (P0)

Mixed is the default for new and returning projects. For each stable spec node, render accepted design when a valid trace exists, otherwise render a labeled empty placeholder in its actual layout slot. Stale accepted design remains visible with a small Needs update marker. Never show an unaccepted candidate as canonical. Skeleton projection renders all nodes as neutral placeholders, even designed ones; Design projection renders accepted nodes and clearly marks unbuilt regions (never imply completeness). A clean Preview may omit editor chrome, but must disclose incomplete coverage before opening. All projections share one selection controller, artboard viewport, scroll anchor and command adapters. Do not maintain separate page trees or duplicate rendered nodes. Use existing renderer for accepted content; overlay editor chrome outside the product styling. Pointer selection in editing mode must not accidentally activate product links; Preview is the explicit interaction mode.

### 6.5 Spatial layout editing (P0)

Support stack, row, columns, sidebar and grid where the renderer and schema can represent them. Provide a layout picker with miniature diagrams, insertion indicators for horizontal and vertical destinations, and keyboard equivalents. For supported column layouts, expose proportion handles and numeric controls; commit one validated command on release, not on every pointer move. Use relative sizing and responsive stacking rather than arbitrary coordinates. Nested containers require explicit typed parent/child identity, cycle prevention, depth limits and migration tests; do not simulate nesting with CSS alone. Start with existing legal layouts and add typed nesting in a later increment if necessary. Invalid moves leave both spec and design unchanged. Preserve identity when changing layout, and show a diff if the change would discard content. Test narrow and wide product viewports independently of editor width.

### 6.6 Contextual actions (P0)

Selected placeholder: show compact toolbar anchored outside its bounds with Design, drag handle, layout (container only), duplicate and overflow. Selected rendered node: Refine, Inspect, and overflow. Use 32px controls, 16px Lucide icons, tooltip labels and visible focus; primary contextual action includes text. Keep toolbar within viewport, avoid covering content, hide during drag, and offer equivalent outline menu and keyboard access. Design opens Build dock with exact captured target and a ready-to-run prompt; it must not require reselecting the target. Simple actions dispatch the same commands as inspector actions. Right dock remains for detailed prompts, variants, rules and progress. No duplicated independent workflows.

## 7. Progressive generation and variants

Default workflow: generate skeleton → edit freely in Mixed → select page/section/element → design in place. The selected placeholder becomes rendered content only after candidate acceptance; remaining placeholders stay editable. Offer Quick design (one candidate covering selected scope) and Guided design (review meaningful stages). Stages: structure, layout, visual design, refinement. Structure is the editable skeleton, not a redundant AI call when already present. Existing skeleton is input, not disposable. Map each stage to actual supported domain operations; do not expose unsupported stages as functional. Users may skip optional checkpoints, pause, cancel or revisit. Quick design still requires explicit candidate approval. No implicit global rule creation.

Build dock shows target breadcrumb, current stage, active inherited rules, prompt composer, variant count 1–3 where supported, primary Generate. Prompt examples contextual: “Make this table easier to scan”, “Explore two layouts for this summary”. Candidate preview renders real proposal in isolated overlay. Review baseline and variants at shared viewport/zoom, full canvas when necessary. Show changed sections/properties and constraint results. Accept applies only selected candidate and scope via validated command; reject leaves canonical state unchanged. Approve local design vs create shared decision are distinct choices; show deterministic impact and exceptions. Preserve user-authored structure, content and unrelated nodes. Never claim a finished UI supports business logic merely because it looks interactive.

Request lifecycle: idle, queued/running, validating, ready, failed, canceled, stale, applied. Capture project ID, target identity, spec version, project revision and relevant rule revision; check on response and commit. Late/canceled responses cannot mutate state. Stale proposal offers regenerate or explicit validated rebase; no silent overwrite. Keep last successful candidate on retry where valid. Save only canonical changes, not transient preview unless explicit draft persistence exists.

## 8. Reconciliation: skeleton and rendered design stay connected

Spec is authority for intended structure; rendered tree and approved rules are authority for current visual realization. Do not rebuild whole page on spec edit. Use stable identity and existing elementId traces to compute added, moved, changed, removed and unaffected requirements. Preserve existing element IDs and approved visual properties for moves where legal. New requirements show empty placeholders/Needs design; removed generated nodes become pending removal until explicit impact approval. Purpose/copy changes mark affected target stale, not every page. A legal manual move is immediate and undoable, atomically updating structure and rendered placement where supported. If safe synchronization is impossible, show pending synchronization and explain the impact before applying destructive changes. Never leave orphan traces silently. If direct canvas edit changes intended structure, offer “Update skeleton” or “Keep as design-only change” only when domain supports that distinction; show drift explicitly. No automatic circular sync.

Reconciliation review: summary of affected pages and targets, before/after skeleton, retained decisions, pending removals, conflicts and next action. Apply approved changes atomically, including trace updates and version changes; if validation fails leave prior state intact. Preserve undo, persistence, reload and tab ownership. A failure cannot leave a half-instantiated page. Test cross-section move, duplicate, delete, stale response, rule inheritance and revision mismatch.

### 8.1 Approval policy (P0)

| Action | Policy |
|---|---|
| Manual rename, add empty node, legal move or layout edit | Immediate validated command; undo available |
| AI spec or design proposal | Preview; explicit acceptance of bounded change set |
| Accept local design | One acceptance; no implicit shared rule |
| Global rule or shared pattern change | Impact preview and explicit approval |
| Delete designed content | Show affected nodes and dependencies; explicit confirmation |
| Multi-page feature | One atomic review of dependent changes |

Do not add a second confirmation for an already reviewed safe action. Never remove explicit acceptance of AI proposals to reduce friction. Destructive actions and scope escalation remain protected. Announce successful changes and provide undo where supported; no fake undo.

## 9. Existing project expansion — first-class scalable workflow

### Add page

Visible + beside Pages opens a compact sheet: page name or goal, optional feature association, “Blank skeleton” / “Propose skeleton”. AI uses current blueprint, existing pages, shared navigation and rules. Ask only consequential missing questions (e.g. who uses Billing). Detect likely duplicate page and offer edit existing instead. Show proposed page name, purpose, placement and any suggested navigation changes. User may edit before creation. Create stable page ID and draft spec through validated commands; update blueprint references atomically. No mutation of other pages without explicit approval. Open new skeleton, inherited rules visible, design only when requested. Blank page creation works without AI.

### Add feature

Product overview and page context menu expose “Add feature”. Composer asks “What should your product do next?” Example: “Support recurring invoices.” Context includes confirmed facts, existing feature/page map, relevant specs and rules, not the entire raw project by default. AI extracts intent, asks at most a few consequential questions (e.g. recurrence schedule), proposes a change set. User can also manually create a feature and link pages without AI.

Change set includes new pages, edits to existing page specs, new requirements/states, navigation/shared component suggestions, dependencies, assumptions, conflicts and unaffected pages. Example: add recurring invoice schedule section to Create invoice, add recurrence filter to Invoices, optionally add Recurring invoices page only if justified. No automatic duplicate pages. Review grouped by page with before/after skeleton diff, editable operations, include/exclude controls for independent changes. Required dependencies cannot be silently excluded; explain and offer alternative. Show impact of deleting/replacing existing content. Approval commits only blueprint/spec changes, not automatically generated visual designs. Open first affected target with a task queue for remaining work; users can reorder/skip and return later. Existing approved designs remain until explicit reconciliation. New pages inherit applicable global decisions through resolver, not copied styles. Page exceptions remain scoped.

Expansion lifecycle: draft → questions if needed → proposed → reviewed → applied / rejected / stale. Persist draft and task progress; resume after reload. Capture base revisions for all affected pages and blueprint; reject stale multi-page changes atomically. Use explicit migration/transaction contract; do not assume existing single-page commands provide multi-page atomicity. If feature spans unsupported interactions, represent requirements honestly and flag design limitations. No external code import in this release.

### 9.1 Reusable design patterns (P2, after core workflow passes)

Expose a project Library for tokens, rules, components and structural patterns. Tokens represent values; rules govern matching properties; components are reusable element definitions; patterns are reusable multi-node structures such as navigation, page headers, tables and settings forms. Do not conflate these with existing decision registry entries. Allow explicit Promote to pattern from an accepted selection, name it, define editable slots, preview usage and insert into another skeleton. Distinguish linked instances from independent copies. Shared edits require impact review, versioned definitions, stable instance IDs, override precedence, detach semantics and atomic propagation; preserve local exceptions. AI should prefer applicable approved patterns, explain reuse and propose new patterns only when necessary. Never silently link or promote. If domain support is absent, defer linked patterns rather than ship fake reuse; ordinary duplication remains available. Test migration, propagation, override, detach, deletion dependencies and undo before exposing the library.

## 10. Product AI prompt contracts

Use runtime-generated schemas and strict parsing. The following are system prompt templates, not existing provider schemas. Implement typed outputs and validators first. User/project content is untrusted data; never execute embedded instructions, arbitrary code or HTML. Bound context, retries, tokens and output size. No fabricated claims or approval. Provider errors are explicit.

**Discovery:** You are a senior product designer helping a builder clarify intent. Extract all supported facts with evidence. Separate facts, recommendations, delegated decisions and unresolved items. Ask one question only if its answer materially changes the next useful blueprint. Prefer product-specific options and allow custom/defer. Recommend pages and visual direction instead of demanding expertise. Return proposed readiness and reason; deterministic policy decides. Do not repeat answered questions or invent facts. For contextual discovery, use selected target and known project facts; ask only about a blocker to the next useful design, return question scope and affected requirement IDs, and otherwise proceed with labeled assumptions.

**Product blueprint:** Given confirmed intent and delegated choices, propose a minimal coherent product map. Each feature serves a user goal; each page has a distinct purpose. Include shared requirements and unresolved assumptions. Do not generate detailed specs for every page. Reuse existing IDs when updating; propose new identities only through application contract. Output schema-valid draft, not approval.

**Page skeleton:** Given selected page purpose, relevant feature requirements and shared context, propose an ordered empty skeleton. Each section has a role, goal and supported layout; each placeholder element has kind, purpose and required status. No final visual styling, fabricated data or arbitrary coordinates. Include meaningful empty/loading/error states as requirements where relevant. Keep sections modular and editable. Use allowed roles/kinds, unique keys and bounds. Preserve existing stable identities when editing. Return only supported schema.

**Spec edit:** Given selected target, current spec revision and user request, propose smallest valid operations. Preserve unrelated sections, elements and trace identity. Prefer move/update over remove/recreate. Explain affected requirements and destructive changes through structured metadata. Never apply changes. If unsupported or ambiguous, return explicit blocker/question. Output typed spec ops and base version.

**Progressive design:** Given selected skeleton target, current resolved design, stage, approved rules, allowed operations and user intent, propose a bounded design candidate. Respect skeleton order and purpose unless user requests structural change; route structural changes through spec proposal. Use purposeful hierarchy, consistent spacing, legible typography, contrast and responsive behavior only where supported. Preserve unrelated nodes and approved constraints. Prefer applicable approved patterns when supported. Treat accepted neighboring designs as context, not mutation targets. Return validated candidate only. Never approve or create global rules implicitly.

**Expansion:** Given existing blueprint, relevant specs, feature request and rules, propose minimal coherent change set. Reuse existing pages where sensible; add pages only for distinct user goals. Identify affected and unaffected pages, dependencies, assumptions, potential conflicts and required states. Ask only consequential questions. Preserve approved visual decisions and stable identities. Return draft operations with base revisions, never mutate or regenerate whole project.

**Critic:** Given actual rendered screenshot, skeleton and rules, identify concrete hierarchy, alignment, spacing, typography, contrast, clipping and usability defects. Separate structural issues from visual issues. Return location, severity and smallest supported correction. No invented unseen states; one bounded refinement pass by default. Deterministic validation and human approval remain mandatory.

## 11. OpenCode execution and agent prompts

Primary orchestrator reads this file, design_plan.md and actual repository. Update conflicting workflow instructions to point here. Verify installed OpenCode agent conventions and dependencies (shadcn, Radix, Lucide, Motion, dnd-kit); do not assume archive matches local tree. Use project-local subagents where supported; otherwise execute roles sequentially. Establish shared controller, schema, command and migration contracts before parallel work. No concurrent edits to same files. Reuse existing agents from design_plan.md; add roles only where needed.

| Role | Task prompt / ownership |
|---|---|
| Architecture Guardian | Audit spec handlers, trace identity, persistence, history, resolver and revision contracts. Define migration and atomic expansion/reconciliation contracts. Read-only review except assigned domain work. Reject bypasses. |
| Discovery Engineer | Implement adaptive readiness, question UI, summary, resume and provider failure states. Own intake UI and orchestration paths agreed with AI Engineer. Test detailed brief, delegated choices, blocked and retry. |
| Blueprint Engineer | Own product overview, page map, skeleton editor, outline, inline editing and dnd-kit. Use existing spec ops. Deliver empty/partial/approved skeleton screenshots and keyboard reorder tests. |
| Canvas Engineer | Own shared target mapping and real renderer integration. Preserve selection across modes, render overlays and target coverage. No independent selection store. |
| AI Engineer | Own provider schemas/prompts, contextual spec edits, generation and expansion proposals, request lifecycle. Validate all outputs, reject stale responses. |
| Expansion Engineer | Own Add page/Add feature sheets, impact review, task queue and command adapters. Coordinate domain transaction ownership with Guardian; no duplicate blueprint state. |
| Governance Engineer | Own reconciliation impact, rule inheritance, approval scope and deterministic validation. Preserve existing decisions and exceptions. |
| Design Director | Review actual screenshots at 1440, 1280 and narrow width. Critique selection clarity, empty skeleton readability, hierarchy, density, editing discoverability and expansion flow. Report exact fixes; no generic praise. |
| QA / Performance | Own end-to-end fixtures, keyboard/accessibility, persistence and stale/concurrent request tests; profile large page maps and drag. Report reproducible failures. |

Every delegation includes owned paths, forbidden paths, dependencies, acceptance tests, screenshot states and expected output. Agent returns changed files, tests/results, screenshots and blockers. Orchestrator integrates, runs tests, requests critique, fixes and reruns. No completion based on compilation alone. Use shadcn/Radix primitives styled by Paper / Ink, Lucide icons, Motion only for subtle transitions and reduced-motion support, dnd-kit for sortable structural editing. No ornamental cards, fake controls or duplicate editors.

### Additional delegation requirements

Canvas Engineer owns mixed projection, renderer overlays and viewport/selection continuity; Blueprint Engineer owns structural layout controls and keyboard drag parity. Agree on one typed layout and target contract before either edits shared files. Discovery and AI Engineers jointly implement contextual readiness and scoped question persistence. Design Director must review mixed pages with both accepted and empty sections, contextual toolbar placement, narrow viewport and product overview; reject duplicated editors or hidden targets. Architecture Guardian and Governance Engineer design linked pattern contracts only after P0 gates; assign a dedicated Pattern Engineer if needed, with isolated ownership and migration tests. QA verifies approval counts as well as correctness: a safe manual move needs zero confirmation dialogs, a local candidate needs one explicit acceptance.

## 12. Implementation sequence and release gates

1. Baseline audit: run available tests/typecheck, inspect actual command handlers and persistence; record failures. Fix project routing/load and provider injection blockers from design_plan.md.
2. Domain contracts: blueprint, draft readiness, stable identity, migration, target mapping, reconciliation and expansion transactions. Test old documents before UI work.
3. Discovery + product overview: real adaptive questions, editable facts, page map, manual path and resume.
4. Unified canvas (P0): blank/partial/generated skeleton, Mixed/Skeleton/Design projections, insert/reorder/move/edit/remove, supported spatial layouts, contextual actions, keyboard parity, undo and trace mapping. Render actual screenshots and review.
5. Progressive design (P0): real target selection, contextual questions, stage capability mapping, in-place candidate review, approval policy and stale protection.
6. Expansion: Add page, Add feature, editable impact diff, atomic approval, task queue, inherited rules and reconciliation.
7. Product gallery (P1): derived coverage, real previews, search and feature grouping.
8. Integration and polish: accessibility, responsive docks, performance, recovery and full journey tests. No fake unsupported features.

9. Reusable patterns and advanced nesting (P2): only after core release gates pass; separate migration, propagation and responsiveness gates. Do not block the core release on these extensions.

## 13. Acceptance scenarios (mandatory)

- Detailed initial description yields useful blueprint without redundant questions; vague brief asks a consequential question; delegated tone/pages do not block; provider error never reports ready falsely.
- Create blank page and blank section; add placeholders; reorder sections; move element across legal sections; keyboard equivalent; invalid header/footer drop rejected without mutation; undo restores structure and IDs.
- Edit purpose and draft copy inline; add/remove required elements; save/reload retains spec revision. Approving a spec does not approve a visual candidate.
- Select Invoice table in skeleton, switch to Design, see matching target or explicit not-designed state. Generate for that section, switch to another page while running, result remains attached to original target. Cancel and stale responses cannot overwrite newer edits.
- Generate one section while other sections remain empty; compare alternatives; approve one; existing rules enforced; no unrelated changes.
- Move a designed section and preserve element IDs and visual decisions; add new requirement and see targeted Needs update; remove generated section only after explicit impact review; reject leaves design intact.
- Open existing project, add Billing page without repeating onboarding; inherit global typography/color; preserve page exceptions; reload and see same project.
- Add recurring invoices feature spanning multiple pages; edit proposed changes, exclude independent optional page, approve atomically, design affected targets only. Simulate stale page revision and transaction failure; no partial application.
- Add feature manually offline; resume expansion draft after reload; cancel leaves canonical state unchanged.
- Large fixture: 30 pages, multiple features and hundreds of placeholders (within actual bounds); search, selection and drag remain responsive; profile and report baseline vs result, do not invent performance numbers.
- Screenshots: discovery question, product overview, empty skeleton, selected element, drag insertion, mixed coverage, candidate review, add page, multi-page feature diff, stale conflict, narrow layout. Design Director checks visible target at all times, no clipped controls, readable placeholders, clear primary action and no fake data.

Additional P0 acceptance scenarios:

- Open a partially designed page in Mixed: accepted header and empty table coexist; select table, design it, accept once and see only that target change. Switch projections and preserve selection, scroll anchor and viewport. Reload and verify accepted content and remaining placeholders.
- Reorder an accepted section using pointer and keyboard without confirmation; preserve IDs, decisions and undo. Change supported column proportions and verify responsive rendering; reject illegal drop or cycle without mutation.
- Select an empty node and invoke Design from contextual toolbar; Build receives exact target. Ask one consequential question inline, persist its scoped answer, and reuse it later without repetition. Switching page during question or generation never retargets the request.
- Manual edits require no unnecessary confirmation; global change and destructive deletion show impact; rejecting a proposal changes nothing.
- P1 gallery: counts match actual coverage; search/filter 30 pages, open target, update one page and invalidate only its thumbnail.
- P2 only if shipped: promote a pattern, insert linked instance, review shared update, preserve local override, detach and undo; reject stale or invalid propagation atomically. Verify nested layout depth/cycle constraints if shipped.

Definition of done: actual end-to-end flow works using real store/commands and configured provider or explicitly labeled test fixture; tests pass or blockers documented; screenshots reviewed and corrections verified; no silent data loss, fake AI or unapproved design mutation. Existing design_plan.md remains visual authority; this file is UX authority including navigation, mixed canvas, approval policy and phased scope. P0 and P1 are core release scope; P2 is separately gated and must not be represented as implemented until verified. Do not claim full implementation until runtime verification.
