# Quil — UI Design Plan

> **Design authority:** Superseded for visual and interaction decisions by [`design_plan (2).md`](./design_plan (2).md). Retained as historical/reference material; architecture, security, persistence, and performance contracts remain governed by `AGENTS.md`.


Source of truth: the repository code (`src/core/*`, `src/app/*.ts`, `src/modules/*`,
`src/persistence/*`). No UI/UX spec documents were used. Design choices the code does
not dictate (palette, fonts, radii, spacing, motion) are marked **Ruling** and follow
Emil Kowalski's design-engineering sensibility: restraint, hierarchy from type and
space (not boxes), motion only when it explains change, unseen details compounding.

---

# 1. COLOUR

The code validates colors but never dictates them (`core/values.ts` accepts hex or
oklch). Two themes share token names. Dark "Ink" is the default; "Paper" is light.

## 1.1 Ink (dark default)

| Token | Value | Role |
|---|---|---|
| `--bg` | `#121110` | App background |
| `--surface-1` | `#191816` | Panels, chips |
| `--surface-2` | `#211F1C` | Raised surfaces, inputs, active rows |
| `--surface-3` | `#2B2824` | Highest chrome surface |
| `--line` | `#34312C` | 1px borders, dividers |
| `--wire` | `#6B665C` | Dashed "pending/proposed" outlines |
| `--text` | `#EDE9E1` | Primary text, grotesk |
| `--text-2` | `#B3ADA1` | Secondary text |
| `--text-3` | `#8D877B` | Hints (on `--bg` to `--surface-2` only) |
| `--accent` | `#FF6A3D` | Decided state only |
| `--accent-ink` | `#17120E` | Text on accent fill |
| `--accent-text` | `#FF6A3D` | Accent as text (Ink) |
| `--ok` | `#4CC49A` | Confirmed / saved |
| `--danger` | `#F0647C` | Error / destructive |
| `--warn` | `#D9A441` | Needs attention / stale |

## 1.2 Paper (light) — same names, light values

| Token | Value |
|---|---|
| `--bg` | `#EFEBE2` |
| `--surface-1` | `#F6F3EC` |
| `--surface-2` | `#FBF9F4` |
| `--surface-3` | `#E7E2D6` |
| `--line` | `#D9D3C5` |
| `--wire` | `#857F70` |
| `--text` | `#1C1A17` |
| `--text-2` | `#55504A` |
| `--text-3` | `#6F695D` |
| `--accent` | `#FF6A3D` |
| `--accent-ink` | `#17120E` |
| `--accent-text` | `#B3300B` (accent as text on light) |
| `--ok` | `#17795A` |
| `--danger` | `#C4304E` |
| `--warn` | `#85590D` |

## 1.3 Contrast (verified, AA or better)

Ink: text 15.6:1 on bg, secondary 8.5:1, muted 5.3:1; accent text 6.6:1 on bg;
button label (`#17120E` on `#FF6A3D`) 6.5:1.
**Ruling:** `--text-3` is never used on `--surface-3`; pair status colors with a word
or icon, never color alone.

## 1.4 Accent discipline

`--accent` maps to the only product-wide boolean in code: `decision.status === 'approved'`.
Use it **only** for: the lock/accept action, approved decision marks, the active ledger
line. Never for hover, focus, links, progress, selection, or decoration. Squint test:
accent appears at most 1–2 times per view.

---

# 2. FONTS

**Ruling:** two families. Anything a person reads or presses → grotesk. Anything the
system states as fact → mono. Self-host via `@fontsource`.

| Role | Family | Weights | Source |
|---|---|---|---|
| Human text / UI / headings | **Bricolage Grotesque** | 400, 500, 600, 700, 800 | `@fontsource/bricolage-grotesque` |
| System facts | **Martian Mono** | 300, 400, 500, 700 | `@fontsource/martian-mono` |

## 2.1 Type scale

| Name | Size / line | Weight | Tracking | Use |
|---|---|---|---|---|
| Display | 40 / 44 | 600 | -0.02em | Screen titles |
| Title | 22 / 28 | 600 | 0 | Section headings |
| Body | 15 / 22 | 450 | 0 | Paragraphs, questions |
| Control | 13 / 18 | 600 | 0 | Buttons, input labels |
| Label (mono) | 11 / 16 | 500 | +0.06em uppercase | Eyebrows, step labels, chip keys |
| Data (mono) | 12 / 18 | 450 | 0 tabular-nums | IDs, hex, counts, rev, scope |

