# Quil Design Constitution

> **SUPERSEDED in part (2026-12-03):** §4 layout constitution (Build/Inspect right dock; Blueprint and Review centre modes) is superseded by `.zcode/workspace/WORKSPACE_SPEC.json` (canonical workspace specification): left = Project header/Pages/Layers/Rules; centre = workspace header / Generation Stage / Design Canvas / persistent Generation Box; right = tabs Decisions (default) / Page Spec / Inspect. Retained as binding: product principles (§2), visual tokens (§3), motion (§6), accessibility, and capability honesty — visual direction remains subject to explicit product theme approval.

**Stage:** 6 — Design Principles Architect  
**Status:** Current, regenerated 2026-12-03  
**Visual authority:** `design_plan (2).md`  
**Engineering authority:** `AGENTS.md`

## 1. Purpose and authority

This constitution converts the canonical product/interface specification and source-derived stages 1–5 into enforceable design principles. It does not claim that the implementation already conforms. `design_plan (2).md` controls product positioning, visual language, layouts, screen behavior, and motion. `AGENTS.md` continues to control architecture, security, data integrity, persistence, performance, and engineering process. Historical design documents are context only.

**Upstream integrity note:** `.zcode/plans/behaviour-state-report.md` was available and used. Its JSON companion is malformed at line 150, so automated consumers must not treat stage 3 JSON as valid. This stage records that limitation rather than silently pretending the artifact is healthy.

## 2. Product principles

1. **Design intent persists.** Approved choices must carry across generation, page creation, and later edits. Shared rules have explicit scope and inheritance.
2. **Human approval is explicit.** AI output is a proposal. Preview is not approval; rejection does not mutate canonical state; approval is an explicit, validated command.
3. **Quil is a design workspace.** The product promise is coherent multi-page design whose intent survives change, not a full-stack app builder or universal code importer.
4. **The artwork is primary.** The actual rendered page is the visual center. Chrome is restrained and functional. No fake browser screenshots or decorative UI.
5. **Capability honesty.** A visible action must map to a real command, renderer capability, or provider lifecycle. Do not advertise unsupported page generation, export, responsive behavior, or integrations.

## 3. Visual constitution: Paper / Ink

- Light-first professional workspace with warm neutral chrome, near-black ink, restrained cobalt accent. Dark mode is deferred until light mode is complete.
- Semantic palette from `design_plan (2).md` §3: shell `#F7F7F5`, panel `#FFFFFF`, canvas `#E9EBEE`, text `#20242B`, secondary `#5E6673`, border `#DDE0E5`, hover `#F0F2F5`, accent `#2457D6`, accent-soft `#EAF0FF`, danger `#B42318`, success `#18734A`.
- Inter with system fallback. IBM Plex Mono is reserved for IDs, dimensions, and code. App text 13/20; secondary 12/18; headings 14/20 medium; page title 24/32 semibold; landing headline 52/56 desktop and 36/42 mobile.
- Spacing scale: 4, 8, 12, 16, 20, 24, 32, 48px. Panel padding 16px; rows 32–36px; inputs 36px; primary buttons 36–40px; toolbar hit areas 32–36px and touch targets 44px.
- Radii: controls 6px, dialogs 8px, artboard 4px. Borders 1px. Shadows only for floating menus/dialogs and artboard, restrained.
- Lucide icons only, consistent 1.75–2 stroke. No gradients, glass, neon, ornamental cards, emoji icons, giant headings, gratuitous shadows, or mixed Unicode glyph iconography.
- All chrome values come from semantic tokens. Generated page styles must not inherit Quil chrome styles.

## 4. Layout constitution

At 1440×900 the target composition is a 52px header, 48px activity strip, 272px left navigation, flexible 788px canvas, and 332px right contextual dock. Regions meet at separators rather than gutters; canvas gets 40px inner breathing room and independent scrolling. At 1280px collapse the inspector by default. Below 1100px show one dock at a time as an overlay. Below 768px use sheets for editing and support browsing, blueprint, and review without claiming precision desktop editing. Use `minmax(0,1fr)`, `min-height:0`, and `100dvh`; no horizontal chrome overflow.

Left navigation owns Pages, Layers, and Rules. Right dock owns Build and Inspect. Blueprint and Review occupy the center. The active page and valid selection persist across modes. Selecting a node must not unexpectedly switch tabs while the user is typing.

## 5. Interaction and state constitution

