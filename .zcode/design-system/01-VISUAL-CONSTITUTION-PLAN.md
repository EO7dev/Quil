# Stage 1 — Visual Constitution Plan (Dark Technical Studio)

**Stage:** 1 of 6 · **Status:** `APPROVED` (as a plan; token values `NEEDS_REVIEW` pending one user sign-off — DEC-002)
**Depends on:** DEC-001 (direction, approved), DEC-002/003/004/014 (see `DECISION-AND-RISK-REGISTER.md`)
**Feeds:** Stages 2, 3, 4, 5 — no downstream stage may invent colours, typography, spacing, or surface treatments.

---

## 1. Objective

Replace the superseded Paper/Ink light-first constitution with a **Dark Technical Studio** visual constitution, expressed as a semantic design-token system that (a) validates against WCAG 2.2 AA in the actual application context, (b) reuses the authority's own dark-column values wherever possible, (c) provides a complete migration path from the current `src/ui/tokens.css`, and (d) changes nothing outside the visual layer (product principles, workspace architecture, state contracts are untouched).

## 2. Inputs

| Input | Use |
|---|---|
| `design_plan (2).md` §3 (incl. its dark column) | Baseline palette values, typography, spacing/geometry, forbidden treatments |
| `.zcode/plans/design-constitution-report.md` §3, §8 | Visual rules; source-derived risks (undefined tokens, quiet/ghost variants, colour-only states) |
| `.zcode/plans/style-layout-report.md` §1–§14 (violations V1–V14) | Token audit evidence |
| `src/ui/tokens.css`, `src/ui/base.css` (inspected) | Current token system to migrate |
| `DESIGN_IMPLEMENTATION_CONTRACT.md` §2, §4.1 | Token table, geometry, unresolved theme-sequencing decision |
| `AGENTS.md` UI contract | Tokens-only rule, WCAG 2.2 AA, canvas style isolation — binding |

## 3. Scope

In scope: token architecture, colour system, typography, spacing/geometry, iconography rules, accessibility specification, migration plan, decision register entries. Out of scope: component APIs (Stage 2), layout structure (Stage 3), interaction/motion behavior beyond the duration tokens (Stage 5), any file modification.

## 4. Visual direction — Dark Technical Studio

Principles (binding for every surface):

1. **Dark graphite shell; the artwork is the hero.** Chrome recedes: dark graphite backgrounds, restrained hairline structure, no decoration. The rendered page on the canvas remains the brightest, most structured region of the screen.
2. **Differentiated elevations, achieved structurally.** Surface hierarchy is built from three instruments only: a luminance step between surface levels, a 1px border/separator line, and — only for floating layers (menus, dialogs, popovers, artboard) — a subtle shadow. No gradients, no glassmorphism, no neon, no ornamental cards, no decorative badges, no gratuitous shadows (forbidden list carried over from `design_plan (2).md` §3 verbatim).
3. **Canvas distinct from shell.** The canvas is a *receded* darker surface (the page artboard floats on it), never the same colour as the shell (validated 1.13× luminance step + separator). The current shipped `--canvas-bg: #010007 = --bg` violates this and is replaced.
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
| 3 — Canvas | `--canvas` | Design-mode canvas backdrop (receded, darkest) |
| Artboard | paper (`--canvas-paper`) | The rendered page itself — the one *light* surface in the app; content authored by the project renders on it |

**Canvas-to-shell contrast rationale:** in dark design tools the canvas recedes *below* the chrome so the light artboard reads as the brightest element on screen. `--canvas-paper` is defined as a near-white neutral so generated-page styling (which must not inherit chrome, `AGENTS.md`) starts from an honest paper-like ground consistent with the artwork-first principle.

## 5. Colour system (semantic tokens)

### 5.1 Token table (TOK-001 … TOK-021) — values validated, `NEEDS_REVIEW` (DEC-002)

Values marked ◆ come from the authority's dark column (`design_plan (2).md` §3); others are new values required by the Dark Technical Studio direction, chosen and contrast-validated in this plan (see §9).

