# Product

> **Visual and interaction authority:** [`design_plan (2).md`](./design_plan%20(2).md) and the approved design-system documentation under [`.zcode/design-system/`](./.zcode/design-system/00-MASTER-IMPLEMENTATION-PLAN.md) are canonical. This document governs product identity and strategic direction; it does not override visual, interaction, or implementation decisions.
> **Positioning reconciled 2026-12-04:** the earlier framing of Quil as a "guided design workspace for websites" with a "Zero Design Drift" anti-regression promise is superseded by the lifecycle positioning below. The decision mechanics described in [Operating context](#operating-context) are unchanged.

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Founders and small teams building digital products — including technical developers who want great, consistent UI for their product but are not professional designers and are wary of AI design slop.

## Product identity

Quil is an **AI-powered product design environment** that helps people build digital products and evolve their design as those products grow. Users make design decisions progressively; every approved decision is stored as a scoped constraint and applied deterministically to later generation and editing. Nothing becomes part of the design system just because AI generated it; it becomes canonical only after the user approves it.

Quil is not simply:

- A website builder.
- A prompt-to-UI generator.
- A static design-system documentation tool.
- An unrestricted AI code generator.

## Core positioning

Quil helps founders and teams move from their initial product idea to a mature, evolving product experience. The product should remain useful throughout the product lifecycle — from the first screen to a complex, growing product — rather than only at the initial-generation moment.

**Product promise:** Quil helps users build products, evolve their interfaces, and scale their design as their products grow.

## Customer journey (long-term product direction)

The four stages below describe the direction the product is growing toward. They are **not** a claim that every capability is already implemented; current implemented capabilities are listed under [Current state](#current-state), and deferred functionality is tracked in the decision register (`.zcode/design-system/DECISION-AND-RISK-REGISTER.md` §5).

**Stage 1 — Start with an idea.** Help users translate an idea into a structured product experience: understand product intent, identify the necessary screens and workflows, establish a design direction, and create an initial product foundation.

**Stage 2 — Build with intention.** Help users create coherent interfaces using deliberate design decisions, reusable components, structured page specifications, and meaningful interactions. Every screen should feel like part of the same product.

**Stage 3 — Evolve with users.** Help users extend existing products with new screens, features, and workflows. New work should build on the existing product — its approved decisions, design language, and structure — rather than treating every generation as an unrelated design task.

**Stage 4 — Scale without losing coherence.** As products become more complex, help preserve their design language, interaction patterns, and approved decisions. Design governance should let products evolve deliberately without letting their interfaces become fragmented.

## Product principles

1. **Product lifecycle thinking.** The product serves users from the first idea through a maturing, growing product — not only the first generation.
2. **Coherent UI across screens.** Every screen should read as part of the same product.
3. **User control over design decisions.** The user approves what becomes canonical; AI output is a proposal, never a silent change.
4. **Structured and intentional generation.** Generation works against explicit structure (page specifications, scoped decisions) — not free-form output.
5. **Reusable design foundations.** Approved decisions, tokens, and components are the material later work builds on.
6. **Design governance that can mature with the product.** Scope, precedence, and decision records make design intent enforceable as complexity grows.
7. **Extensibility without premature complexity.** The architecture supports growth without building speculative infrastructure ahead of need.

## Positioning language

**Strategic direction, not mandatory marketing copy:**

> "From your first idea to everything your product becomes."

The product promise above is the message umbrella. Avoid positioning Quil exclusively around preventing design drift, and avoid positioning it exclusively around generating websites. Market messaging artifacts (`positioning.md`, `sales_copy (1).md`) apply this strategy and must be re-reviewed against it before publication.

## Operating context

Browser-based design workspace. Users approve scoped design constraints that are then applied deterministically to generation and editing across the product. Decisions are scoped (instance, page, global) with deterministic precedence (preview overlay > instance > page > global > component default). Same-scope conflicts resolve by a documented total order, never insertion order. Resolved design is derived from the document and the decisions; it is never stored as a second mutable copy. The engineering invariants that implement this context are defined in [`AGENTS.md`](./AGENTS.md) and remain binding.

## Current state

Implemented today (verify against the source of truth in `src/**` and the stage reports):

- Intake flow that turns an idea into a structured project (pages, sections, elements) — Stage 1 foundations.
- Design decision lifecycle (proposed → approved → rejected/superseded) with deterministic scope resolution.
- Design workspace with canvas, inspector, generation panel, and preview overlay — Stage 2 foundations.
- Targeted generation (variants for supported targets) with explicit user review and approval.
- Persistence of document, decisions (including superseded), asset references, and history metadata.

Strategic future directions (documented, **not** implementation tasks — see [Implementation scope boundary](#implementation-scope-boundary)): deeper Stage 3 evolution support (extending existing products with new screens and workflows beyond today's targeted generation) and Stage 4 governance as products scale.

## Implementation scope boundary

The following are strategic future directions, **not** current implementation tasks. This boundary was set explicitly by the user on 2026-12-04 and is recorded in the decision register (DEF-017, DEF-018):

- **Custom component library / registry** — a curated Quil component registry built on foundations such as shadcn/ui, Radix UI, and Lucide React. No registry, component metadata schema, component-generation infrastructure, component packages, design pattern libraries, or composition engines are to be built.
- **Design skills system** — reusable, modular design skills. No skill discovery engine, skill loading/execution infrastructure, registries, versioning systems, marketplaces, or new AI orchestration pipelines are to be built.
- Also out of scope: enterprise governance systems, team collaboration infrastructure, design-system marketplace functionality, custom code-generation frameworks, full-stack application-building capabilities, and GitHub-style workflows. No architectural changes are made solely to accommodate speculative future features.

The existing UI foundation and approved implementation specifications remain the source of truth for the upcoming UI implementation.

## Next milestone: actual UI implementation

The next development milestone is the **actual UI implementation** of the already approved specifications. The authoritative implementation inputs are:

- `.zcode/design-system/00-MASTER-IMPLEMENTATION-PLAN.md`
- `.zcode/design-system/06-IMPLEMENTATION-HANDOFF.md`
- `.zcode/workspace/WORKSPACE_SPEC.md` (and its JSON twin)
- `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md`
- `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md`
- The approved decisions and architectural constraints in the decision register and `AGENTS.md`.

The implementation uses the existing approved direction — Deep Obsidian visual system, Inter + IBM Plex Mono typography, customized shadcn/Radix foundations already in the project, Lucide React, semantic CSS variables, approved compact control dimensions, approved motion timings, and the existing workspace architecture and interaction model. The workspace is **not** redesigned; no alternative UI architecture is introduced. Documentation conflicts are resolved through the existing decision-authority process (`DECISION-AND-RISK-REGISTER.md`), never by silently overriding approved decisions.

## Capabilities and constraints

- Keep Supabase authentication with BYOK keys (session-only storage per DEC-010) and a fake provider for tests (no real network calls in the test suite).
- Deep Obsidian visual system, dark-only launch (DEC-001 revised, DEC-013, DEC-018), per the approved token table in `.zcode/design-system/01-VISUAL-CONSTITUTION-PLAN.md`.
- WCAG 2.2 AA: keyboard operable, visible focus, no colour-only state, aria-live for async status, reduced motion respected.
- Bounded IDs for elements, decisions, assets, candidates, and commands.
- `core/` is pure (no React, DOM, network, or AI-provider imports) and runs in Node tests.
- Write-behind persistence; atomic saves of document, decisions (including superseded ones), asset references, and history metadata.
- Unavailable controls are hidden (DEC-005); simulated domain behaviour is prohibited (DEC-006).

## Brand commitments

Name: Quil. Deep Obsidian dark visual system with the single accent `#8BA7FF` reserved for approved decisions, selection, and focus. No second accent, no gradients on chrome, no glassmorphism, no neon, no decorative treatments.

## Evidence on hand

- `AGENTS.md` — architecture, module boundaries, perf contract, defensive coding standard, UI contract.
- `.zcode/design-system/` — six-stage implementation blueprint, Deep Obsidian token system, decision register, traceability matrix, implementation handoff.
- `.zcode/workspace/` — workspace specification (canonical-conforming), implementation sequence, state contract, component mapping.
- `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md` — conforming implementation contract.
- `src/ui/tokens.css` — existing design tokens (to be migrated to the approved Deep Obsidian sheet in IMP-002).
- `src/core/` — command bus, decisions, generation, fixtures (tsc clean, tests passing).
- `src/app/` — workspace shell, renderer, inspector, scope picker, generation panel, preview overlay, store.
- `package.json` — React 19, TypeScript, Vite, zod, immer, dexie, react-router-dom, culori, lucide-react, framer-motion, Radix primitives, react-resizable-panels, cmdk; Supabase auth.

## Accessibility & inclusion

WCAG 2.2 AA: keyboard operable, visible focus, no colour-only state, aria-live for async status, reduced motion respected.
