# Quil — positioning strategy

**Status:** Pre-launch positioning hypothesis. Product claims are conditional on MVP acceptance. No customer research or competitive benchmark has yet validated this strategy.
**Positioning reconciled 2026-12-04:** Quil's strategic framing is now an **AI-powered product design environment** supporting the whole product lifecycle (see `PRODUCT.md`). The narrower "founders building multi-page web software" framing below is retained as the beachhead entry point — an entry wedge into the lifecycle direction, not the product's boundary. Strategic positioning language: "From your first idea to everything your product becomes."

## 1. Strategic choice

Quil is an AI-powered product design environment that helps founders and teams move from their initial product idea to a mature, evolving product experience: they build their initial product interfaces, extend existing products with new screens, features and workflows, and scale their design without losing coherence. Its distinctive promise is continuity: the design decisions you make today should still govern the pages you create tomorrow — and the product should remain useful throughout the product lifecycle, not only at first generation.

**Primary positioning:** Build products, not disconnected screens.

**Supporting promise:** Design your software with AI, stay in control of your decisions, and keep new pages consistent as your product grows.

**Strategic direction line:** From your first idea to everything your product becomes.

**Category:** AI product design workspace. Use familiar category language first; introduce design governance as the mechanism, not as a category customers must learn.

**Technical shorthand:** TypeScript for design. Like typed software, Quil aims to make constraints explicit and enforceable rather than relying on repeated instructions. This is an analogy, not a claim of formal type safety for arbitrary designs or code.

## 2. Beachhead customer

Technical solo founders and teams of roughly 1–5 building a new multi-page SaaS or business web application without a dedicated product designer. Prefer founders who have already experienced inconsistent AI-generated interfaces on a previous project and are starting another one now.

| Dimension | Qualification |
|---|---|
| Trigger | Starting a new product or major greenfield initiative |
| Pain | Repeated style prompts, inconsistent pages, rework when adding features |
| Workflow | Uses AI coding or UI generation tools; can implement software independently |
| Product | Several related screens, with more expected over time |
| Buyer | Founder or technical lead who can adopt a tool directly |
| Exclusion | Needs external project import, full-stack generation, mature team collaboration or unrestricted design tooling immediately |

Start with simple application layouts the renderer actually supports. Invoicing, lightweight CRM and business dashboards are candidate use cases, not promises of comprehensive UI coverage. Avoid one-off landing-page buyers as the primary audience: they have less opportunity to experience persistent design intent.

## 3. Job to be done

When I am starting a software product and need to design several related screens, help me turn my idea into an editable structure, make design choices once, and carry those choices forward so I can add features without repeatedly explaining or repairing the same design.

Functional job: design and extend a coherent interface. Emotional job: feel confident that a new AI generation will not undo previous work. Economic job: reduce repeated design effort so more time can go toward shipping software. The economic benefit remains a hypothesis until measured.

## 4. Positioning statement

For technical founders building new multi-page web products without a dedicated designer, Quil is an AI product design workspace that helps them design progressively and preserve their decisions as their product grows. Unlike workflows that depend on repeatedly prompting for consistent screens, Quil combines editable page skeletons, targeted AI alternatives and persistent scoped design rules in one workspace.

## 5. Messaging hierarchy

| Layer | Message |
|---|---|
| Outcome | Build products, not disconnected screens. |
| Immediate benefit | Turn your idea into an editable page structure and design it with AI. |
| Control | Choose what AI works on and accept the design you prefer. |
| Continuity | Carry approved design rules into new pages. |
| Mechanism | Explicit global, page and instance decisions, resolved by the design engine. |
| Technical analogy | TypeScript for design. |

Lead with the outcome. Demonstrate the mechanism visually. Avoid opening with schema, governance, constraint resolution or specification terminology. Use “page structure” or “editable skeleton” in customer copy; use “specification” when explaining technical details.

## 6. Differentiation and alternatives

These are workflow comparisons, not verified claims about specific competitors or their current features.

