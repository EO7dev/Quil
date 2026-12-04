# Quil Design Constitution

**Stage:** 6 — Design Principles Architect  
**Status:** Current, regenerated 2026-12-03; **visual direction reconciled 2026-12-04 (IMP-001)** — Deep Obsidian is the active direction  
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

## 3. Visual constitution: Deep Obsidian

> **History (marked superseded):** this section originally specified Paper / Ink light-first with dark mode deferred. That rule is **superseded** (DEC-001 revised, DEC-013, DEC-018 approved, IMP-001, 2026-12-04): launch is **dark-only Deep Obsidian**. The former Paper/Ink palette values are withdrawn; Dark Technical Studio (2026-12-03 planning direction) is likewise superseded.

- Dark-first professional workspace: near-black shell, restrained slate surfaces, one quiet periwinkle accent; the light artboard (`--canvas-paper`) is the one light surface and the visual hero. No light-mode switcher is exposed until light mode exists (a light reserve structure is documented but not implemented).
- Palette anchors (immutable, DEC-002): shell `#090B0F`, surface `#141820`, elevated `#202733`, accent `#8BA7FF`. The full derived semantic token table (TOK-001 … TOK-021, contrast-validated WCAG 2.2 AA) is the single source of truth in `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md` §5.1 — do not duplicate or extend it here. Anchors are not permission to invent extra colours; the accent is `#8BA7FF`, never violet or another blue.
- Theme architecture (DEC-018): CSS custom properties are the authoritative token source; semantic token names everywhere; root theme attribute `data-theme="quil-dark"`; components consume semantic tokens; no complex theme engine.
- Typography (DEC-003): Inter for interface text, headings, labels, controls; IBM Plex Mono reserved for IDs, dimensions, code, and technical labels — never ordinary interface content. App text 13/20; secondary 12/18; headings 14/20 medium; page title 24/32 semibold; landing headline 52/56 desktop and 36/42 mobile.
- Spacing scale: 4px-based compact rhythm — 4, 8, 12, 16, 20, 24, 32, 48px. Panel padding 16px; standard input/control height 32px; primary action buttons and panel headers 36px; compact toolbar icons 28×28px; standard icon buttons 32×32px; desktop minimum hit area 28×28px; mobile/touch targets 44×44px (44px survives only as the touch-target rule).
- Radii: controls 6px, dialogs 8px, artboard 4px. Borders 1px. Shadows only for floating menus/dialogs and artboard, restrained.
- Motion (DEC-014): dock transitions 160ms ease-out; popovers 120ms; selection feedback 100ms; dialog 200ms. `prefers-reduced-motion` support is mandatory.
- Lucide icons only (FND-ICON), consistent stroke weights and sizing. Components build on shadcn/ui customized to Quil's Deep Obsidian design system (FND-COMP), never the default shadcn appearance. No gradients, glass, neon, ornamental cards, emoji icons, giant headings, gratuitous shadows, or mixed Unicode glyph iconography.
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
| Medium | Token lint excludes app/pages; raw values and variants are present | Extend enforcement to actual UI surface paths and align primitives to Deep Obsidian |
| Medium | Stage 5 reports colour-only coverage and some no-op controls | Replace with text/state semantics and real actions |

The stage 5 graph reports 94 nodes, 111 edges, and 43 mapped source violations. These counts describe the audit snapshot, not the current code after future edits.

## 9. Conflict resolutions

- Legacy violet and mechanical-button rules are superseded by the approved visual direction.
- Paper / Ink light-first is itself superseded (2026-12-04, IMP-001): the active direction is Deep Obsidian, dark-only at launch (DEC-001 revised, DEC-013, DEC-018 approved). Dark Technical Studio (2026-12-03 planning direction) is superseded as well.
- Legacy left-AI/right-design layout is superseded by left project navigation and right contextual Build/Inspect.
- The canonical document's final OpenCode prompt contains a stale reference to `design_plan.md`; the active authority is `design_plan (2).md`. Stage 7 corrects the prompt reference.
- Stage 3 Markdown is used for behavioral findings because its JSON companion is malformed. Repair that upstream artifact before JSON-only orchestration.

## 10. Implementation priority

1. Correctness/data integrity: project identity load, no demo fallback, read-only command gate, persistence recovery, provider injection.
2. Functional shell/controller: single workspace controller, real renderer, reuse tested editor behavior, left navigation/right contextual dock.
3. Design system/accessibility: Deep Obsidian tokens, responsive layout, focus/keyboard/ARIA, overlays, reduced motion.
4. Product flow/governance: Landing, Projects, discovery, blueprint, proposal preview, deterministic approval, rules and inheritance.
5. Verification: golden lifecycle, screenshot matrix, accessibility, typecheck, lint, tests, benchmark.

**This constitution is a target contract, not an implementation-complete declaration.**