| ID | Token | Value | Role |
|---|---|---|---|
| TOK-001 | `--shell` | `#1C1F24` ◆‡ | App background (authority value `#191B1E` deepened for canvas separation — ‡ documented delta) |
| TOK-002 | `--panel` | `#24282D` | Left/right panel surfaces |
| TOK-003 | `--elevated` | `#2C313A` | Popovers, dialogs, dropdowns, floating toolbar |
| TOK-004 | `--canvas` | `#101216` | Design-mode canvas backdrop |
| TOK-005 | `--canvas-paper` | `#F4F4F2` | Artboard/page surface (new; the one light surface) |
| TOK-006 | `--text` | `#F0F1F3` ◆ | Primary text |
| TOK-007 | `--text-secondary` | `#B0B6C0` ◆ | Secondary text |
| TOK-008 | `--text-muted` | `#8A919C` | Tertiary/metadata text (new) |
| TOK-009 | `--border` | `#383C44` ◆ | Structural borders |
| TOK-010 | `--separator` | `#282D33` | Hairline separators (weaker than border; new) |
| TOK-011 | `--hover` | `#30343B` ◆ | Hover fills |
| TOK-012 | `--selected` | `#2B3346` | Selected-row fill (accent-tinted; new) |
| TOK-013 | `--accent` | `#92B0FF` ◆ | Selection, focus, approved-decision emphasis |
| TOK-014 | `--accent-soft` | `#283A61` ◆ | Accent washes (active rows, subtle highlights) |
| TOK-015 | `--accent-on-accent` | `#0E1526` | Text/icons placed on accent fills (new) |
| TOK-016 | `--focus` | `#A8C1FF` | Focus ring (lighter than accent for dark bg; new) |
| TOK-017 | `--danger` | `#FFAAA4` ◆ | Error text/icons |
| TOK-018 | `--danger-bg` | `#4A2320` | Error washes (new) |
| TOK-019 | `--warning` | `#F2C97D` | Warning text/icons (new — Paper/Ink had no warning token; STALE badges need one) |
| TOK-020 | `--warning-bg` | `#463A1F` | Warning washes (new) |
| TOK-021 | `--success` | `#80D7A7` ◆ | Success/complete states |

◆ = value exists in the authority's dark column; ‡ = documented deviation from an authority value, registered in `DECISION-AND-RISK-REGISTER.md` §2 (DEC-002) with rationale (canvas separation).

**States derived from these tokens (no new colours):** disabled = `--text-muted` at 50% opacity on panel + `cursor: not-allowed` (current base.css pattern, retained); active/pressed = `--hover` fill + no transform (mechanical press removed, DEC-016); selected rows = `--selected` fill + 2px `--accent` left inset edge + text semantics (never colour-only — behaviour-report colour-only violations WSL-05/07/09/11 are fixed with text/state semantics under Stage 2 contracts).

### 5.2 Token architecture rules

1. **Semantic names only.** Components reference `--panel`, `--text-secondary`, … never raw hex (existing rule; style report confirms components currently comply except the hardcoded catalog in style §8.4 — migration list §7.3).
2. **Single source of truth:** `src/ui/tokens.css` re-issued as the Dark Technical Studio sheet. `color-scheme: dark` on `:root` (currently present, retained).
3. **Theming mechanism (DEC-018, `NEEDS_REVIEW`):** tokens stay on `:root` with a documented `[data-theme="light"]` *reserve* for the later Paper/Ink light theme; no `prefers-color-scheme` block (the current light block — style V1 — is removed; its values migrate into the reserve structure). No runtime theme switcher ships until the light theme exists.
4. **Tailwind mapping:** the undefined HSL shadcn set (`--background`, `--border`, … in `tailwind.config.js` — style V10) is either mapped to the semantic tokens explicitly or the Tailwind theme block is pruned; decision recorded in the migration plan §7.4. No chrome colour bypasses `tokens.css`.
5. **Generated-page isolation:** `--canvas-paper` and page-authored colours never leak into chrome; chrome tokens never leak into generated pages (`AGENTS.md`). The renderer resolves page properties from project state only.

## 6. Typography (TOK-030 …)

**Decision DEC-003 (`NEEDS_REVIEW`):** adopt the authority typography — **Inter** for chrome, **IBM Plex Mono** for IDs, dimensions, and code — replacing the shipped Bricolage Grotesque + Martian Mono chrome fonts. Both are already installed (`@fontsource/inter`, `@fontsource/ibm-plex-mono` in `package.json`), so no dependency change. Bricolage/Martian packages stay installed until the migration confirms zero imports, then removal is a separate cleanup decision.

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
| Durations 120/180/220/150ms + tooltip delay hardcode (style V13) | Not the authority motion values | TOK-050–053 (Stage 5): 160/120/100ms + 200ms dialogs |
| Radii `4/6/10` | Authority: 6 controls / 8 dialogs / 4 artboard | TOK-040–042 |
| Spacing `--space-1..6` (4–32) | Missing 20 and 48 steps of the authority scale | TOK-043–050 |
| `--target-min: 44px` applied to all desktop controls | Authority: 32–36px pointer hit areas, 44px touch (style V7 conflict) | TOK-054–056 (DEC-004) |
| `--border-3: 3px` mechanical press edge (`base.css` translateY(3px)) | Forbidden mechanical-button treatment; authority forbids it explicitly | Removed (DEC-016); pressed = fill change only |
| `prefers-color-scheme: light` block (style V1) | Contradicts dark-only launch; values ≠ new dark system | Removed; values archived into the DEC-018 reserve structure |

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
| TOK-054 | `--hit-area` | 32px min (pointer) | Toolbar icon hit areas (authority 32–36) |
| TOK-055 | `--hit-area-touch` | 44px min | Touch/coarse-pointer targets (authority; WCAG 2.5.8) |
| TOK-056 | `--icon-size` | 16px (dense rows 14px) | Lucide sizing |
| TOK-057 | `--panel-padding` | 16px | Panel/section padding (authority) |

