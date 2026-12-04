# Quil Design Plan — Compiled Implementation Specification

**Stage:** 7 — Design Plan Compiler  
**Status:** Regenerated; ready for implementation after upstream JSON integrity repair  
**Visual authority:** `design_plan (2).md`  
**Engineering authority:** `AGENTS.md`

## 1. Product outcome

**Positioning:** “Design a product that grows with you.”  
**Supporting promise:** “Build, refine and evolve your interface without losing its design intent.”

Quil serves founders and product builders starting a web product. It helps them produce a coherent multi-page design and preserve approved design intent as they add pages and change shared rules. It is not positioned as a production full-stack app builder or universal code importer.

Golden path: describe product → answer useful discovery questions → review blueprint → generate first page → compare alternatives → explicitly approve → add a second page inheriting decisions → change a shared rule and inspect affected pages.

## 2. Design system

### Deep Obsidian palette (supersedes the former Paper / Ink table)

The visual direction is **Deep Obsidian** (DEC-001 revised, approved 2026-12-04, IMP-001): dark-only at launch. Palette anchors: Shell `#090B0F`, Surface `#141820`, Elevated `#202733`, Accent `#8BA7FF`. The complete, contrast-validated token table (TOK-001 … TOK-021) is **not duplicated here** — its single source of truth is §5.1 of `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md`. The Paper/Ink light-first table that previously stood in this section is superseded (history: Paper/Ink → Dark Technical Studio (2026-12-03 planning direction — SUPERSEDED) → Deep Obsidian).

Use Inter for interface text; IBM Plex Mono only for IDs, dimensions, and code (DEC-003). Typography, spacing, geometry, iconography and motion follow `.zcode/plans/design-constitution-report.md` and the exact values in `design_plan (2).md` §§3–6. Implement semantic CSS variables as the single source of truth; generated page styles must not inherit Quil chrome.

## 3. Workspace architecture

The workspace has three regions and three center modes:

- **Left:** Pages, Layers, Rules.
- **Center:** Blueprint, Design canvas, Review.
- **Right:** contextual Build and Inspect tabs.
- **Header:** project menu, mode switch, actual save state, undo/redo, preview.

At 1440×900 target 52px header + 48px activity strip + 272px left + 788px flexible canvas + 332px right. Use separators, 40px canvas breathing room, independent scrolling, `minmax(0,1fr)`, `min-height:0`, and `100dvh`. At 1280 collapse inspector by default; below 1100 show one dock at a time; below 768 use sheet-based editing and do not promise desktop precision.

One workspace controller owns active page, selection, mode, dock visibility, zoom, tool, candidate preview, and request state. Keep transient gestures outside project state. Reuse the existing editor behavior rather than creating a second independent editor.

## 4. Screen requirements

| Screen | Required behavior | Required states |
|---|---|---|
| Landing `/` | Slim header, 44/56 hero split, authentic workspace fixture, three steps, shared-rule example; no fabricated proof | desktop, mobile |
| Projects `/projects` | Search, create, compact real project list, open action; delete only if supported | loading, empty, populated, no-results, error/retry |
| Discovery `/new` | One useful question per turn, schema-bound choices, custom answer, skip optional, back/edit, confirmed vs inferred facts | initial, question, loading, error, cancelled, complete |
| Blueprint | Page list, purpose/section/element editing, assumptions, draft/approved status, per-page approval | empty, draft, editing, approved, invalid, error, stale |
| Design | Real renderer, page/layer navigation, coordinate-consistent selection, zoom/pan, Build/Inspect, supported inspector properties | empty, populated, selected, editing, preview, error, read-only |
| Review | Compare with baseline, preview-only selection, validation, explicit scope sheet, deterministic impact and stale handling | no-candidates, comparison, scope, stale, approved, rejected |
| Rules | Searchable property/value/scope/source/impact table; effective precedence and overrides | empty, list, filtered, detail, conflict, preview |
| Settings/recovery | Real provider config, honest connection status, save/recovery state, read-only banner | default, provider-error, save-error, recovering, read-only |

Detailed component behavior is specified in `design_plan (2).md` §§4–7. No visible action may be a no-op. Unsupported export, rename, delete, rule revocation, page generation, or provider test must not be represented as working until a real implementation exists.

## 5. AI and governance lifecycle

Current source evidence supports targeted variant generation and spec skeleton commands. Do not claim general progressive page generation exists. Potential stages (structure/skeleton, layout, component appearance, refinement) may be enabled only after each maps to runtime schema, command, validator, and renderer. If only element variants exist, label the action “Generate alternatives.”

AI output is untrusted proposal data. Validate against exact runtime schemas; never execute arbitrary HTML/CSS/JS. Track target and base revision, bound input/output/retries, cancel where supported, and ignore late responses. Preview must not change project revision. Approval is explicit, scoped, deterministic, atomic, and undoable only where the command supports it. Impact comes from the deterministic resolver, never an AI estimate. Stale proposals cannot be approved without explicit rebase or regeneration.