- One workspace controller owns active page, selected node, mode, dock visibility, zoom, tool, candidate preview, and request state. Transient interaction state is not project state.
- Structured project state is the source of truth. Canvas is a view. All document writes pass through the typed command bus and preserve IDs, base revision, command ID, validation, atomic batches, undo/redo, and deterministic resolution.
- AI responses are untrusted. Validate against runtime schemas, bound inputs/retries, cancel supported requests, ignore late responses, and never execute arbitrary HTML/JS.
- Candidate selection previews only. Approval scope is explicit and impact is calculated by the deterministic resolver, not AI. Stale candidates cannot be approved without explicit rebase/regeneration.
- Every visible control has a working action. If a command or capability does not exist, omit the control or show a truthful unavailable state.
- Dialogs trap and restore focus; menus are keyboard accessible; Escape closes/cancels; async state is announced politely and critical errors assertively. No state may be communicated by colour alone.
- Preserve read-only leadership, save status, retry/recovery, stale revision, and secret-handling contracts. Never create demo data as a fallback for failed user data.

## 6. Motion constitution

Motion communicates state, not decoration. Dock transitions: 160ms ease-out; popovers: 120ms; selection feedback: 100ms. Durations/easing are tokenized. Respect `prefers-reduced-motion`. Do not layout-animate every canvas node or animate pointer movement. Keep drag/resize ephemeral and commit one coalesced command on release.

## 7. Architecture and performance invariants

1. Preserve `core/`, `modules/`, `persistence/`, `app/`, and `ui/` boundaries; `core/` stays pure.
2. UI chrome must not trigger canvas-wide re-renders. Stage 5 reports 12 store-subscribing components reading full `ProjectState`; narrow subscriptions/selectors are a priority.
3. Avoid persistence/network work on pointer hot paths. Use incremental resolution and existing dependency indexes where available.
4. Provider secrets never enter project documents, logs, screenshots, or prompts.
5. No schema expansion without migration and adversarial tests.

## 8. Source-derived risk register

| Priority | Evidence from stages 1–5 | Design consequence |
|---|---|---|
| Critical | Workspace project loading/fallback behavior identified in canonical source audit | Fix identity-preserving load and explicit not-found/recovery before visual polish |
| Critical | Existing editor behavior and new workspace composition risk duplication | Reuse/extract the tested editor controller; do not maintain two editors |
| Critical | 12 components subscribe to full project state | Narrow selectors and isolate canvas from chrome updates |
| High | Undefined token references: `--space-0-5`, `--accent-ink`, `--space-8`, `--type-base` | Remove or define only where canonical design needs them; no speculative token aliases |
| High | Popover/Tooltip lack complete focus, keyboard, and overlay behavior | Use accessible Radix primitives where installed, or implement/test equivalent behavior |
| High | Dead/unconnected SitemapBoard, QuestionCard, ScopePicker; unused primitives | Do not surface them without an explicit product need and integration |
| High | Async boundaries lack comprehensive cancellation/timeouts | Add bounded async lifecycle and stale-response protection |
| Medium | Token lint excludes app/pages; raw values and variants are present | Extend enforcement to actual UI surface paths and align primitives to Paper/Ink |
| Medium | Stage 5 reports colour-only coverage and some no-op controls | Replace with text/state semantics and real actions |

The stage 5 graph reports 94 nodes, 111 edges, and 43 mapped source violations. These counts describe the audit snapshot, not the current code after future edits.

## 9. Conflict resolutions

- Legacy dark-only, violet, and mechanical-button rules are superseded by Paper / Ink.
- Legacy left-AI/right-design layout is superseded by left project navigation and right contextual Build/Inspect.
- The canonical document's final OpenCode prompt contains a stale reference to `design_plan.md`; the active authority is `design_plan (2).md`. Stage 7 corrects the prompt reference.
- Stage 3 Markdown is used for behavioral findings because its JSON companion is malformed. Repair that upstream artifact before JSON-only orchestration.

## 10. Implementation priority

1. Correctness/data integrity: project identity load, no demo fallback, read-only command gate, persistence recovery, provider injection.
2. Functional shell/controller: single workspace controller, real renderer, reuse tested editor behavior, left navigation/right contextual dock.
3. Design system/accessibility: Paper/Ink tokens, responsive layout, focus/keyboard/ARIA, overlays, reduced motion.
4. Product flow/governance: Landing, Projects, discovery, blueprint, proposal preview, deterministic approval, rules and inheritance.
5. Verification: golden lifecycle, screenshot matrix, accessibility, typecheck, lint, tests, benchmark.

**This constitution is a target contract, not an implementation-complete declaration.**
