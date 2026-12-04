# Stage 1 — Visual Constitution Plan (Deep Obsidian)

**Stage:** 1 of 6 · **Status:** `APPROVED` (as a plan; token values `APPROVED` — Deep Obsidian, IMP-001 authority reconciliation, 2026-12-04 — DEC-002)
**Depends on:** DEC-001 (direction — Deep Obsidian), DEC-002/003/004/014/018 — all `APPROVED` (user approval, IMP-001 mandate, 2026-12-04; see `DECISION-AND-RISK-REGISTER.md`)
**Feeds:** Stages 2, 3, 4, 5 — no downstream stage may invent colours, typography, spacing, or surface treatments.

---

## 1. Objective

Replace the superseded Paper/Ink light-first constitution (and the planning-phase Dark Technical Studio direction — SUPERSEDED by Deep Obsidian, IMP-001, 2026-12-04) with a **Deep Obsidian** visual constitution, expressed as a semantic design-token system that (a) validates against WCAG 2.2 AA in the actual application context, (b) builds on the approved immutable anchors (Shell `#090B0F`, Surface `#141820`, Elevated `#202733`, Accent `#8BA7FF`), (c) provides a complete migration path from the current `src/ui/tokens.css`, and (d) changes nothing outside the visual layer (product principles, workspace architecture, state contracts are untouched).

## 2. Inputs

| Input | Use |
|---|---|
| `design_plan (2).md` §3 (incl. its dark column) | Baseline palette values, typography, spacing/geometry, forbidden treatments |
| `.zcode/plans/design-constitution-report.md` §3, §8 | Visual rules; source-derived risks (undefined tokens, quiet/ghost variants, colour-only states) |
| `.zcode/plans/style-layout-report.md` §1–§14 (violations V1–V14) | Token audit evidence |
| `src/ui/tokens.css`, `src/ui/base.css` (inspected) | Current token system to migrate |
| `DESIGN_IMPLEMENTATION_CONTRACT.md` §2, §4.1 | Token table, geometry, theme-sequencing decision (resolved — DEC-018 `APPROVED`, 2026-12-04) |
| `AGENTS.md` UI contract | Tokens-only rule, WCAG 2.2 AA, canvas style isolation — binding |

## 3. Scope

In scope: token architecture, colour system, typography, spacing/geometry, iconography rules, accessibility specification, migration plan, decision register entries. Out of scope: component APIs (Stage 2), layout structure (Stage 3), interaction/motion behavior beyond the duration tokens (Stage 5), any file modification.

## 4. Visual direction — Deep Obsidian

Principles (binding for every surface):

1. **Dark graphite shell; the artwork is the hero.** Chrome recedes: dark graphite backgrounds, restrained hairline structure, no decoration. The rendered page on the canvas remains the brightest, most structured region of the screen.
2. **Differentiated elevations, achieved structurally.** Surface hierarchy is built from three instruments only: a luminance step between surface levels, a 1px border/separator line, and — only for floating layers (menus, dialogs, popovers, artboard) — a subtle shadow. No gradients, no glassmorphism, no neon, no ornamental cards, no decorative badges, no gratuitous shadows (forbidden list carried over from `design_plan (2).md` §3 verbatim).
3. **Canvas distinct from shell.** The canvas is a distinct surface, never the same colour as the shell. Under Deep Obsidian the canvas sits **between shell and panel** (`#0E1219`; ΔL* 3.73 vs shell and ΔL* 3.15 vs panel — validated); the earlier "canvas recedes below the shell" clause was a Dark Technical Studio characteristic and is superseded (DEC-015, amended 2026-12-04). The current shipped `--canvas-bg: #010007 = --bg` violates this distinctness invariant and is replaced.
4. **Restrained single accent.** One accent, reserved for approved decisions, selection, and focus — never decoration (constitution rule carried over). No second accent.
5. **Precise borders and separators.** 1px structure lines; separators are weaker than borders; borders are visible but quiet.
6. **High information density without clutter.** Density targets in §8; whitespace comes from the spacing scale, not from oversized panels.
7. **Professional design-tool aesthetics.** Inter + IBM Plex Mono (authority typography; see DEC-003), tabular numerals for dimensions, Lucide icons only.
8. **Consistency across workspace modes.** Blueprint, Design, and Review share the same surface, text, border, and accent tokens; mode identity comes from layout and content, never from per-mode colour schemes.