**Rule:** never grotesk for hex or IDs; never mono for paragraphs.

---

# 3. SPACE, SHAPE, ELEVATION

- 8px base grid: `4, 8, 12, 16, 24, 32`.
- Spacing follows hierarchy: within element < within group < between sections. Never one uniform gap.
- Radii: controls `4px`, panels `6px`. No rounded-xl+ on chrome.
- Borders: `1px solid --line`. Depth from surface steps + borders, **not shadows** on chrome.
  The code's `shadow-1/2/3` values belong to the *user's design* (card elements), not editor chrome.
- Dashed `1px --wire` = pending/proposed (spec section without elementId trace, unaccepted candidate).
  Solid = committed.
- Focus: `2px` outline `--accent`? **No** — accent is reserved for decided. **Ruling:** focus
  ring uses `--text` (Ink) / `--text` (Paper) at 2px with 2px offset, so focus never borrows
  the decision meaning. (Contrast-safe on all surfaces.)

---

# 4. MOTION

| Trigger | Motion | Duration | Reasoning |
|---|---|---|---|
| Button press | `transform: scale(0.97)` | 120ms ease-out | Confirms the press |
| Command palette / stage / undo / accept | none | 0 | Keyboard actions, 100+/day |
| Candidate preview swap | none (hard cut) | <50ms | High-frequency |
| Spec reorder | Motion `layout` | 180ms ease-out | Explains spatial change |
| Ledger line on lock | opacity + translateY(8px) | 200ms ease-out | The one reward moment |
| Popover open | scale(0.95)→1, origin = trigger | 150ms ease-out | Anchored, not centered |
| Modal open | scale(0.95)→1, centered | 200ms | Not trigger-anchored |

Custom curves: `--ease-out: cubic-bezier(0.23,1,0.32,1)`,
`--ease-in-out: cubic-bezier(0.77,0,0.175,1)`. Never `ease-in`.
All motion gated by `useReducedMotion()` → instant changes. Hover transforms gated by
`@media (hover: hover) and (pointer: fine)`.

---

# 5. LAYOUTS

No route-per-step state machine exists in code. Navigation is routes over five screens,
driven by which state fields are populated. One persistent app shell; each screen swaps
the center region.

## 5.1 App shell

```
┌──────────────────────────────────────────────────────────────┐
│ Top bar: Quil / project name · saved state · rev · theme     │ 48px
├──────────────────────────────────────────────────────────────┤
│ Screen sub-nav (contextual to current screen)               │ 40px
├───────────────────────────────────────┬──────────────────────┤
│                                       │                      │
│  Center region (screen-specific)      │  Ledger / context    │
│                                       │  272px, collapsible  │
│                                       │                      │
├───────────────────────────────────────┴──────────────────────┤
│ Status bar: save · ownership · rev · shortcuts              │ 32px
└──────────────────────────────────────────────────────────────┘
```

At 1440: 272px right rail, flexible center. <1100px: rail collapses to a header bar;
no chrome overflow. Desktop-first; tool density over spaciousness.

## 5.2 Screen layouts

**Projects** — centered column, max 720px. Title "Projects", New project button,
list of `ProjectSummary` rows (name, updated date, schema version badge). Empty state:
"Create a project to begin" with the action; loading skeleton; error with retry.

**Discovery** — centered 680px composer. Current question (Body), short "why" line
(`--text-3`), option chips from `SlotDef.options`, free-text input, Back / Skip / Lock.
Progress as "2 of 4" (mono) — no fabricated percentage. A compact slot summary panel
shows confirmed vs inferred vs delegated values.

**Blueprint** — wide center: page title + purpose, ordered section list. Each section
row: drag handle, role label, layout archetype selector, required-element count,
quality warnings from `assessSpecQuality` (repetitive layout, no required element,
adjacent duplicate role). Approve button. Dashed outline for unapproved spec.

**Mixed canvas** — a scrollable artboard showing resolved sections. Each section renders
its elements in flow layout (no absolute positioning). Empty placeholders show the
spec element's purpose as a label with a dashed `--wire` border. Clicking a node selects
it; selection outline uses `--text` solid (not accent). Inspector in right rail shows
base value vs resolved value and the winning decision.

