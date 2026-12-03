# Quil — Code-Derived Design Plan

> **Scope:** Code-derived observations only. It is not an approved visual specification. For current visual and interaction decisions, use [`design_plan (2).md`](./design_plan%20(2).md).


Status: derived from the repository's code only. No UI/UX spec documents were used.
Source of truth: `src/core/*`, `src/app/*.ts`, `src/modules/*`, `src/persistence/*`.
Method: static code scan (codegraph MCP was unavailable in this environment; `.codegraph/`
holds only a `.gitignore`). Every component and screen below traces to a concrete export.

Note on voice: this plan follows the emil-design-eng craft sensibility — restraint,
hierarchy from type/spacing not boxes, unseen details compounding, motion only when it
explains change — but it ignores every UI specification document.

---

## 1. What the code says Quil actually is

`ProjectState` (`core/state.ts`): pages → sections → elements, a decision registry,
an asset registry, a page-spec registry, intake slots/facts, undo/redo stacks, and a
revision counter. Resolved design is **derived** (`core/decisions/resolver.ts`), never
stored. Every mutation goes through one pure `applyCommand` (`core/apply.ts`) with strict
Zod validation, base-rev staleness, idempotency, patches/inverse patches, and a post-hoc
invariant check. This is a decision-graph editor, not a page generator.

The code exposes a fixed domain vocabulary:
- Element kinds (`core/elements.ts`): heading, text, image, button, card, navigation, form (+ section root).
- Layout archetypes: stack, centered, split, grid-2, grid-3, list.
- Section roles (`core/specs.ts`): header, hero, features, benefits, how-it-works,
  social-proof, pricing, faq, cta, gallery, team, contact, content, footer, custom.
- Decision scopes: instance / page / global, with precedence instance > page > global
  > component default, ties by seq desc then id (`decisions/resolver.ts`).
- Quality signals in code (`assessSpecQuality`): repetitive layout, section with no
  required element, adjacent duplicate roles.

Three flows are implemented in code and must have a screen each:
1. **Intake turn loop** — `modules/intake/orchestrator.ts`, slots/facts in `core/intake-schema.ts`.
2. **Spec → skeleton** — `set_page_spec` / `edit_page_spec` / `approve_page_spec` /
   `instantiate_spec_skeleton` in `core/apply.ts`; reconciliation creates only missing nodes.
3. **Targeted generation** — `core/generation.ts` + `modules/variants/`: candidates are
   validated against a `ComponentDef`, max 3 (`variantOutputSchema`), deduped
   (`dedupeCandidates`), carry provenance (`uses`, `deviatesFrom`, `explanation`), and
   are keyed by `targetRev`, `decisionVersion`, `specVersion` (stale detection in code).

---

## 2. Screen inventory (derived from the three flows + state shape)

| Screen | Code anchor | Purpose |
|--------|-------------|---------|
| Projects | `persistence/repository.ts:listProjects`, `ProjectSummary` | Open/resume a `ProjectState`; create blank (`core/fixtures.ts:createProject`). |
| Discovery | `intake-schema.ts:slotDefs`, `orchestrator.ts:step` | One question at a time; slots have `basis`/`confidence`/`evidence`/`asked`/`superseded`. |
| Blueprint | `PageSpec`, `specOpSchema`, `assessSpecQuality` | Edit page section list with layout archetypes; see quality warnings; approve. |
| Mixed canvas | `resolveElement`, `DesignElement.childIds`, `page.sectionIds` | Render resolved design; section roots are containers; elements carry `data-element-id`. |
| Ledger | `state.decisions`, `DesignDecision.seq/scope/status` | Receipt-style list of approved/superseded/orphaned decisions with scope chips. |
| Variant review | `Candidate`, `VariantContext`, `variantOutputSchema` | Up to 3 candidates; each shows `explanation`, `uses`, `deviatesFrom`; preview then accept. |

No other screen is justified by code. There is no product-gallery entity, no
feature entity, no route-per-step state machine — those ideas came from specs, not code.

---

## 3. Design system (derived from what the code can express)

### Values the renderer/validator will accept
- Colors: hex (`#rgb`/`#rrggbb`) or `oklch(...)` only (`core/values.ts:colorValue`).
- Font size: `{value:number, unit:'px'|'rem'}`; weights 400–800; spacing `{value:number}`.
- Shadows: only `shadow-1|shadow-2|shadow-3`.
- Text: plain text, length-capped, no control characters.