### 4.1 Visual hierarchy (per surface type)

| Hierarchy level | Surface token | Usage |
|---|---|---|
| 0 — App background (shell) | `--shell` | Application background; header and activity strip base |
| 1 — Panel surfaces | `--panel` | Left panel, right dock, docked trays |
| 2 — Elevated surfaces | `--elevated` | Popovers, dialogs, dropdowns, command palette, floating toolbar |
| 3 — Canvas | `--canvas` | Design-mode canvas backdrop (sits between shell and panel; ΔL*-validated) |
| Artboard | paper (`--canvas-paper`) | The rendered page itself — the one *light* surface in the app; content authored by the project renders on it |

**Canvas-to-shell contrast rationale (DEC-015, amended 2026-12-04):** the earlier Dark Technical Studio rationale had the canvas recede *below* the chrome; that clause is superseded. Under Deep Obsidian the canvas sits **between shell and panel** (`#0E1219`), keeping the light artboard the brightest element on screen while the canvas remains clearly distinct from both the shell (ΔL* 3.73) and the panel (ΔL* 3.15); artboard vs canvas contrast is 17.04:1. `--canvas-paper` is defined as a near-white neutral so generated-page styling (which must not inherit chrome, `AGENTS.md`) starts from an honest paper-like ground consistent with the artwork-first principle.

## 5. Colour system (semantic tokens)

### 5.1 Token table (TOK-001 … TOK-021) — VALIDATED · `APPROVED` (DEC-002, user approval, IMP-001 mandate, 2026-12-04)

Canonical Deep Obsidian token table. Anchors are marked ⚓ and immutable; all other values are derived from the anchors and contrast-validated (WCAG 2.2 AA, computed 2026-12-04 — script `scripts/derive_deep_obsidian_tokens.py`; results in `AUTHORITY-RECONCILIATION-VALIDATION.md`). This table supersedes the earlier Dark Technical Studio values that stood here during planning.

| ID | Token | Value | Role |
|---|---|---|---|
| TOK-001 | `--shell` | `#090B0F` ⚓ | App background; header and activity strip base |
| TOK-002 | `--panel` | `#141820` ⚓ | Left panel, right dock, docked trays, panel surfaces |
| TOK-003 | `--elevated` | `#202733` ⚓ | Popovers, dialogs, dropdowns, command palette, floating toolbar |
| TOK-004 | `--canvas` | `#0E1219` | Design-mode canvas backdrop (derived: distinct from shell ΔL* 3.73 and panel ΔL* 3.15; sits between shell and panel) |
| TOK-005 | `--canvas-paper` | `#F4F4F2` | Artboard/page surface — the one light surface; light artboard concept retained |
| TOK-006 | `--text` | `#F2F4F8` | Primary text |
| TOK-007 | `--text-secondary` | `#B9C1CD` | Secondary text |
| TOK-008 | `--text-muted` | `#8E98A8` | Tertiary/metadata text |
| TOK-009 | `--border` | `#3A4250` | Structural borders |
| TOK-010 | `--separator` | `#242B38` | Hairline separators (weaker than border) |
| TOK-011 | `--hover` | `#1D2431` | Hover fills |
| TOK-012 | `--selected` | `#1E2A47` | Selected-row fill (accent-tinted) |
| TOK-013 | `--accent` | `#8BA7FF` ⚓ | Selection, focus, approved-decision emphasis. The accent is `#8BA7FF`; never replaced with violet or another blue. |
| TOK-014 | `--accent-soft` | `#22304F` | Accent washes |
| TOK-015 | `--accent-on-accent` | `#0C1428` | Text/icons placed on accent fills |
| TOK-016 | `--focus` | `#A9BCFF` | Focus ring (lighter than accent) |
| TOK-017 | `--danger` | `#FFA8A2` | Error text/icons |
| TOK-018 | `--danger-bg` | `#452019` | Error washes |
| TOK-019 | `--warning` | `#F0C878` | Warning text/icons |
| TOK-020 | `--warning-bg` | `#453A1E` | Warning washes |
| TOK-021 | `--success` | `#7FD8A6` | Success/complete states |

