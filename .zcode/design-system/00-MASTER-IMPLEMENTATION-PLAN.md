# Quil — Master Implementation Plan (Design System and UI)

**Planning stage deliverable** · **Date:** 2026-12-03 · **Reconciled:** 2026-12-04 (Deep Obsidian authority reconciliation, IMP-001 — see `AUTHORITY-RECONCILIATION-REPORT.md`; product positioning reconciled 2026-12-04 — `PRODUCT.md`, next milestone is the actual UI implementation of these specifications, see `06-IMPLEMENTATION-HANDOFF.md` §8) · **Status:** documentation reconciliation complete; implementation `NOT_STARTED`
**Planning directory:** `.zcode/design-system/` — this file is the entry point; stages 01–06, the traceability matrix, the decision register, and the validation report live beside it.

---

## 0. Purpose

This plan translates the authoritative Quil design research into an implementation blueprint that coding agents can execute **without reinterpreting the original research**. It defines what to build, why, where, on what dependency, what must be preserved, how success is verified, and how failures are isolated and debugged. It authorizes **planning only** — no implementation, no source changes, no dependency changes (§10 of the planning mandate).

The plan is one coherent dependency chain of six stages:

```
Stage 1 Visual Constitution ──► Stage 2 Component System ──► Stage 3 Workspace Shell
                                                                      │
                                        ┌─────────────────────────────┤
                                        ▼                             ▼
                          Stage 4 Screen Specifications      Stage 5 Interaction & Motion
                                        └──────────────┬──────────────┘
                                                       ▼
                                        Stage 6 Implementation Handoff
```

Stages are **not** independent workstreams. No downstream stage may independently invent colours, typography, spacing, surface treatment, layout decisions, component responsibilities, or interaction behavior (per-stage completion gates enforce this).

## 1. Authority hierarchy (as inspected 2026-12-03)

| Rank | Document | Governs |
|---|---|---|
| 1 | `design_plan (2).md` | Product direction, visual language, workspace layout, screen behavior, motion (§§3–6) |
| 2 | `.zcode/plans/design-plan-report.md` | Compiled workspace architecture, screen responsibilities, phases, ownership |
| 3 | `.zcode/plans/design-constitution-report.md` | Design principles, invariants, source-derived risk register |
| 4 | `.zcode/plans/*` (repo-cartography, raw-surface, behaviour-state, style-layout, ui-surface-graph) | Evidence and traceability for what exists |
| 5 | `.zcode/workspace/*` (WORKSPACE_SPEC, COMPONENT_MAPPING, WORKSPACE_STATE_CONTRACT, IMPLEMENTATION_SEQUENCE, AUTHORITY_RECONCILIATION_REPORT) | Workspace architecture detail, component mapping, state contracts |
| 6 | `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md`, `ARCHITECTURE_CONTRACT.md` | Conforming implementation contract |
| 7 | `AGENTS.md` | Engineering constraints: architecture, security, testing, process (binding over all visual decisions) |
| 8 | Actual source code (`src/**`) | Ground truth for what exists and what must be preserved |

**Verified facts used throughout this plan** (all inspected in this planning task, not assumed from reports): routes in `src/router.tsx`; dark token system in `src/ui/tokens.css`; element styles in `src/ui/base.css`; primitive inventory in `src/ui/primitives/` (16 files); workspace component inventory in `src/app/workspace/` (19 files); intake flow in `src/app/intake-flow/` (3 files); store/core/persistence contracts in `src/app/store.ts`, `src/core/*`, `src/persistence/*`; dependency inventory in `package.json` (lucide-react ^1.81.0, framer-motion ^14.14.0, full Radix set, dnd-kit, react-resizable-panels ^4.24.3, cmdk, Tailwind 4, Vitest). Component current-responsibilities were verified in the authority reconciliation (`.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md` §1) and re-checked where this plan relies on them.

## 2. The design-direction discrepancy (DEC-001) — read this first

The authoritative documents originally mandated a **Paper/Ink light-first** visual direction ("dark mode deferred until light mode passes all gates" — constitution §3, `design_plan (2).md` §3, `WORKSPACE_SPEC.md` §6). During planning the user selected the dark **Dark Technical Studio** direction (2026-12-03 planning direction — SUPERSEDED by Deep Obsidian, IMP-001, 2026-12-04). In the IMP-001 authority reconciliation (2026-12-04) the user approved **Deep Obsidian** as the final, binding visual direction. The discrepancy is fully resolved: no active instruction may point at Paper/Ink light-first (superseded) or Dark Technical Studio (superseded).

**Resolution (final, approved 2026-12-04):**

1. **DEC-001 (direction):** **Deep Obsidian** is the visual constitution. Decision history preserved: Paper/Ink light-first (superseded) → Dark Technical Studio (2026-12-03 planning direction, superseded 2026-12-04) → **Deep Obsidian (final, binding)**. Status: `APPROVED` — user approval, IMP-001 mandate, 2026-12-04.
2. **DEC-002 (palette values):** The Deep Obsidian anchors are approved — Shell `#090B0F`, Surface `#141820`, Elevated `#202733`, Accent `#8BA7FF`. Anchors are immutable; all remaining semantic tokens are derived from them and contrast-validated (01 §5.1). Anchors are not permission to invent arbitrary extra colours. Status: `APPROVED` — user approval, IMP-001 mandate, 2026-12-04.
3. **Authority documents:** the amendments proposed in `DECISION-AND-RISK-REGISTER.md` §2 have been **EXECUTED** as part of IMP-001 (2026-12-04) — see `.zcode/design-system/AUTHORITY-RECONCILIATION-REPORT.md`. Deep Obsidian is the single source of truth; implementation agents treat the token table in 01 §5.1 as authoritative.