### Palette (a choice, since code is palette-agnostic)
The code validates colors but does not dictate them. Ruling (Emil): one neutral scale
for chrome, one accent reserved for **decided** state only (the decision registry is
the product's one loud element). Ink dark default, Paper light variant, same token names,
WCAG AA pairings. Tokens in one file; components reference tokens only. The accent is
used for: approved decision marks, the accept/lock action, and the active ledger line.
Never for hover, links, progress, selection, or decoration.

### Type (a choice constrained by code)
Two families: a grotesk for anything a person reads or presses; a mono for anything the
system states as fact — IDs (`dec-1`, `el-...`), token names, hex values, scope chips,
counts, shortcut hints, `rev`/seq numbers, and stage labels. Mono uses tabular numerals.
This split encodes the code's own distinction between user content and system metadata.

### Shape and depth
Small radii (controls ~4px, panels ~6px). Depth from surface steps and 1px borders,
not shadows — the code's `shadow-*` values are for the *user's design* (card elements),
not for editor chrome. Dashed borders mean "pending/proposed" (a spec section not yet
instantiated, a candidate not yet accepted); solid means committed.

---

## 4. Components to build (each maps to a code concept)

| Component | Code it binds to | States it must define |
|-----------|------------------|-----------------------|
| `ProjectList` | `listProjects`, `ProjectSummary` | empty, loading, error/retry, row |
| `QuestionCard` | `SlotDef` (label, options, fallbackQuestion, weight), `TurnRecord` | idle, answered (basis stated/inferred), asked cap reached, disabled-with-reason |
| `SlotSummary` | `slotDefs`, `SlotValue.superseded`, `coverage()` | editable, confirmed, superseded, delegated |
| `SpecEditor` | `PageSpec.sections`, `specOpSchema`, `assessSpecQuality` | draft, approved, quality-warning, stale spec (basedOnIntakeRev < intakeRev) |
| `MixedCanvas` | `resolveElement`, `page.sectionIds`, `childIds` | resolved node, empty placeholder (no elementId trace), selected, stale accepted design |
| `NodeInspector` | `propsSchemas[kind]`, `SetPropertyCommand.property` | resolved vs base value, scoped decision source, invalid input, disabled |
| `Ledger` | `DesignDecision[]` | approved, superseded, orphaned, zero-match (from `decisionZeroMatchReport`), exception |
| `ScopePicker` | `decisionScopeSchema` | instance/page/global, affected count from `appliesTo` |
| `VariantRow` | `Candidate`, `VariantContext`, `variantOutputSchema` (max 3) | previewing, fresh, stale (revisions mismatch), applied, rejected, deduped |
| `StatusBar` | `SaveStatus`, `isLeader`, `state.rev` | saved/saving/unsaved/error, read-only follower, rev |

---

## 5. Interactions and motion (Emil framework applied)

- **Buttons**: `scale(0.97)` on `:active`, ~120ms custom ease-out. Press confirms the
  interface heard the user. (Applies to every pressable element.)
- **Keyboard actions**: no animation. Command palette, stage change, undo/redo,
  accept — instant. These are used hundreds of times a day.
- **Layout reorder**: Motion `layout` animation on spec section/element reorder;
  reduced-motion → instant. Crossfade with `filter: blur(2px)` if two states overlap.
- **Candidate preview swap**: hard cut, under 50ms, no animation (high-frequency).
- **Ledger line entering**: one small `opacity + translateY(8px)` on decision lock;
  respect `useReducedMotion()`. This is the single orchestrated "reward" moment.
- Popovers/menus origin-aware (`transform-origin` from trigger); modals stay centered.
- Tooltips: delay before first, instant on subsequent hovers; Radix primitives.
- Gate all hover transforms behind `@media (hover: hover) and (pointer: fine)`.

---

## 6. Accessibility & robustness (the code already enforces half of this)

- Bounds are enforced in core (`bounds` in `state.ts`) — the UI must surface them as
  disabled-with-reason, not silenced inputs.
- Strict schemas at every boundary — never hand-build props objects in the UI; use
  command schemas so validation stays single-sourced.
- Keyboard operability, visible 2px focus ring, no color-only state (status pairs word
  or icon), `aria-live` for async generation/save, reduced motion — UI responsibility.
- Do not add a second store or write document state directly; use `store.dispatch`.

---

## 7. Build order (each step verifiable in code)

1. **Foundation** — token file, Tailwind v4 `@theme`, both themes (Ink/Paper),
   restyled primitives, app shell with Projects/Discovery/Blueprint/Canvas/Ledger slots.
   Done when tsc + lint + contrast checks pass and no raw hex exists outside tokens.
2. **Discovery** — QuestionCard + SlotSummary bound to `apply_intake_update` /
   `set_intake_slot` / `confirm_intake`. Done when a detailed brief yields a covered
   slot map and no filled slot is re-asked.
3. **Blueprint** — SpecEditor with `specOpSchema` ops and `assessSpecQuality` warnings;
   approve → `instantiate_spec_skeleton`. Done when every edit is one undoable command.
4. **Canvas + Inspector** — MixedCanvas from `resolveElement`; NodeInspector from
   `propsSchemas`; ScopePicker from `decisionScopeSchema`. Done when a scope edit changes
   only matching elements and the ledger reflects it.
5. **Variants + Ledger** — VariantRow (max 3, deduped, stale by revisions), Ledger with
   provenance. Done when accept produces one atomic command and a ledger entry.
6. **Polish** — keyboard map, empty/error/stale/read-only states, perf pass, screenshots.

---

## 8. Rulings made (no spec used; these are design choices the code permits)

- Palette, fonts, radii, spacing, motion curves — code is agnostic; chosen by craft judgment.
- Screen inventory limited to what code entities support; no spec-driven screens.
- Accent reserved for decided state because that is the only product-wide boolean in
  the code (`decision.status === 'approved'`).
- `deriveStage` is not implemented — code has no stage enum; navigation is by routes
  over the five screens, driven by which state fields are populated.