**Variants** — a strip under the canvas: up to 3 candidate cards (max from
`variantOutputSchema`), each with `explanation`, `uses` (brief facts), `deviatesFrom`
(rules it overrides). States: fresh / stale (revisions mismatch) / previewing / applied
/ rejected. Accept is the only accent action.

**Ledger** — right rail, receipt style: each approved decision as a line item —
decision id (mono), property name, value, dotted leader, scope chip. Footer: total
locked count, exception count, Export tokens. States: approved, superseded (dimmed),
orphaned, zero-match (flagged from `decisionZeroMatchReport`).

---

# 6. COMPONENTS

Each binds to a code concept and defines its full state set.

| Component | Code binding | Required states |
|---|---|---|
| `ProjectList` | `listProjects`, `ProjectSummary` | empty, loading, error+retry, row |
| `QuestionCard` | `SlotDef`, `TurnRecord`, `AskedQuestion` | idle, answered (stated/inferred), asked-cap-reached, disabled+reason |
| `SlotSummary` | `SlotValue`, `superseded`, `coverage()` | editable, confirmed, superseded, delegated |
| `SpecEditor` | `PageSpec`, `specOpSchema`, `assessSpecQuality` | draft, approved, warning, stale (`basedOnIntakeRev < intakeRev`) |
| `MixedCanvas` | `resolveElement`, `sectionIds`, `childIds` | resolved, empty placeholder, selected, stale accepted design |
| `NodeInspector` | `propsSchemas[kind]`, `SetPropertyCommand` | resolved vs base, decision source, invalid input, disabled |
| `ScopePicker` | `decisionScopeSchema`, `appliesTo` | instance/page/global + affected count |
| `VariantRow` | `Candidate`, `VariantContext`, max-3 | previewing, fresh, stale, applied, rejected, deduped |
| `Ledger` | `DesignDecision[]`, `decisionZeroMatchReport` | approved, superseded, orphaned, zero-match, exception |
| `StatusBar` | `SaveStatus`, `isLeader`, `state.rev` | saved/saving/unsaved/error, read-only follower |
| `Button`, `Input`, `Select`, `Dialog`, `Popover`, `Tooltip`, `ScrollArea` | shadcn/Radix, restyled to tokens | idle/hover/focus/active/disabled/loading/error |

Rules: use Radix through shadcn for focus traps, roving tabindex, menus — never hand-roll.
Tokens only: no raw hex, font-size, or shadow inside components (lint/CI grep enforces).

---

# 7. ACCESSIBILITY

WCAG 2.2 AA: keyboard operable, visible focus (2px `--text` ring), no color-only state
(status always pairs word/icon), `aria-live` for generation/save/lock, logical focus
order, focus moved to first result after generation. Bounds from `core/state.ts:bounds`
surface as disabled-with-reason inputs, never silent rejection.

---

# 8. ANTI-SLOP GUARDRAILS

Never ship: gradients, glow, glassmorphism on chrome; "sparkle"/magic AI language or
chat bubbles; emoji icons (use one Lucide set at one stroke weight); default shadcn zinc
look; repeated soft-shadow cards; centered hero/feature grids; Inter/Space Grotesk/
Geist/JetBrains Mono; lorem/John Doe/Acme; decorative motion; generic microcopy
("Welcome back!", "Oops!", "Let's get started!").

Do instead: hierarchy from type/weight/space; one boldness (accent + mono/grotesk split);
real content from the user's brief; specific outcome-stating copy; every state designed;
structure encodes truth (numbers, labels, IDs are real); density over padding.

---

# 9. BUILD ORDER

1. Foundation — tokens (both themes), fonts, Tailwind v4 `@theme`, restyled primitives, app shell. Verify: tsc/lint/contrast green, no raw hex outside tokens.
2. Discovery — QuestionCard + SlotSummary bound to intake commands. Verify: detailed brief → covered slots; no filled slot re-asked.
3. Blueprint — SpecEditor + spec ops + quality warnings + approve→instantiate. Verify: every edit one undoable command.
4. Canvas + Inspector — MixedCanvas + NodeInspector + ScopePicker. Verify: scoped edit changes only matching elements; ledger updates.
5. Variants + Ledger — max-3 deduped, stale detection, atomic accept. Verify: accept = one command + ledger line.
6. Polish — keyboard map, all states, perf pass, screenshots at 1440/1024/390 in both themes.