**What survives the direction change unchanged:** all product principles (constitution §2), workspace architecture (regions, modes, dock, header, layout numbers), screen responsibilities, interaction and state contracts, accessibility and motion rules, engineering constraints (`AGENTS.md`), and the implementation phase order. Only the visual constitution (colour, surface treatment, icon/button styling details that referenced the superseded Paper/Ink direction) changes. The prior decision that the shipped `tokens.css` dark palette is a "recorded violation" (style V1) is **inverted**: the file's *role* changes from violation to baseline, but its *contents* still do not conform to the approved direction and are replaced by the Stage 1 migration.

## 3. Six-stage sequence and dependencies

| Stage | Document | Objective | Blocked by | Feeds |
|---|---|---|---|---|
| 1 | `01-VISUAL-CONSTITUTION-PLAN.md` | Deep Obsidian constitution: token system, typography, geometry, accessibility, token migration | DEC-001/002/003/004 sign-off | 2, 3, 4, 5 |
| 2 | `02-COMPONENT-SYSTEM-PLAN.md` | Component architecture, contracts, dispositions, state matrix, icons | 1 | 3, 4, 6 |
| 3 | `03-WORKSPACE-SHELL-PLAN.md` | Workspace shell architecture, region layouts, responsive behavior, state integration, functional preservation | 1, 2 | 4, 6 |
| 4 | `04-SCREEN-SPECIFICATIONS-PLAN.md` | Screen-by-screen specifications (8 screens) implementable without invention | 1, 2, 3 | 5, 6 |
| 5 | `05-INTERACTION-AND-MOTION-PLAN.md` | Interaction patterns, motion tokens, state-transition tables, test matrix | 1, 2, 3 | 6 |
| 6 | `06-IMPLEMENTATION-HANDOFF.md` | Dependency graph, task backlog (IMP-*), engineering safeguards, test strategy, debugging, rollback | 1–5 | execution |

Machine-readable twins: `json/component-inventory.json`, `json/dependency-graph.json`, `json/traceability-matrix.json`, `json/implementation-backlog.json` (validated — see §6).

## 4. Global acceptance criteria (the whole plan is done only when all hold)

1. Every stage document has objective, inputs, scope, tasks, outputs, dependencies, acceptance criteria, validation procedure, failure conditions, debugging procedure, and completion status (§2 of the mandate).
2. Every implementation task in Stage 6 references its originating decision (DEC-*), tokens (TOK-*), components (CMP-*) or screens (SCR-*), source files, dependencies (IMP-*), and tests (TST-*).
3. Every visible control planned maps to a real command or is explicitly labelled planned/unavailable (capability honesty, constitution §2.5).
4. The four registers exist and are non-empty: assumptions, unresolved decisions, source conflicts, deferred functionality (`DECISION-AND-RISK-REGISTER.md`).
5. All JSON files parse and are schema-consistent with the Markdown.
6. Existing functional behavior that must survive the redesign is enumerated in Stage 3 §6 (functional preservation checklist) and covered by tests TST-*.
7. No application source file is modified by this planning task (verified — `PLAN-VALIDATION-REPORT.md` §5).

## 5. Explicit status vocabulary (used by every deliverable)

`NOT_STARTED · IN_PROGRESS · BLOCKED · NEEDS_REVIEW · APPROVED · COMPLETED · DEFERRED`

Documentation existing is never `COMPLETED`; `COMPLETED` requires the stage's validation procedure to have run and passed. All stage documents in this planning task are `APPROVED` as *plans* (planning validation passed) while every *implementation* task they define is `NOT_STARTED`.

## 6. Validation performed for this plan

- Source inspection of the files listed in §1 (router, tokens, base.css, primitives, workspace components, package.json).
- WCAG 2.2 contrast computation for the proposed dark palette (21 text pairs, 7 surface pairs — all text pairs pass AA; script `scripts/validate_dark_palette.py` in the outer workspace). Dark Technical Studio proposal — SUPERSEDED 2026-12-04: the binding Deep Obsidian validation (31 pairs, all pass) is recorded in `AUTHORITY-RECONCILIATION-VALIDATION.md`.
- JSON parse validation of the four JSON deliverables (§6 of `PLAN-VALIDATION-REPORT.md`).
- Cross-reference integrity of identifiers (TRACEABILITY-MATRIX.md).

## 7. Reading order for implementation agents

1. This file (§1–§5).
2. `DECISION-AND-RISK-REGISTER.md` §1 (approved decisions you may rely on) and §3 (unresolved decisions you must NOT decide yourself).
3. The stage documents relevant to your task, in dependency order.
4. `AGENTS.md` (process, defensive coding, report format) — binding.
5. `json/implementation-backlog.json` for your assigned IMP-* tasks and their dependencies.

An implementation agent that finds a conflict between these documents must stop and report it against the conflict register (CNF-*); it must not pick a winner silently.