Ink on paper for page-authored default text: `#1A1D23` on `#F4F4F2` = 15.33:1. Contrast summary (computed, WCAG 2.2 AA): 31 text/background pairs — all pass AA; minimum body-text pair `--text-muted` on `--elevated` = 5.15:1; accent ≥ 6.48:1 on all surfaces; focus ≥ 8.09:1; status colours ≥ 7.05:1 on their washes; artboard vs canvas 17.04:1; accent indicator vs panel 7.68:1 (WCAG 1.4.11).

**States derived from these tokens (no new colours):** disabled = `--text-muted` at 50% opacity on panel + `cursor: not-allowed` (current base.css pattern, retained); active/pressed = `--hover` fill + no transform (mechanical press removed, DEC-016); selected rows = `--selected` fill + 2px `--accent` left inset edge + text semantics (never colour-only — behaviour-report colour-only violations WSL-05/07/09/11 are fixed with text/state semantics under Stage 2 contracts).

### 5.2 Token architecture rules

1. **Semantic names only.** Components reference `--panel`, `--text-secondary`, … never raw hex (existing rule; style report confirms components currently comply except the hardcoded catalog in style §8.4 — migration list §7.3).
2. **Single source of truth:** `src/ui/tokens.css` re-issued as the Deep Obsidian sheet. `color-scheme: dark` on `:root` (currently present, retained).
3. **Theming mechanism (DEC-018, `APPROVED` — user approval, IMP-001 mandate, 2026-12-04):** CSS custom properties are the authoritative token source; `:root` carries the theme attribute **`data-theme="quil-dark"`**; components consume semantic tokens only and never define independent colour systems. Launch is **dark-only**; a `[data-theme="quil-light"]` *reserve* structure is documented but NOT implemented or exposed — no light-mode switcher ships until light mode exists. No `prefers-color-scheme` block (the current light block — style V1 — is removed; its values migrate into the reserve structure). No complex theme engine.
4. **Tailwind mapping:** the undefined HSL shadcn set (`--background`, `--border`, … in `tailwind.config.js` — style V10) is either mapped to the semantic tokens explicitly or the Tailwind theme block is pruned; decision recorded in the migration plan §7.4. No chrome colour bypasses `tokens.css`.
5. **Generated-page isolation:** `--canvas-paper` and page-authored colours never leak into chrome; chrome tokens never leak into generated pages (`AGENTS.md`). The renderer resolves page properties from project state only.

## 6. Typography (TOK-030 …)

**Decision DEC-003 (`APPROVED` — user approval, IMP-001 mandate, 2026-12-04):** **Inter** for interface text, headings, labels, and controls; **IBM Plex Mono** for code, technical metadata, structured values, and technical labels — replacing the shipped Bricolage Grotesque + Martian Mono chrome fonts (superseded; no longer active chrome typography). Monospace is never used for ordinary interface content. Both are already installed (`@fontsource/inter`, `@fontsource/ibm-plex-mono` in `package.json`), so no dependency change. Bricolage/Martian packages stay installed until the migration confirms zero imports, then removal is a separate cleanup decision.

| ID | Token | Value | Usage |
|---|---|---|---|
| TOK-030 | `--font-sans` | `'Inter', system-ui, sans-serif` | All chrome text |
| TOK-031 | `--font-mono` | `'IBM Plex Mono', ui-monospace, monospace` | IDs, dimensions, coordinates, code |
| TOK-032 | `--type-body` | 13px / 20px, weight 400 | Default app text (authority 13/20) |
| TOK-033 | `--type-secondary` | 12px / 18px, weight 400 | Secondary text |
| TOK-034 | `--type-control` | 13px / 20px, weight 500 | Controls, inputs, buttons |
| TOK-035 | `--type-label` | 11px / 16px, weight 500, `letter-spacing: 0.02em` | Dense metadata, group labels; uppercase only for tiny metadata when necessary |
| TOK-036 | `--type-heading` | 14px / 20px, weight 500 | Section headings in panels (authority "headings 14/20 medium") |
| TOK-037 | `--type-page-title` | 24px / 32px, weight 600 | Page titles (authority) |
| TOK-038 | `--type-display` | 52px / 56px desktop, 36px / 42px ≤768px, weight 600 | Landing hero only |
| TOK-039 | `--type-data` | 12px / 16px, weight 400, `font-variant-numeric: tabular-nums` | Dimensions, zoom %, counts, revisions (mono where dimension-like) |