Density contract: workspace rows 32px, list row vertical padding 6–8px, panel section gap `--space-4`, inspector label/control rows on one 32px line, secondary text under values at `--type-secondary`. Density targets are validated by the screenshot review dimensions (density, spacing, alignment — `design-plan-report.md` §8 scoring).

**Touch/media policy (DEC-004, `NEEDS_REVIEW`):** pointer environments use `--hit-area`; `(pointer: coarse)` media promotes to `--hit-area-touch`. This replaces the current blanket 44px minimum that conflicts with the authority's 32–36px desktop hit areas (style V7) while preserving WCAG 2.5.8 on touch.

## 9. Accessibility specification (binding; carried from constitution + AGENTS.md)

1. **Contrast:** all text meets WCAG 2.2 AA (4.5:1 body, 3:1 large text/UI components). Validated for the §5 palette: 21 text pairs pass, minimum body-text ratio 4.89:1 (`--text-muted` on `--panel`), accent ≥7.3:1, focus ring ≥8.7:1 against its adjacent surfaces. Validation script and results: `PLAN-VALIDATION-REPORT.md` §3.
2. **Focus visibility:** `:focus-visible` = 2px `--focus` outline with 2px offset (existing structure, new colour); never removed on any component; keyboard focus is always visible in dark surfaces (validated ≥8.69:1).
3. **Colour-independent status:** every state that today is colour-only (CoverageDot WSL-11, AI key dot WSL-05, save dot WSL-07, Lock emoji/colour WSL-09, dimming-only non-approved decisions) must carry text/icon/aria semantics under its Stage 2 contract. No state is communicated by colour alone.
4. **Reduced motion:** `prefers-reduced-motion: reduce` zeroes duration tokens (existing mechanism, retained); Stage 5 adds behavioral fallbacks (state appears without transition).
5. **Display-scale readability:** rem-based type tokens; layout independent-scrolling (`minmax(0,1fr)`, `min-height:0`) keeps content accessible at 150%/200% browser zoom; no fixed-height text containers in chrome.
6. **Touch targets:** per §8 touch policy.
7. **Accent discipline:** accent reserved for selection/focus/approved decisions; Projects' accent-coloured "Open" link (style V12) is a recorded violation to correct in Stage 4's screen specs.

## 10. Resolved and unresolved decisions (Stage 1)

**Resolved here (`APPROVED`):** DEC-001 direction; DEC-016 mechanical press removal; DEC-017 undefined-token disposition; the *structure* of the token table and migration plan.

**`NEEDS_REVIEW` (require explicit user approval before any token file rewrite):**
- DEC-002 — exact palette values (§5.1), including the two documented deltas from authority dark-column values (`--shell`, `--canvas`).
- DEC-003 — Inter/IBM Plex Mono replacing Bricolage/Martian as chrome fonts.
- DEC-004 — desktop hit-area 32–36px with coarse-pointer 44px promotion.
- DEC-014 — motion durations 160/120/100ms (+200ms dialogs) replacing 120/180/220/150ms.
- DEC-018 — theming mechanism (dark-only `:root` + reserved light structure, no runtime switcher).

## 11. Validation procedure (Stage 1 completion gate)

1. Re-run the contrast script over the final token sheet — every text pair ≥ required ratio; results appended to `PLAN-VALIDATION-REPORT.md`.
2. Token lint green: zero undefined `var(--*)` references in `src/**`; zero raw hex outside `tokens.css` (plus `src/app/colour.ts` user-design swatch seeds, which are page-authored content, not chrome).
3. Render the app against the migrated tokens; screenshot matrix captured; no text clipping, no unreadable pair found in review.
4. `npm run typecheck`, `npm run lint`, `npm test` green.

**Failure conditions:** a contrast pair fails after final value tweaks → adjust the failing pair only, re-run the script, re-record; a component breaks visually with correct tokens → that is a *component defect* (Stage 2 defect class), not a token defect — do not patch tokens to hide it. **Debugging:** classify per Stage 6 §8.5 (token defect = wrong value or missing token; component defect = raw value or wrong reference); investigate `tokens.css` diff first, then the component's style object.

**Gate:** no downstream stage may begin surface styling before DEC-002/003/004/014/018 are approved and the token sheet exists in the migration branch.

**Stage 1 completion status: planning `APPROVED` · implementation `NOT_STARTED` · token values `NEEDS_REVIEW`.**