| Alternative | Why customers choose it | Quil's proposed distinction |
|---|---|---|
| Prompt-to-UI generators | Fast first drafts | Explicit structure, scoped generation and persistent decisions |
| AI coding agents | Direct implementation | Dedicated visual decision-making before or alongside implementation |
| Traditional design editors | Precision and mature design workflows | Guided discovery and AI-assisted progressive design |
| Manual design systems | Consistency and reuse | Accessible rule-setting within the generation workflow |
| Hiring a designer | Expertise and judgment | Self-service assistance for founders who lack dedicated design resources |

Do not claim other tools cannot maintain consistency. Quil must prove that its particular workflow makes continuity easier and more reliable for the target user.

## 7. Proof architecture

Show, do not merely assert, the following sequence using a real supported project:

1. Describe an invoicing app; review the proposed pages.
2. Rearrange an empty page skeleton and generate a selected section.
3. Compare alternatives and accept one.
4. Apply a shared button or typography rule.
5. Add an unplanned page and show the inherited rule.
6. Change the shared rule and show matching existing elements update.
7. Create a local exception and show other pages remain unchanged.
8. Reopen the project and show decisions persist.

Use actual screenshots and recordings only after these behaviors pass the MVP tests. Label conceptual mockups as concepts. No fabricated testimonials, performance figures, user counts or claims of guaranteed consistency.

## 8. Objections and boundaries

- **Is it an app builder?** No. The MVP designs interfaces, not production business logic, databases or deployed applications.
- **Can I bring my existing codebase?** Not in the initial release. Start a native Quil project; return to it and expand it later.
- **Will it force every page to look identical?** The intended rule model supports project-wide defaults and local exceptions.
- **Will I need to plan everything upfront?** No. Discovery asks consequential questions, then the structure can evolve.
- **How do I implement the design?** Design-to-code handoff is an adoption risk. Do not promise exports, integrations or code generation unless verified. Test whether a minimal structured handoff is necessary before widening scope.
- **Does it replace a designer?** No. It helps users make and retain design decisions; it does not guarantee professional outcomes.

## 9. Acquisition and validation

Recruit 5–10 design partners through indie-founder communities, AI coding communities and direct outreach to people actively building multi-page products. Ask about the last project, actual rework, repeated prompts, current workflow and upcoming project. Avoid leading questions about whether Quil sounds useful.

Observe first-page and subsequent-page design of comparable complexity. Measure repeated instructions, time to accepted design, unintended changes, rule comprehension, successful expansion and voluntary return. Ask what would prevent them from using Quil in their real development workflow. Seek paid commitments only when the value and terms are clear.

Test three messaging angles: (A) consistency as products grow, (B) stop repeating design instructions, (C) control over AI-generated design. Use the same demo and audience; compare qualified replies and completed pilot sessions, not just clicks. Small samples are directional.

Pricing is unvalidated. A $15/month founding offer and $25–29/month individual plan are possible experiments, subject to inference costs, willingness to pay and actual delivered functionality. Do not publish pricing as a commitment yet.

## 10. Voice and document authority

Clear, calm, specific, technically credible. Prefer short sentences and concrete demonstrations. Avoid “revolutionary,” “pixel-perfect,” “10x,” “never breaks,” and “build anything.” Visual identity follows the approved design authorities — `design_plan (2).md` and the `.zcode/design-system/` documentation (Deep Obsidian; the Paper / Ink visual identity referenced in earlier documents is superseded). The original line “Design a product that grows with you” remains a valid supporting brand line.

This document governs market messaging, not implementation scope. MVP_distill_plan.md governs what ships; UX_redesign.md Revision 2 governs retained interactions; `design_plan (2).md` and the `.zcode/design-system/` authorities govern visual quality; `PRODUCT.md` governs product identity and strategic direction. sales_copy.md applies this strategy. The narrower MVP overrides broader roadmap claims: lifecycle positioning is strategic direction — do not present future capabilities (Stage 3/4 evolution and governance, component registry, skills system) as implemented. Review messaging against verified release behavior before publication.