Heading hierarchy: `--type-page-title` for screen titles; `--type-heading` for panel sections; body/secondary for everything else. No giant headings in chrome; landing display is the only display-scale text. The existing `--type-display: 2.5rem` token is retired; CanvasCard's bug of rendering all headings at display size (style §5.3) is fixed by mapping rendered-page text to *page-authored* properties, never chrome tokens.

## 7. Existing token audit and migration plan

### 7.1 Retained (behaviour preserved in the new sheet)

- Reduced-motion duration zeroing (`prefers-reduced-motion: reduce` block) — re-issued unchanged.
- Focus ring structure (`--focus-width: 2px`, offset 2px) — re-issued; colour becomes `--focus`.
- `--z-tooltip/popover/topbar` scale — extended with `--z-dock`, `--z-modal`, `--z-overlay` (Stage 3 stacking rules).
- The practice of centralizing everything in one token file and the "no raw colours in components" lint intent.

### 7.2 Replaced

| Current (`tokens.css` inspected) | Problem | Replacement |
|---|---|---|
| `--bg #010007`, `--surface-1/2/3`, `--canvas-bg = --bg` | Void-black monochrome; canvas indistinct from shell; off-palette teal accent `#06282F` unusable on dark bg as fill/text pair | TOK-001–005 surface set |
| `--text #ECEBF3` + opacity-based `--text-2/3/4` | Opacity-derived greys fail stable contrast measurement; four unnamed intensities | Named semantic text tokens TOK-006–008 |
| `--accent #06282F` / `--accent-hover` | Near-black teal accent; contrast as fill/text on dark bg fails; `--accent-ink` used but undefined (style V4) | TOK-013/016 with `--accent-on-accent` |
| Fonts `--font-grotesk` (Bricolage), `--font-mono` (Martian) | Not the authority typography | DEC-003: Inter / IBM Plex Mono |
| Type scale (15px body, 2.5rem display) | Not the authority scale | §6 scale |
| Durations 120/180/220/150ms + tooltip delay hardcode (style V13) | Shipped values — SUPERSEDED by DEC-014 (`APPROVED`, 2026-12-04); not the binding motion values | Stage 5 duration tokens (TOK-060–063): 160/120/100ms + 200ms dialogs |
| Radii `4/6/10` | Authority: 6 controls / 8 dialogs / 4 artboard | TOK-040–042 |
| Spacing `--space-1..6` (4–32) | Missing 20 and 48 steps of the authority scale | TOK-043–050 |
| `--target-min: 44px` applied to all desktop controls | Blanket 44px conflicts with the approved compact geometry (style V7 conflict); 44px survives only as the touch-target rule | TOK-054–056 (DEC-004 `APPROVED`): 28px desktop min hit area, 32×32 standard icon buttons, 44px touch only |
| `--border-3: 3px` mechanical press edge (`base.css` translateY(3px)) | Forbidden mechanical-button treatment; authority forbids it explicitly | Removed (DEC-016); pressed = fill change only |
| `prefers-color-scheme: light` block (style V1) | Contradicts dark-only launch; values ≠ new dark system | Removed; values archived into the DEC-018 `[data-theme="quil-light"]` reserve structure |

### 7.3 Undefined tokens found in source — disposition (DEC-017, `APPROVED`, authority-mandated)

| Undefined token | Used at | Disposition |
|---|---|---|
| `--space-0-5` | `ToggleGroup.tsx:37` | Remove; use `--space-1` (4px) or a 2px hairline gap per Stage 2 contract |
| `--accent-ink` | `ToggleGroup.tsx:56` | Remove; use `--accent-on-accent` |
| `--type-base` | `Input.tsx:42` | Remove; use `--type-control` |
| `--space-8` | `Landing.tsx:29`, `Projects.tsx:58,60`, `Settings.tsx:48,59,64`, `IntakeFlow.tsx:314` | Remove; map to `--space-6` (32px) or `--space-7` (48px) per context |