## 6. Accessibility and motion

Meet WCAG 2.2 AA: keyboard operation, visible focus, no colour-only state, appropriate accessible names, focus trap/restore for dialogs, keyboard menus, tooltip keyboard activation and `aria-describedby`, keyboard-operable canvas elements, polite async announcements, assertive critical errors, and 44px touch targets where applicable. Respect `prefers-reduced-motion`.

Motion is state feedback only: dock 160ms ease-out, popover 120ms, selection 100ms. Tokenize durations/easing. No pointer-following decoration or layout animation on every canvas node. Coalesce gesture changes into one document command on release.

## 7. Implementation phases and ownership

### Phase 0 — Baseline and safety

Preserve the working tree; record baseline typecheck, lint, tests, benchmark and screenshot availability. Repair malformed `.zcode/plans/behaviour-state-report.json` before JSON-only agent orchestration. Record all pre-existing failures.

### Phase 1 — Correctness and domain integration

- Load the requested project ID and construct the store from the loaded project state.
- Show explicit not-found/recovery states; never silently create demo data on failed load.
- Verify read-only leadership before state mutation.
- Inject provider selection; label offline/demo paths honestly.
- Test two-project isolation, retry, save failure, stale revision, tab ownership and route disposal.

### Phase 2 — Tokens, primitives, shell and controller

- Implement Deep Obsidian tokens, type and spacing scales (DEC-001/002/003; token table per `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md` §5.1; resolve the four undefined tokens: `--space-0-5`, `--accent-ink`, `--type-base`, `--space-8`; replace the mechanical pressed-state in `base.css`; retire Button quiet/ghost variants).
- Map installed Radix primitives to the visual system; do not add dependencies without approval.
- Build responsive shell and single controller.
- Reuse the current editor renderer, gestures, zoom, selection and undo/redo.
- Fix overlay focus, keyboard, tooltip, reduced-motion and touch behavior.

### Phase 3 — Landing, Projects, Discovery and Blueprint

Connect real routes/data/provider lifecycle. Implement all loading, empty, error, retry, draft, approved and stale states.

### Phase 4 — Build, Inspect, Review and Rules

Implement targeted proposals, supported inspector properties, preview-only candidate selection, deterministic impact, explicit scope approval, inheritance and conflicts. Do not invent commands.

### Phase 5 — Visual, accessibility and performance hardening

Capture and review 1440×900, 1280×800, 1920×1080, and 390×844. Run keyboard-only, reduced-motion, contrast, integration, typecheck, lint, full tests, and benchmark checks. Profile large fixture, pointer interactions, and resolver.

### Agent ownership

| Agent | Ownership |
|---|---|
| architecture-guardian | Read-only core/store/persistence/routes/provider audit and required tests |
| design-director | Read-only screenshot review against canonical spec |
| shell-engineer | Tokens, primitives, shell, controller contract, responsive layout |
| discovery-engineer | Landing, Projects, discovery, Settings, route links |
| blueprint-engineer | Blueprint UI and spec command adapters |
| canvas-engineer | Renderer, selection, gestures, layers, inspector, toolbar |
| ai-engineer | Provider injection, prompts, generation and proposal lifecycle |
| governance-engineer | Rules, scope preview, review/approval, deterministic impact |
| performance-engineer | Render/resolver profiling and hot-path regressions |
| qa-engineer | Integration/e2e, screenshot, accessibility, regression tests |

Limit active implementation agents to 2–3. Give each explicit file ownership, dependencies, forbidden paths, acceptance tests and screenshot requirements. Reviewers remain read-only unless ownership changes.

## 8. Verification gates

Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run bench`. Record environment and failures; do not fabricate results. Required golden flow: create project A, edit/approve blueprint, instantiate supported skeleton, generate a supported candidate, preview without revision change, approve scope, create page B and verify inheritance/exception, undo/redo, reload A, open B as a separate project, reject stale candidate, test provider failure/cancel and read-only tab.

Visual review dimensions: hierarchy, typography, spacing, alignment, density, consistency, canvas prominence, interaction clarity, accessibility, responsive behavior. Score 0–2 each; target at least 18/20 and no zero. This is a review heuristic, not proof of usability.

## 9. Known blockers and unresolved decisions

1. Stage 3 JSON companion is malformed. Repair before automated JSON-only downstream use.
2. Confirm which progressive generation stages have real schemas/commands/renderer support.
3. Confirm actual support for export, project delete/rename, provider connection test, and rule revocation before exposing controls.
4. The final OpenCode prompt in `design_plan (2).md` referenced `design_plan.md`; the active canonical file is `design_plan (2).md`. This stale reference has been corrected in the canonical document.

**Implementation is not complete by virtue of this plan. Release readiness requires the gates above to pass.**