No speculative aliases are created (constitution §8 rule).

### 7.4 Migration steps (Stage 1 output = plan; execution is IMP-002 in Stage 6)

1. Re-issue `src/ui/tokens.css` with the §5/§6 token set (keep file path; keep reduced-motion block; add z-scale and target tokens).
2. Update `src/ui/base.css`: remove mechanical press (`border-bottom: var(--border-3)`, `translateY(3px)`), replace with fill-only active state; body/h1 styles from new tokens; keep `box-sizing` reset and focus-visible rules.
3. Map or prune the Tailwind shadcn HSL block; add a token-lint guard that fails on undefined `var(--*)` references and on raw hex in `src/ui/**` (closes style §12 "token lint excludes app/pages" gap — enforcement extended to `src/pages/**`, `src/app/**`).
4. Migrate the four undefined-token usages (§7.3).
5. Update primitive defaults (Button variants, Switch hardcoded px — style V9) per Stage 2 contracts.
6. Screenshot the token-only diff surface (no component changes) and record before/after in the validation report template.

## 8. Spacing, geometry, density (TOK-040 …)

| ID | Token | Value | Notes |
|---|---|---|---|
| TOK-040 | `--radius-control` | 6px | Inputs, buttons, rows (authority) |
| TOK-041 | `--radius-dialog` | 8px | Dialogs, popovers, sheets (authority) |
| TOK-042 | `--radius-artboard` | 4px | Canvas artboard corners (authority) |
| TOK-043–050 | `--space-1..8` | 4, 8, 12, 16, 20, 24, 32, 48px | Authority scale; `--space-8: 48px` resolves the undefined `--space-8` usages legitimately |
| TOK-051 | `--border-width` | 1px | All structural borders |
| TOK-052 | `--control-height` | 32px | Standard controls (authority rows 32–36) |
| TOK-053 | `--control-height-lg` | 36px | Primary buttons, inputs (authority inputs 36, buttons 36–40) |
| TOK-054 | `--hit-area` | 28px min (desktop pointer) | Desktop minimum hit area (approved 28×28; the earlier 32px proposal is superseded) |
| TOK-054a | `--hit-area-standard` | 32×32px | Standard icon buttons (28×28 = compact toolbar icons) |
| TOK-055 | `--hit-area-touch` | 44px min | `(pointer: coarse)` promotion only — mobile/touch targets (WCAG 2.5.8). 44px remains valid here and only here. |
| TOK-056 | `--icon-size` | 16px (dense rows 14px) | Lucide sizing |
| TOK-057 | `--panel-padding` | 16px | Panel/section padding (authority) |

Density contract: workspace rows 32px, list row vertical padding 6–8px, panel section gap `--space-4`, inspector label/control rows on one 32px line, secondary text under values at `--type-secondary`. Density targets are validated by the screenshot review dimensions (density, spacing, alignment — `design-plan-report.md` §8 scoring).

**Touch/media policy (DEC-004, `APPROVED` — user approval, IMP-001 mandate, 2026-12-04):** compact toolbar icons **28×28px**; standard icon buttons **32×32px**; standard input/control height **32px** (`--control-height`); primary action buttons and panel headers **36px** (`--control-height-lg`); desktop minimum hit area **28×28px** (`--hit-area`); mobile/touch targets **44×44px** (`--hit-area-touch`, `(pointer: coarse)` promotion only). 4px-based compact spacing rhythm. This replaces the current blanket 44px desktop minimum (style V7) — no blanket 44px desktop rule; 44px survives only as the touch-target rule — while preserving WCAG 2.5.8 on touch. Canvas space is a priority, but functionality and accessibility are mandatory.

## 9. Accessibility specification (binding; carried from constitution + AGENTS.md)

1. **Contrast:** all text meets WCAG 2.2 AA (4.5:1 body, 3:1 large text/UI components). Validated for the §5.1 Deep Obsidian palette (recomputed 2026-12-04): 31 text/background pairs — all pass; minimum body-text pair 5.15:1 (`--text-muted` on `--elevated`); accent ≥6.48:1 on all surfaces; focus ≥8.09:1; status colours ≥7.05:1 on their washes; artboard vs canvas 17.04:1; canvas distinct from shell (ΔL* 3.73) and panel (ΔL* 3.15); accent indicator vs panel 7.68:1 (WCAG 1.4.11). Script `scripts/derive_deep_obsidian_tokens.py`; results in `AUTHORITY-RECONCILIATION-VALIDATION.md` (supersedes the Dark Technical Studio numbers in `PLAN-VALIDATION-REPORT.md` §3).
2. **Focus visibility:** `:focus-visible` = 2px `--focus` outline with 2px offset (existing structure, new colour); never removed on any component; keyboard focus is always visible on dark surfaces (validated ≥8.09:1).
3. **Colour-independent status:** every state that today is colour-only (CoverageDot WSL-11, AI key dot WSL-05, save dot WSL-07, Lock emoji/colour WSL-09, dimming-only non-approved decisions) must carry text/icon/aria semantics under its Stage 2 contract. No state is communicated by colour alone.
4. **Reduced motion:** `prefers-reduced-motion: reduce` zeroes duration tokens (existing mechanism, retained); Stage 5 adds behavioral fallbacks (state appears without transition).
5. **Display-scale readability:** rem-based type tokens; layout independent-scrolling (`minmax(0,1fr)`, `min-height:0`) keeps content accessible at 150%/200% browser zoom; no fixed-height text containers in chrome.
6. **Touch targets:** per §8 touch policy.
7. **Accent discipline:** accent reserved for selection/focus/approved decisions; Projects' accent-coloured "Open" link (style V12) is a recorded violation to correct in Stage 4's screen specs.

## 10. Resolved and unresolved decisions (Stage 1)

**Resolved here (`APPROVED`):** DEC-001 direction; DEC-016 mechanical press removal; DEC-017 undefined-token disposition; the *structure* of the token table and migration plan.

**`APPROVED` via the IMP-001 authority reconciliation (user approval, IMP-001 mandate, 2026-12-04) — no token file rewrite may proceed on any other basis:**
- DEC-002 — the Deep Obsidian palette anchors and derived token values (§5.1).
- DEC-003 — Inter/IBM Plex Mono replacing the superseded Bricolage/Martian chrome fonts.
- DEC-004 — control dimensions per §8: compact toolbar icons 28×28, standard icon buttons 32×32, controls 32px, primary buttons/panel headers 36px, desktop min hit area 28×28, mobile/touch targets 44×44 only.
- DEC-014 — motion durations 160/120/100ms (+200ms dialogs).
- DEC-018 — theming mechanism: `data-theme="quil-dark"` root attribute, dark-only launch, reserved light structure, no switcher.

## 11. Validation procedure (Stage 1 completion gate)

1. Re-run the contrast script over the final token sheet — every text pair ≥ required ratio; results appended to `PLAN-VALIDATION-REPORT.md`.
2. Token lint green: zero undefined `var(--*)` references in `src/**`; zero raw hex outside `tokens.css` (plus `src/app/colour.ts` user-design swatch seeds, which are page-authored content, not chrome).
3. Render the app against the migrated tokens; screenshot matrix captured; no text clipping, no unreadable pair found in review.
4. `npm run typecheck`, `npm run lint`, `npm test` green.

**Failure conditions:** a contrast pair fails after final value tweaks → adjust the failing pair only, re-run the script, re-record; a component breaks visually with correct tokens → that is a *component defect* (Stage 2 defect class), not a token defect — do not patch tokens to hide it. **Debugging:** classify per Stage 6 §8.5 (token defect = wrong value or missing token; component defect = raw value or wrong reference); investigate `tokens.css` diff first, then the component's style object.

**Gate:** no downstream stage may begin surface styling before the token sheet exists in the migration branch (DEC-002/003/004/014/018 are `APPROVED` — IMP-001 authority reconciliation, 2026-12-04).

**Stage 1 completion status: planning `APPROVED` · implementation `NOT_STARTED` · token values `APPROVED` (Deep Obsidian, IMP-001 reconciliation, 2026-12-04).**
