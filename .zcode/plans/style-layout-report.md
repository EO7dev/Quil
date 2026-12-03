# Style & Layout Forensics Report — Quil

Repository: `.`
Stage: 4 of 7 (style-layout-forensic)
Scope: styling implementation, layout mechanics, CSS declarations, design variables, responsive rules, transitions/animations.

**Source basis:** `src/ui/tokens.css` (full read), `src/ui/base.css` (full read), all 15 primitives, all workspace panels, intake-flow, pages, `src/router.tsx`, `src/app/index.tsx`, `tailwind.config.js`, `postcss.config.js`, `package.json`.

Note: the task listed `src/app/pages/` but pages actually live at `src/pages/` (confirmed by `src/router.tsx` imports `./pages/Landing` etc.). `src/app/pages/` does not exist.

---

## 0. Executive summary

- Styling is **inline `style={{...}}` objects** in every component plus a small set of CSS custom properties in `src/ui/tokens.css`. There is **no CSS-in-JS**, **no component-scoped `.css` files**, and **no utility classes applied in JSX** (Tailwind is installed and configured but its classes are not used in any inspected component; `className` is passed through but rarely populated).
- `tailwind.config.js` defines HSL-based theme tokens (`--border`, `--input`, `--ring`, `--background`, `--foreground`, `--primary`, etc.) that are **not defined anywhere in `tokens.css`**, so any Tailwind class using them would resolve to invalid/fallback values.
- Palette is dark-only in intent but `tokens.css` contains a **`@media (prefers-color-scheme: light)` block that flips every colour to light values** — a direct violation of the UI contract ("dark theme only").
- **Undefined tokens are referenced in components:** `--space-0-5` (ToggleGroup), `--accent-ink` (ToggleGroup), `--type-base` (Input), `--space-8` (Landing/Projects/Settings/IntakeFlow).
- **No viewport responsive breakpoints exist anywhere** in components — only `prefers-color-scheme` and `prefers-reduced-motion` media queries. The contract's "desktop first 1100px+" and "responsive to 360px" are not implemented via media queries.
- **No framer-motion usage** in any inspected file (despite being a dependency). Motion is limited to CSS transitions on buttons/switches and JS-driven absolute positioning (Tooltip/Popover/ScreenTabs overflow).
- Contract violations include: `quiet`/`ghost` button variants (contract forbids them), a 36px-tall TopBar undo button (below 44px min target), 20x20px Lock icons (below 40px icon target), hardcoded pixel values in Switch, and `text-transform: uppercase` + letter-spacing on labels.

Full file-by-file findings follow.

---

## 1. Tokens — `src/ui/tokens.css` (full read)

Path: `src/ui/tokens.css` — 153 lines.

### 1.1 Design variables defined on `:root` (lines 15–120)

| Group | Token | Value | Line |
|---|---|---|---|
| Fonts | `--font-grotesk` | `'Bricolage Grotesque', system-ui, sans-serif` | 19 |
| Fonts | `--font-mono` | `'Martian Mono', ui-monospace, monospace` | 20 |
| Type scale | `--type-display` | `2.5rem` | 23 |
| Type scale | `--type-display-lh` | `2.75rem` | 24 |
| Type scale | `--type-title` | `1.375rem` | 25 |
| Type scale | `--type-title-lh` | `1.75rem` | 26 |
| Type scale | `--type-body` | `0.9375rem` | 27 |
| Type scale | `--type-body-lh` | `1.375rem` | 28 |
| Type scale | `--type-control` | `0.8125rem` | 29 |
| Type scale | `--type-control-lh` | `1.125rem` | 30 |
| Type scale | `--type-label` | `0.6875rem` | 31 |
| Type scale | `--type-label-lh` | `1rem` | 32 |
| Type scale | `--type-data` | `0.75rem` | 33 |
| Type scale | `--type-data-lh` | `1.125rem` | 34 |
| Weight | `--weight-display` | `600` | 37 |
| Weight | `--weight-title` | `600` | 38 |
| Weight | `--weight-body` | `450` | 39 |
| Weight | `--weight-control` | `600` | 40 |
| Weight | `--weight-label` | `500` | 41 |
| Tracking | `--tracking-label` | `0.06em` | 42 |
| Backgrounds | `--bg` | `#010007` | 45 |
| Backgrounds | `--surface-1` | `#010c0d` | 46 |
| Backgrounds | `--surface-2` | `#021416` | 47 |
| Backgrounds | `--surface-3` | `#0A0E12` | 48 |
| Backgrounds | `--canvas-bg` | `#010007` | 49 |
| Borders | `--line` | `#1A1F28` | 52 |
| Borders | `--wire` | `#6B665C` | 53 |
| Borders | `--border-1` | `1px` | 54 |
| Borders | `--border-3` | `3px` | 55 |
| Shadows | `--shadow-1` | `0 1px 3px rgba(0,0,0,0.45)` | 58 |
| Shadows | `--shadow-2` | `0 4px 16px rgba(0,0,0,0.55)` | 59 |
| Popover | `--popover-min` | `160px` | 62 |
| Text | `--text` | `#ECEBF3` | 65 |
| Text | `--text-2` | `rgba(236,235,243,0.90)` | 66 |
| Text | `--text-3` | `rgba(236,235,243,0.70)` | 67 |
| Text | `--text-4` | `rgba(236,235,243,0.50)` | 68 |
| Accent | `--accent` | `#06282F` | 71 |
| Accent | `--accent-hover` | `#09343D` | 72 |
| Accent | `--accent-text` | `#ECEBF3` | 73 |
| Accent | `--accent-subtle` | `rgba(6,40,47,0.10)` | 74 |
| Status | `--ok` | `#236C3F` | 77 |
| Status | `--warn` | `#BF7822` | 78 |
| Status | `--danger` | `#9A1616` | 79 |
| Radii | `--radius-control` | `4px` | 82 |
| Radii | `--radius-panel` | `6px` | 83 |
| Radii | `--radius-lg` | `10px` | 84 |
| Spacing | `--space-1` | `4px` | 87 |
| Spacing | `--space-2` | `8px` | 88 |
| Spacing | `--space-3` | `12px` | 89 |
| Spacing | `--space-4` | `16px` | 90 |
| Spacing | `--space-5` | `24px` | 91 |
| Spacing | `--space-6` | `32px` | 92 |
| Easing | `--ease-out` | `cubic-bezier(0.23,1,0.32,1)` | 95 |
| Easing | `--ease-in-out` | `cubic-bezier(0.77,0,0.175,1)` | 96 |
| Duration | `--duration-fast` | `120ms` | 99 |
| Duration | `--duration-normal` | `180ms` | 100 |
| Duration | `--duration-slow` | `220ms` | 101 |
| Focus | `--focus-width` | `2px` | 104 |
| Focus | `--focus-offset` | `2px` | 105 |
| Targets | `--target-min` | `44px` | 108 |
| Targets | `--target-icon` | `40px` | 109 |
| Overlay | `--overlay` | `rgba(0,0,0,0.85)` | 112 |
| Overlay | `--backdrop` | `rgba(0,0,0,0.6)` | 113 |
| Topbar | `--topbar-height` | `48px` | 116 |
| Toast | `--toast-bg` | `#010c0d` | 119 |

### 1.2 `@media (prefers-color-scheme: light)` block (lines 122–144)

Overrides every colour token to **light-theme values** when the OS prefers light. This directly contradicts the UI contract ("dark theme only. Monochrome with no pure white and no pure black"). Values set: `--bg: #EFEBE2`, `--surface-1: #F6F3EC`, `--surface-2: #FBF9F4`, `--surface-3: #E7E2D6`, `--canvas-bg: #EFEBE2`, `--line: #D9D3C5`, `--wire: #857F70`, `--text: #1C1A17`, `--text-2: #55504A`, `--text-3: #6F695D`, `--accent: #06282F` (unchanged), `--accent-hover: #09343D`, `--accent-text: #17120E`, `--accent-subtle`, `--ok`, `--warn`, `--danger`, `--toast-bg: #F6F3EC`.

**Contract violation:** dark-theme-only contract broken by this block.

### 1.3 `@media (prefers-reduced-motion: reduce)` block (lines 146–152)

Sets `--duration-fast`, `--duration-normal`, `--duration-slow` to `0ms`. Good — respects reduced motion.

### 1.4 Undefined tokens referenced by components (confirmed)

| Token | Used in | Status |
|---|---|---|
| `--space-0-5` | `src/ui/primitives/ToggleGroup.tsx:37` padding | **UNDEFINED** |
| `--accent-ink` | `src/ui/primitives/ToggleGroup.tsx:56` color | **UNDEFINED** |
| `--type-base` | `src/ui/primitives/Input.tsx:42` fontSize | **UNDEFINED** |
| `--space-8` | `src/pages/Landing.tsx:29`, `Projects.tsx:60`, `Settings.tsx:59`, `src/app/intake-flow/IntakeFlow.tsx:314` | **UNDEFINED** |
| `--text-100` | `FeatherPen.tsx:4` comment only (actual SVG uses `--text`) | referenced in comment, not used |
| `--quil-accent` | `FeatherPen.tsx:4` comment only (actual SVG uses `--accent`) | referenced in comment, not used |

Note: Stage 2's raw-surface report listed `--space-0-5`, `--accent-ink`, `--type-base` as undefined; `--space-8` is a fourth found during this audit.

---

## 2. Base layer — `src/ui/base.css` (full read)

Path: `src/ui/base.css` — 72 lines.

### 2.1 CSS declarations

- `*, *::before, *::after { box-sizing: border-box; }` (line 7)
- `html, body, #root { min-height: 100%; margin: 0; }` (lines 11–15)
- `body { background: var(--bg); color: var(--text); font-family: var(--font-grotesk); font-size: var(--type-body); line-height: var(--type-body-lh); font-weight: var(--weight-body); -webkit-font-smoothing: antialiased; }` (lines 18–25)
- `h1–h4 { font-family: var(--font-grotesk); font-weight: var(--weight-display); margin: 0; }` (lines 28–34)
- `h1 { font-size: var(--type-display); line-height: var(--type-display-lh); }` (lines 37–39)
- `a { color: inherit; }` (lines 42–43)
- `button:not(:disabled) { transition: transform var(--duration-fast) var(--ease-out), box-shadow var(--duration-fast) var(--ease-out); }` (lines 48–51)
- `button:not(:disabled):active { transform: scale(0.97); }` (lines 54–55) — mechanical press.
- `button:focus-visible { outline: var(--focus-width) solid var(--accent); outline-offset: var(--focus-offset); }` (lines 58–60)
- `button:disabled { opacity: 0.5; cursor: not-allowed; }` (lines 63–65)
- `@media (prefers-reduced-motion: reduce) { button:not(:disabled):active { transform: none; } }` (lines 68–71)

### 2.2 Hardcoded values
None — every value references a token. Comment at line 4 ("Every value below references a token — no raw colours, sizes or shadows.") holds.

---

## 3. Tailwind / PostCSS configuration

### 3.1 `tailwind.config.js` (41 lines)

Path: `tailwind.config.js`

- `darkMode: ["class"]` (line 3) — class-based dark mode, but no `.dark` class mechanism exists in `tokens.css` (only `prefers-color-scheme` media query).
- `content` scans `index.html` and `src/**/*.{ts,tsx}` (lines 4–7).
- `theme.extend.colors` (lines 10–43): maps `border`, `input`, `ring`, `background`, `foreground`, `primary`, `secondary`, `destructive`, `muted`, `accent`, `popover`, `card` to `hsl(var(--*))` tokens.
- `theme.extend.borderRadius` (lines 45–49): `lg: var(--radius)`, `md: calc(var(--radius) - 2px)`, `sm: calc(var(--radius) - 4px)`.
- **Gap:** The HSL tokens (`--border`, `--input`, `--ring`, `--background`, `--foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--destructive`, `--muted`, `--accent`, `--popover`, `--card`, `--radius`) are **not defined in `tokens.css`**. `tokens.css` uses `--line`, `--bg`, `--text`, `--accent`, `--surface-*`, `--radius-*` — a completely different naming scheme. Any Tailwind class using e.g. `bg-background` or `border-border` would resolve `hsl(var(--background))` to an undefined variable.

### 3.2 `postcss.config.js` (5 lines)

Path: `postcss.config.js`

Plugins: `@tailwindcss/postcss` and `autoprefixer`. Tailwind v4 (`@tailwindcss/postcss ^4.3.5`).

### 3.3 `package.json` styling dependencies

Relevant deps: `tailwindcss ^4.3.5`, `@tailwindcss/postcss ^4.3.5`, `autoprefixer ^10.7.0`, `postcss ^8.5.33`, `class-variance-authority ^0.7.1`, `clsx ^2.1.1`, `tailwind-merge ^3.7.1`, `framer-motion ^14.14.0`, `culori ^4.0.2`, `@radix-ui/*` (dialog, popover, dropdown-menu, select, switch, tabs, toggle-group, tooltip, separator, collapsible, scroll-area, slot, toggle). None of the Radix primitives or framer-motion are actually imported in the inspected component files — all components use hand-rolled inline styles instead.

---

## 4. Primitives — `src/ui/primitives/`

All 15 primitives use inline `style={{...}}` objects. `className` is accepted and forwarded but never populated internally. No CSS modules, no styled-components, no Tailwind classes applied inside primitives.

### 4.1 Button — `src/ui/primitives/Button.tsx` (72 lines)

**Variants:** `accent` | `solid` | `quiet` | `ghost` (line 8).

**Inline styles (lines 46–65):**
- `display: 'inline-flex'`, `alignItems: 'center'`, `justifyContent: 'center'`
- `gap: 'var(--space-2)'`
- `minHeight: 'var(--target-min)'` (44px), `minWidth: 'var(--target-min)'` (44px)
- `padding: '0 var(--space-3)'` → `0 16px`
- `background`: accent → `var(--accent)` (#06282F); solid → `var(--surface-2)` (#021416); quiet/ghost → `transparent`
- `color`: accent → `var(--accent-text)`; solid → `var(--text)`; quiet/ghost → `var(--text-2)`
- `border`: quiet/ghost → `'none'`; else `1px solid var(--line)` (#1A1F28)
- `borderRadius: 'var(--radius-control)'` (4px)
- `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-control)'` (0.8125rem), `lineHeight: 'var(--type-control-lh)'`, `fontWeight: 'var(--weight-control)'` (600)
- `cursor`: disabled → `'not-allowed'`; else `'pointer'`
- `outline: 'none'`
- `transition: 'transform var(--duration-fast) var(--ease-out)'`

**Contract violations:**
- `quiet` and `ghost` variants exist — contract: "No outline, ghost or text-only buttons; quiet actions are links." Both render transparent/background-less text buttons.
- The global `base.css` also applies `button:active { transform: scale(0.97) }` on top of Button's own transition — double press effect.

### 4.2 Card — `src/ui/primitives/Card.tsx` (38 lines)

**Inline styles (lines 24–32):**
- `display: 'flex'`, `flexDirection: 'column'`
- `borderRadius: 'var(--radius-panel)'` (6px)
- `background`: level 1 → `var(--surface-1)`; level 2 → `var(--surface-2)`; level 3 → `var(--surface-3)`
- `border: 'var(--border-1) solid var(--line)'` → `1px solid #1A1F28`
- `padding`: padded → `'var(--space-4)'`; else `undefined`

Clean — all tokens, no hardcoded values.

### 4.3 Chip — `src/ui/primitives/Chip.tsx` (62 lines)

**Inline styles (lines 42–55):**
- `display: 'inline-flex'`, `alignItems: 'center'`
- `padding: '0 var(--space-2)'` → `0 8px`
- `minHeight: 'var(--target-min)'` (44px) — oversized for a "small pill"; meets contract target but larger than typical chip.
- `borderRadius: 'var(--radius-control)'` (4px)
- `background`: accent → `var(--accent)`; ok → `var(--ok)` (#236C3F); warn → `var(--warn)` (#BF7822); danger → `var(--danger)` (#9A1616); default → `var(--surface-2)`
- `color`: accent/ok/warn/danger → `var(--accent-text)`; default → `var(--text-2)`
- `fontSize: 'var(--type-label)'` (0.6875rem), `fontFamily: 'var(--font-grotesk)'`, `fontWeight: 'var(--weight-label)'` (500), `letterSpacing: 'var(--tracking-label)'` (0.06em), `textTransform: 'uppercase'`

**Note:** Status chips use `--ok`, `--warn`, `--danger` as backgrounds — contract allows status colours ("--ok/--warn/--danger" exist in tokens). Accent chip uses the single accent.

### 4.4 Collapsible — `src/ui/primitives/Collapsible.tsx` (59 lines)

**Header button styles (lines 24–38):**
- `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-1)'` (4px)
- `background: 'transparent'`, `border: 'none'`
- `color: 'var(--text-2)'`, `cursor: 'pointer'`
- `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`
- `textTransform: 'uppercase'`, `letterSpacing: 'var(--tracking-label)'`
- `padding: 'var(--space-1) var(--space-3)'` → `4px 16px`
- `borderRadius: 'var(--radius-control)'`
- Chevron `span`: `fontSize: 'var(--type-data)'` (0.75rem)

**Content divider (lines 48–52):**
- `marginTop: 'var(--space-2)'`, `borderTop: 'var(--border-1) solid var(--line)'`, `paddingTop: 'var(--space-2)'`

Clean — all tokens.

### 4.5 Input — `src/ui/primitives/Input.tsx` (54 lines)

**Wrapper:** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-1)'`.

**`<input>` styles (lines 34–44):**
- `minHeight: 'var(--target-min)'` (44px)
- `padding: '0 var(--space-3)'` → `0 16px`
- `borderRadius: 'var(--radius-control)'` (4px)
- `border: 1px solid ${error ? 'var(--danger)' : 'var(--line)'}`
- `background: 'var(--surface-1)'`, `color: 'var(--text)'`
- `fontFamily: 'var(--font-grotesk)'`
- `fontSize: 'var(--type-base)'` — **UNDEFINED token**
- `outline: 'none'`

**Error text (line 48):** `fontSize: 'var(--type-data)'`, `color: 'var(--danger)'`.

**Contract violation:** `--type-base` undefined.

### 4.6 Select — `src/ui/primitives/Select.tsx` (47 lines)

**`<select>` styles (lines 27–38):**
- `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-3)'`
- `borderRadius: 'var(--radius-control)'`, `border: 1px solid var(--line)`
- `background: 'var(--surface-1)'`, `color: 'var(--text)'`
- `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-control)'`, `outline: 'none'`
- `cursor`: disabled → `'not-allowed'`; else `'pointer'`

Clean — all tokens.

### 4.7 Separator — `src/ui/primitives/Separator.tsx` (28 lines)

- Horizontal: `display: 'block'`, `width: '100%'`, `height: 'var(--border-1)'` (1px)
- Vertical: `display: 'inline-block'`, `width: 'var(--border-1)'`, `height: '100%'`
- `background: 'var(--line)'`

Clean — all tokens.

### 4.8 Switch — `src/ui/primitives/Switch.tsx` (72 lines)

**Label (lines 23–28):** `display: 'inline-flex'`, `alignItems: 'center'`, `gap: 'var(--space-2)'`, `cursor`.

**Hidden checkbox (lines 37–42):** `width: 0`, `height: 0`, `appearance: 'none'`, `position: 'absolute'`.

**Track span (lines 44–54):**
- `display: 'inline-block'`, `width: 36`, `height: 20` — **hardcoded px, not tokens**
- `background: checked ? 'var(--accent)' : 'var(--line)'`
- `borderRadius: 20` — **hardcoded**
- `transition: 'background-color var(--duration-fast) var(--ease-out)'`
- `position: 'relative'`

**Thumb span (lines 56–67):**
- `position: 'absolute'`, `top: 2`, `left: checked ? 16 : 2` — **hardcoded px**
- `width: 16`, `height: 16` — **hardcoded px**
- `background: 'var(--text)'`, `borderRadius: '50%'`
- `transition: 'transform var(--duration-fast) var(--ease-out), left var(--duration-fast) var(--ease-out)'`

**Contract violations:** Multiple hardcoded pixel sizes (36, 20, 16, 2) bypass tokens. Track height 20px is below `--target-icon` (40px) and `--target-min` (44px) though it's a switch, not a button target.

### 4.9 Tabs — `src/ui/primitives/Tabs.tsx` (115 lines)

**TabsList (lines 49–60):** `display: 'flex'`, `borderBottom: 1px solid var(--line)`, `gap: 'var(--space-1)'`, `paddingBottom: 'var(--space-1)'`.

**TabsTrigger (lines 76–89):**
- `padding: 'var(--space-2) var(--space-3)'`
- `background: isActive ? 'var(--accent)' : 'transparent'`
- `color: isActive ? 'var(--accent-text)' : 'var(--text-2)'`
- `border: 'none'`
- `borderBottom: isActive ? 'var(--border-3) solid var(--accent)' : 'none'` → `3px solid #06282F`
- `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`, `letterSpacing: 'var(--tracking-label)'`, `textTransform: 'uppercase'`, `cursor: 'pointer'`

**TabsContent (lines 106–109):** `paddingTop: 'var(--space-3)'`, `display: value === context.value ? 'block' : 'none'`.

Clean — all tokens. Active state uses accent fill + 3px bottom border.

### 4.10 Textarea — `src/ui/primitives/Textarea.tsx` (57 lines)

**Wrapper:** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-1)'`.

**`<textarea>` styles (lines 36–47):**
- `minHeight: 'var(--target-min)'`, `padding: 'var(--space-3)'`
- `borderRadius: 'var(--radius-control)'`
- `border: 1px solid ${error ? 'var(--danger)' : 'var(--line)'}`
- `background: 'var(--surface-1)'`, `color: 'var(--text)'`
- `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-body)'`, `resize: 'vertical'`, `outline: 'none'`

**Error text:** `fontSize: 'var(--type-data)'`, `color: 'var(--danger)'`.

Clean — all tokens.

### 4.11 ToggleGroup — `src/ui/primitives/ToggleGroup.tsx` (69 lines)

**Container (lines 32–38):** `display: 'inline-flex'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `background: 'var(--surface-1)'`, `padding: 'var(--space-0-5)'` — **UNDEFINED token**.

**Each button (lines 50–61):**
- `flex: 1`, `padding: 'var(--space-1) var(--space-3)'`
- `border: 'none'`, `borderRadius: 'var(--radius-control)'`
- `background: isActive ? 'var(--accent)' : 'transparent'`
- `color: isActive ? 'var(--accent-ink)' : 'var(--text-2)'` — **`--accent-ink` UNDEFINED**
- `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`
- `cursor`: disabled → `'not-allowed'`; else `'pointer'`

**Contract violations:** `--space-0-5` and `--accent-ink` both undefined.

### 4.12 Tooltip — `src/ui/primitives/Tooltip.tsx` (98 lines)

**Trigger wrapper (line 68):** `display: 'inline-flex'`, `position: 'relative'`.

**Tooltip content (lines 76–91):**
- `position: 'absolute'`, `left: x`, `top: y` (JS-computed)
- `background: 'var(--surface-3)'`, `color: 'var(--text)'`
- `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`
- `padding: 'var(--space-1) var(--space-2)'`
- `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`, `fontWeight: 'var(--weight-control)'`
- `whiteSpace: 'nowrap'`, `zIndex: 50`, `pointerEvents: 'none'`

**Positioning offsets (lines 48–59):** `y = triggerRect.top - tooltipRect.height - 8`, `y = triggerRect.bottom + 8`, `x` clamped with `8px` margins — **hardcoded 8px offsets, not tokens**.

**Show delay (line 28):** `setTimeout(..., 150)` — **hardcoded 150ms, not a token**.

**Layout note:** Tooltip is absolutely positioned relative to trigger wrapper; viewport boundary clamping done in JS. `zIndex: 50` hardcoded.

### 4.13 Popover — `src/ui/primitives/Popover.tsx` (81 lines)

**Trigger wrapper (line 57):** `position: 'relative'`, `display: 'inline-block'`.

**Content (lines 65–74):**
- `position: 'absolute'`
- `background: 'var(--surface-1)'`, `border: 1px solid var(--line)`
- `borderRadius: 'var(--radius-panel)'` (6px)
- `boxShadow: 'var(--shadow-2)'` (0 4px 16px rgba(0,0,0,0.55))
- `zIndex: 50`, `minWidth: 'var(--popover-min)'` (160px), `padding: 'var(--space-2)'`

**Positioning (lines 33–46):** JS-computed x/y with viewport clamping, `+6px` below trigger offset (hardcoded), `8px` horizontal clamp margin (hardcoded). `contentRef.style.left/top` set inline via JS (not React style prop).

Clean on tokens; hardcoded JS positioning offsets.

### 4.14 ScrollArea — `src/ui/primitives/ScrollArea.tsx` (22 lines)

- `overflowY: 'auto'`
- `scrollbarWidth: 'thin'` (Firefox)
- `scrollbarColor: 'var(--line) var(--surface-1)'`

Clean — all tokens.

### 4.15 FeatherPen — `src/ui/primitives/FeatherPen.tsx` (79 lines)

Inline SVG with hardcoded geometry proportions. Strokes:
- Feather paths: `stroke="var(--text)"`, `strokeWidth` proportional to size.
- Nib path (line 66): `stroke="var(--accent)"`, `fill="var(--accent)"` — uses the single accent.
- Comment (line 4): references `--text-100` and `--quil-accent` which do not exist.

---

## 5. Workspace panels — `src/app/workspace/`

### 5.1 Shell — `src/app/workspace/Shell.tsx` (179 lines)

Outer container using `react-resizable-panels` (`Group`, `Panel`, `Separator`).

**Root div (lines 62–71):**
- `display: 'flex'`, `flexDirection: 'column'`, `height: '100vh'`
- `background: 'var(--bg)'`, `color: 'var(--text)'`
- `fontFamily: 'var(--font-grotesk)'`, `margin: 0`

**Group (lines 74–80):** `orientation="horizontal"`, `height: '100%'`, `overflow: 'hidden'`, `paddingTop: 48` — **hardcoded 48px** (should be `var(--topbar-height)` = 48px to match TopBar fixed height).

**AI Panel / Panel B (lines 83–98):** `minSize={320}`, `maxSize={360}`, `defaultSize={340}`; `background: 'var(--surface-1)'`, `borderRight: 'var(--border-1) solid var(--line)'`, `display: 'flex'`, `flexDirection: 'column'`, `overflow: 'hidden'`. Sizes are hardcoded numbers (px).

**Separators (lines 100–119, 140–159):** `width: 4` (hardcoded px), `cursor: 'ew-resize'`, `background: 'transparent'`, `position: 'relative'`; inner line `width: 1`, `background: 'var(--line)'`, `position: absolute`, `left: '50%'`, `transform: 'translateX(-50%)'`.

**Canvas Panel / Panel E (lines 122–138):** `minSize={400}`; `display: 'flex'`, `flexDirection: 'column'`, `overflow: 'hidden'`.

**Design Panel / Panel C (lines 162–175):** `minSize={300}`, `defaultSize={320}`; `background: 'var(--surface-1)'`, `borderLeft: 'var(--border-1) solid var(--line)'`.

**Layout mechanics:** 3-panel horizontal resizable layout. Panel B (AI rail, left) 320–360px, Panel E (canvas centre) flexible min 400px, Panel C (design rail, right) 300–340px. `paddingTop: 48` on Group to clear the fixed TopBar. No CSS breakpoints — responsiveness handled only via resizable panel min/max sizes.

### 5.2 CanvasCol — `src/app/workspace/CanvasCol.tsx` (84 lines)

**Outer div (lines 64–72):** `flex: 1`, `minHeight: 0`, `boxSizing: 'border-box'`, `display: 'flex'`, `alignItems: 'center'`, `flexDirection: 'column'`.

Flex column centre region hosting ScreenTabs, ZoomRow, CanvasCard, ToolStrip. No hardcoded values; `flex: 1` and `minHeight: 0` for flex shrinkage.

### 5.3 CanvasCard — `src/app/workspace/CanvasCard.tsx` (346 lines)

**`layoutStyle` record (lines 15–22)** — element layout presets resolved from document props:
- `stack`: `{ display: 'flex', flexDirection: 'column' }`
- `centered`: `{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }`
- `split`: `{ display: 'flex', flexDirection: 'row', gap: 'var(--space-6)' }`
- `grid-2`: `{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 'var(--space-4)' }`
- `grid-3`: `{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 'var(--space-4)' }`
- `list`: `{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }`

All reference tokens.

**Card container (lines 282–294):**
- `flex: 1`, `minHeight: 0`, `maxWidth: 1200` (**hardcoded px**), `width: '100%'`
- `background: 'var(--canvas-bg)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`
- `overflowY: 'auto'`, `margin: '0 auto'`, `position: 'relative'`

**Zoom transform (line 329):** `transform: 'scale(${zoom / 100})'`, `transformOrigin: 'top center'`.

**Section element (lines 85–93):** `borderRadius: 'var(--radius-lg)'` (10px), `minHeight: 80` (**hardcoded px**), `gap`/`padding` resolved via `spacingCss` with `var(--space-4)`/`var(--space-6)` fallbacks, `background` via `colourCss` with `var(--surface-1)` fallback.

**Empty section (lines 101–109):** `border: 'var(--border-1) dashed var(--wire)'`, `borderRadius: 'var(--radius-panel)'`, `padding: 'var(--space-5)'`, `color: 'var(--text-3)'`, `fontSize: 'var(--type-body)'`, `textAlign: 'center'`.

**Heading (line 120):** `color`, `margin: 0`, `fontSize: 'var(--type-display)'` — note: headings always render at `--type-display` (2.5rem) regardless of `props.level`.

**Text (lines 130–137):** `color`, `margin: 0`, `fontSize: 'var(--type-body)'`, `lineHeight` (props or 1.5), `textAlign`.

**Button element (lines 147–160):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-4)'`, `background`/`color` via `colourCss`, `borderRadius` (props or `--radius-control`), `fontSize: 'var(--type-control)'`, `fontWeight` (props or `--weight-control`), `width: 'fit-content'`.

**Card element (lines 170–178):** `gap`, `padding`, `background`, `borderRadius`, `border: 'var(--border-1) solid var(--line)'`.

**Navigation (lines 193–201):** `gap: 'var(--space-4)'`, `padding: 'var(--space-2) var(--space-4)'`, `borderRadius: 'var(--radius-panel)'`, `alignItems: 'center'`.

**Form (lines 217–226):** `gap: 'var(--space-2)'`, `padding: 'var(--space-4)'`, `borderRadius: 'var(--radius-panel)'`, `border`.

**Field input placeholder (line 234):** `minHeight: 'var(--target-icon)'` (40px), `background: 'var(--surface-2)'`, `borderRadius: 'var(--radius-control)'`.

**Submit (lines 239–248):** `minHeight: 'var(--target-min)'`, `background: 'var(--surface-3)'`, `borderRadius: 'var(--radius-control)'`.

**Image (lines 260–269):** `minHeight: 120` (**hardcoded px**), `borderRadius: 'var(--radius-panel)'`, `color: 'var(--text-3)'`, `fontSize: 'var(--type-data)'`.

**Empty page / no screen (lines 298–335):** `padding: 'var(--space-6)'`, `gap: 'var(--space-4)'`, `minHeight: '100%'`, `width: '80%'`, `minHeight: 160` (**hardcoded px**).

**Selected outline (line 69):** `outline: 'var(--focus-width) solid var(--accent)'` — selection uses accent ring.

Hardcoded values: `maxWidth: 1200`, `minHeight: 80` (section), `minHeight: 120` (image), `minHeight: 160` (empty page), `width: '80%'`.

### 5.4 DesignRail — `src/app/workspace/DesignRail.tsx` (56 lines)

**Aside (line 33):** `width: 300`, `minWidth: 300` (**hardcoded px**), `background: 'var(--surface-1)'`, `borderLeft: 'var(--border-1) solid var(--line)'`, `display: 'flex'`, `flexDirection: 'column'`, `overflow: 'hidden'`, `minHeight: 0`.

**Header (line 34):** `display: 'flex'`, `alignItems: 'center'`, `justifyContent: 'space-between'`, `padding: 'var(--space-3) var(--space-4)'`, `borderBottom: 'var(--border-1) solid var(--line)'`, `background: 'var(--surface-2)'`, `minHeight: 'var(--target-min)'` (44px).

**Header button (line 35):** `background: 'transparent'`, `border: 'none'`, `color: 'var(--text)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`, `textTransform: 'uppercase'`, `letterSpacing: 'var(--tracking-label)'`, `cursor: 'pointer'`.

**Page name (line 38):** `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`, `fontFamily: 'var(--font-mono)'`.

**Inner split (lines 40–53):** `flex: 1`, `overflow: 'hidden'`, `display: 'flex'`, `flexDirection: 'column'`; layers pane `flex: '0 0 40%'` (**hardcoded percentage**), `minHeight: 0`, `overflowY: 'auto'`; inspector pane `flex: 1`, `minHeight: 0`, `overflowY: 'auto'`.

Empty state (line 46): `padding: 'var(--space-4)'`, `color: 'var(--text-3)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`, `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-1)'`, `height: '100%'`, `minHeight: 0`.

Hardcoded: `width: 300`, `minWidth: 300`, `flex: '0 0 40%'`.

### 5.5 AIRail — `src/app/workspace/AIRail.tsx` (104 lines)

**Outer div (line 46):** `display: 'flex'`, `flexDirection: 'column'`, `height: '100%'`, `minHeight: 0`.

**Footer (lines 78–88):** `flex: '0 0 auto'`, `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-2)'`, `padding: 'var(--space-2) var(--space-3)'`, `borderTop: 'var(--border-1) solid var(--line)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `color: 'var(--text-3)'`.

**Status dot (lines 92–98):** `width: 8`, `height: 8` (**hardcoded px**), `borderRadius: '50%'`, `background: hasKey ? 'var(--ok)' : 'var(--line)'`, `display: 'inline-block'`.

Uses `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent` primitives and `ScrollArea`. Clean on tokens except hardcoded 8x8 dot.

### 5.6 TopBar — `src/app/workspace/TopBar.tsx` (109 lines)

**Header (lines 62–75):** `position: 'fixed'`, `top: 0`, `left: 0`, `right: 0`, `height: 48` (**hardcoded px**; should be `var(--topbar-height)`), `background: 'var(--bg)'`, `borderBottom: 'var(--border-1) solid var(--line)'`, `display: 'flex'`, `alignItems: 'center'`, `justifyContent: 'space-between'`, `padding: '0 var(--space-6)'`, `zIndex: 100`.

**Brand (line 84):** `fontSize: 'var(--type-title)'`, `fontWeight: 'var(--weight-title)'`, `color: 'var(--text)'`, `letterSpacing: '-0.02em'`.

**Project name pill (line 85):** `gap: 'var(--space-2)'`, `cursor: 'pointer'`, `padding: 'var(--space-1) var(--space-3)'`, `borderRadius: 'var(--radius-panel)'`, `border: 1px solid var(--line)`, `background: 'transparent'`. Name span: `maxWidth: 160px` (**hardcoded**), `overflow: 'hidden'`, `textOverflow: 'ellipsis'`, `whiteSpace: 'nowrap'`.

**Save status pill (line 90):** `gap: 'var(--space-1)'`, `padding: 'var(--space-1) var(--space-3)'`, `background: 'var(--surface-1)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `color: 'var(--text-2)'`. Dot: `width: 6`, `height: 20` (**hardcoded**), `borderRadius: '50%'`, `background: statusIcon`.

**Undo button (line 97):** `minHeight: 36`, `minWidth: 44` (**hardcoded; 36px < 44px min target**), `padding: '0 var(--space-3)'`, `background: 'var(--surface-1)'`, `color: 'var(--text)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `outline: 'none'`. **Contract violation: 36px tall < 44px min target.**

**Buttons:** `Button variant="quiet"` (Redo, Settings) — **contract violation** (quiet/ghost buttons forbidden). `Button variant="accent"` (Preview).

**FeatherPen icons:** `size={16}` (hardcoded).

### 5.7 ZoomRow — `src/app/workspace/ZoomRow.tsx` (13 lines)

**Container (line 6):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-2)'`, `padding: 'var(--space-2) var(--space-4)'`, `background: 'var(--surface-1)'`, `borderBottom: 'var(--border-1) solid var(--line)'`.

**Zoom display (line 8):** `minWidth: '48px'` (**hardcoded px**), `textAlign: 'center'`, `fontSize: 'var(--type-control)'`, `fontFamily: 'var(--font-mono)'`, `color: 'var(--text)'`, `aria-live="polite"`.

**Buttons:** all `variant="quiet"` — **contract violation**. Fit/zoom buttons.

### 5.8 Lock — `src/app/workspace/Lock.tsx` (27 lines)

**Container (line 17):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-2)'`.

**Label (line 18):** `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`, `fontFamily: 'var(--font-mono)'`, `fontWeight: 'var(--weight-label)'`.

**Toggle button (line 19):** `variant="quiet"` — **contract violation**. Icon span: `width: 20`, `height: 20` (**hardcoded; below 40px icon target**), `borderRadius: 'var(--radius-control)'`, `background: locked ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`. Emoji `🔒`/`🔓` used as icon.

**Status text (line 24):** `color: locked ? 'var(--accent)' : 'var(--text-3)'`.

### 5.9 ScopePicker — `src/app/workspace/ScopePicker.tsx` (33 lines)

**Container (line 18):** `padding: 'var(--space-4)'`.

**Label (line 19):** `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`, `fontFamily: 'var(--font-grotesk)'`, `marginBottom: 'var(--space-2)'`. Property span: `color: 'var(--text)'`, `<b>`.

Uses `ToggleGroup` primitive (instance/screen/global). Inherits ToggleGroup's undefined-token issues (`--space-0-5`, `--accent-ink`).

### 5.10 ScreenTabs — `src/app/workspace/ScreenTabs.tsx` (55 lines)

**Container (line 35):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-1)'`, `padding: 'var(--space-2) var(--space-4)'`, `background: 'var(--surface-1)'`, `borderBottom: 1px solid var(--line)`, `overflowX: 'auto'`.

**ScreenTab (lines 15–27):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-1)'`, `padding: 'var(--space-2) var(--space-3)'`, `background: active ? 'var(--accent)' : 'transparent'`, `color: active ? 'var(--accent-text)' : 'var(--text-2)'`, `border: 'none'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`, `letterSpacing: 'var(--tracking-label)'`, `textTransform: 'uppercase'`, `cursor: 'pointer'`.

**Overflow button (line 40):** `minHeight: 'var(--target-min)'`, `minWidth: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: 'transparent'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text)'`, `fontSize: 'var(--type-control)'`, `fontFamily: 'var(--font-mono)'`.

**Add button (line 42):** `background: 'var(--accent)'`, `color: 'var(--accent-text)'`.

**Overflow dropdown (line 44):** `position: 'absolute'`, `top: '100%'`, `left: 0`, `right: 0`, `background: 'var(--surface-1)'`, `border: 1px solid var(--line)`, `boxShadow: 'var(--shadow-2)'`, `zIndex: 50`, `maxHeight: '200px'` (**hardcoded**), `overflowY: 'auto'`, `marginTop: 'var(--space-1)'`.

**CoverageDot (line 10):** `width: 8`, `height: 8` (**hardcoded px**), `borderRadius: '50%'`, `background: color`.

### 5.11 Inspector — `src/app/workspace/Inspector.tsx` (555 lines)

**Outer div (lines 300–311):** `padding: 'var(--space-2)'`, `border: 1px solid var(--line)`, `background: 'var(--surface-1)'`, `borderRadius: 'var(--radius-panel)'`, `boxShadow: 'var(--shadow-2)'`, `overflowY: 'auto'`, `height: '100%'`, `minHeight: 0`, `display: 'flex'`, `flexDirection: 'column'`.

**Header (lines 314–321):** `gap: 'var(--space-2)'`, `paddingBottom: 'var(--space-2)'`, `borderBottom: 1px solid var(--line)`, `marginBottom: 'var(--space-2)'`.

**Kind badge (lines 324–336):** `padding: '0 var(--space-1)'`, `background: 'var(--accent-subtle)'`, `color: 'var(--accent-text)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `fontWeight: 'var(--weight-label)'`.

**Name (lines 340–350):** `fontSize: 'var(--type-body)'`, `color: 'var(--text)'`, `fontWeight: 'var(--weight-body)'`, `overflow: 'hidden'`, `textOverflow: 'ellipsis'`, `whiteSpace: 'nowrap'`, `minWidth: 0`.

**Decision count (lines 363–375):** `color: 'var(--accent)'`, `fontFamily: 'var(--font-mono)'`, `fontWeight: 'var(--weight-label)'`, `marginLeft: 'auto'`.

**Group toggle buttons (lines 384–393, 429–434):** `minHeight: 'var(--target-min)'`, `background: 'transparent'`, `border: 'none'`, `color: 'var(--text)'`, `fontSize: 'var(--type-control)'`, `cursor: 'pointer'`.

**Colour sections (lines 383–419, 403–413):** swatches `width: 'var(--target-min)'`, `height: 'var(--target-min)'` (44x44), `borderRadius: 'var(--radius-control)'`, `border: 1px solid`, `background`.

**Readonly field (line 182):** `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`.

**Segmented control (lines 197–209):** `minHeight: 'var(--target-min)'`, `minWidth: 'var(--target-min)'`, `padding: '0 var(--space-1)'`, `background: shown === option ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`. `gap: 2` (**hardcoded unitless**).

**Select (line 224):** `minHeight: 'var(--target-min)'`, `background: 'var(--surface-1)'`, `color: 'var(--text)'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`.

**Colour target border (line 256):** `1px solid ${... ? 'var(--accent)' : 'var(--line)'}`.

**Input (line 280):** `minHeight: 'var(--target-min)'`, `width: '100%'`, `background: 'var(--surface-1)'`, `color: 'var(--text)'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `padding: '0 var(--space-1)'`. Unit span: `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`.

**Decisions section (lines 454–460):** `background: 'var(--accent-subtle)'`, `borderRadius: 'var(--radius-control)'`, `border: 1px solid var(--accent-subtle)`.

**Error (line 472):** `color: 'var(--text-3)'`, `fontSize: 'var(--type-data)'`, `marginTop: 'var(--space-1)'`, `role="alert"`.

**Footer buttons (lines 507–521, 535–548):** `minHeight: 'var(--target-min)'`, `borderRadius: 'var(--radius-control)'`, `border: 1px solid var(--line)`. Delete button `color: 'var(--danger)'`.

Clean — all tokens, except `gap: 2` hardcoded in segmented control.

### 5.12 LayersPanel — `src/app/workspace/LayersPanel.tsx` (151 lines)

**Container (lines 72–78):** `marginBottom: 'var(--space-2)'`, `padding: 'var(--space-2)'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `background: 'var(--surface-1)'`.

**Layer row (line 92):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-1)'`, `paddingLeft: row.depth * 12` (**hardcoded px multiplier**).

**Select button (lines 98–110):** `flex: 1`, `minHeight: 'var(--target-min)'`, `textAlign: 'left'`, `padding: '0 var(--space-1)'`, `background: selected ? 'var(--accent)' : 'transparent'`, `color`, `border: 'none'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`, `cursor: 'pointer'`.

**Up/down buttons (lines 118–127, 134–143):** `minHeight: 'var(--target-min)'`, `minWidth: 'var(--target-min)'`, `background: 'var(--surface-2)'`, `color: 'var(--text)'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `cursor: 'pointer'`.

Clean except `paddingLeft: row.depth * 12` hardcoded.

### 5.13 ToolStrip — `src/app/workspace/ToolStrip.tsx` (132 lines)

**Outer (line 57):** `position: 'relative'`, `width: '100%'`, `display: 'flex'`, `justifyContent: 'center'`, `paddingTop: 5` (**hardcoded px**), `minHeight: 0`.

**Tool strip (lines 59–68):** `display: 'flex'`, `gap: 'var(--space-1)'`, `background: 'var(--surface-1)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-panel)'`, `boxShadow: 'var(--shadow-1)'`, `padding: 'var(--space-1)'`, `alignItems: 'center'`.

**Tool buttons (lines 79–95):** `minHeight: 'var(--target-min)'`, `minWidth: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: active ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`, `display: 'flex'`, `alignItems: 'center'`, `justifyContent: 'center'`, `gap: 'var(--space-1)'`.

**Insert button (lines 107–124):** `background: 'var(--accent)'`, `color: 'var(--accent-text)'`, `border: 'var(--border-3) solid var(--accent)'` (3px accent ring), `fontFamily: 'var(--font-mono)'`.

Icons: `size={14}` **hardcoded** on all lucide icons.

Clean except `paddingTop: 5` hardcoded.

### 5.14 DecisionDock — `src/app/workspace/DecisionDock.tsx` (63 lines)

**Container (line 32):** `padding: 'var(--space-4)'`.

**Variant rows (line 38):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-2)'`, `padding: 'var(--space-2)'`, `background: active ? 'var(--accent-subtle)' : 'var(--surface-1)'`, `borderRadius: 'var(--radius-control)'`, `cursor: 'pointer'`.

**Text (lines 39–41):** `fontSize: 'var(--type-data)'`, `color`, `fontSize: 'var(--type-body)'`.

**STALE badge (line 41):** `color: 'var(--warn)'`, `marginLeft: 'var(--space-1)'`.

**Button group (line 42):** `display: 'flex'`, `gap: 'var(--space-1)'`, `marginLeft: 'auto'`.

Clean — all tokens.

### 5.15 DecisionList — `src/app/workspace/DecisionList.tsx` (207 lines)

**Container (line 96):** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-3)'`, `padding: 'var(--space-3)'`, `overflowY: 'auto'`, `minHeight: 0`.

**Contradiction cards (lines 116–124):** `padding: 'var(--space-2) var(--space-3)'`, `background: severity === 'warning' ? 'var(--surface-2)' : 'var(--surface-1)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `gap: 'var(--space-1)'`.

**Contradiction icon (line 127):** `color: ... ? 'var(--warn)' : 'var(--text-3)'`, `marginRight: 'var(--space-1)'`.

**Fix button (lines 135–150):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-3)'`, `background: 'var(--surface-3)'`, `color: 'var(--text)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`, `fontWeight: 'var(--weight-control)'`, `cursor: 'pointer'`.

**Decision rows (lines 172–184):** `padding: 'var(--space-2) var(--space-3)'`, `background: 'var(--surface-1)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `textAlign: 'left'`, `opacity: dimmed ? 0.55 : 1` (**hardcoded opacity**), `minHeight: 'var(--target-min)'`.

**Row text (lines 187–201):** `fontSize: 'var(--type-data)'`, `color`, `fontFamily: 'var(--font-mono)'`, `overflow: 'hidden'`, `textOverflow: 'ellipsis'`, `whiteSpace: 'nowrap'`.

Clean except `opacity: 0.55` hardcoded.

### 5.16 BlueprintEditor — `src/app/workspace/BlueprintEditor.tsx` (91 lines)

**Container (line 71):** `padding: 'var(--space-4)'`.

**Element list (line 72):** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-2)'`.

**Element row (line 24):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-1)'`, `padding: 'var(--space-1) var(--space-3)'`, `background: active ? 'var(--accent)' : 'transparent'`, `borderRadius: 'var(--radius-control)'`, `cursor: 'pointer'`, `fontSize: 'var(--type-control)'`, `fontWeight: active ? 'var(--weight-control)' : 'var(--weight-body)'`, `color: active ? 'var(--accent-text)' : 'var(--text)'`.

**Kind badge (line 25):** `fontSize: 'var(--type-data)'`, `color`.

**Move buttons (lines 28–29):** `minHeight: 'var(--target-min)'`, `minWidth: 'var(--target-min)'`, `padding: '0 var(--space-1)'`, `background: 'transparent'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text-3)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`.

**Kind select (line 30):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: 'var(--surface-1)'`, `border: 1px solid var(--line)`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`, `cursor: 'pointer'`.

**Remove button (line 35):** `padding: 'var(--space-1)'`, `background: 'transparent'`, `border: 'none'`, `color: 'var(--text-3)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`, `cursor: 'pointer'`.

**Approve button (line 87):** `Button variant="accent"`.

Clean — all tokens.

### 5.17 GeneratePanel — `src/app/workspace/GeneratePanel.tsx` (390 lines)

**Container (line 247):** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-3)'`, `padding: 'var(--space-3)'`, `overflowY: 'auto'`, `minHeight: 0`.

**Header (lines 248–255):** `display: 'flex'`, `alignItems: 'baseline'`, `justifyContent: 'space-between'`. Label: `fontSize: 'var(--type-label)'`, `color: 'var(--text-3)'`, `textTransform: 'uppercase'`, `letterSpacing: 'var(--tracking-label)'`, `fontFamily: 'var(--font-mono)'`. Count: `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `aria-live="polite"`.

**Target chip (lines 274–288):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: selected ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontFamily: 'var(--font-mono)'`, `fontSize: 'var(--type-data)'`, `cursor: 'pointer'`.

**Prompt label (line 294):** `fontSize: 'var(--type-label)'`, `color: 'var(--text-3)'`, `textTransform: 'uppercase'`, `letterSpacing: 'var(--tracking-label)'`.

**Instruction input (line 303):** `minHeight: 'var(--target-min)'`, `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text)'`, `padding: '0 var(--space-2)'`, `fontFamily: 'var(--font-grotesk)'`, `fontSize: 'var(--type-body)'`.

**Scope buttons (lines 316–326):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: scope === choice ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontFamily: 'var(--font-mono)'`, `fontSize: 'var(--type-data)'`, `cursor: 'pointer'`.

**Generate button:** `Button variant="accent"`.

**Error (line 343):** `padding: 'var(--space-2) var(--space-3)'`, `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--danger)'`, `color: 'var(--text)'`, `fontSize: 'var(--type-data)'`, `borderRadius: 'var(--radius-control)'`, `role="alert"`.

**Stale notice (line 349):** `fontSize: 'var(--type-data)'`, `color: 'var(--warn)'`.

**Trail (lines 376–387):** `gap: 'var(--space-1)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `color: outcome === 'approved' ? 'var(--ok)' : 'var(--text-3)'`, `textOverflow: 'ellipsis'`, `whiteSpace: 'nowrap'`.

**Constant:** `MAX_INSTRUCTION_CHARS = 280` (line 43) — hardcoded number, not a styling token but a behaviour bound.

Clean on styling tokens.

### 5.18 SitemapBoard — `src/app/workspace/SitemapBoard.tsx` (63 lines)

**ScreenRow (line 23):** `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-1)'`, `padding: 'var(--space-1) var(--space-3)'`, `background: active ? 'var(--accent)' : 'transparent'`, `borderRadius: 'var(--radius-control)'`, `cursor: 'pointer'`, `fontSize: 'var(--type-control)'`, `fontWeight`, `color: active ? 'var(--accent-text)' : 'var(--text)'`.

**Coverage dot (line 24):** `fontSize: 'var(--type-data)'`, `color`.

**Move buttons (lines 26–27):** `padding: 'var(--space-1)'`, `background: 'transparent'`, `border: 'none'`, `color: 'var(--text-3)'`, `cursor: 'pointer'`, `fontSize: 'var(--type-data)'`.

**Container (line 50):** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-2)'`.

Clean — all tokens.

---

## 6. Intake-flow — `src/app/intake-flow/`

### 6.1 IntakeFlow — `src/app/intake-flow/IntakeFlow.tsx` (475 lines)

**Key gate card (lines 313–336):** `minHeight: '100vh'`, `display: 'flex'`, `alignItems: 'center'`, `justifyContent: 'center'`, `background: 'var(--bg)'`, `color: 'var(--text)'`, `fontFamily: 'var(--font-grotesk)'`. Card: `padded`, `maxWidth: 460` (**hardcoded px**), `textAlign: 'center'`. H1: `fontSize: 'var(--type-title)'`, `fontWeight: 'var(--weight-title)'`, `margin: '0 0 var(--space-2)'`. Body: `fontSize: 'var(--type-body)'`, `color: 'var(--text-3)'`, `marginBottom: 'var(--space-6)'`. Button group: `display: 'flex'`, `gap: 'var(--space-2)'`, `justifyContent: 'center'`.

**Questions (lines 338–376):** `minHeight: '100vh'`, `background: 'var(--bg)'`, `color: 'var(--text)'`, `fontFamily: 'var(--font-grotesk)'`, `display: 'flex'`, `flexDirection: 'column'`. Header: `padding: 'var(--space-4) var(--space-6)'`, `borderBottom: 'var(--border-1) solid var(--line)'`. Content: `padding: 'var(--space-6)'`, `flex: 1`, `overflowY: 'auto'`, `maxWidth: 640` (**hardcoded**), `margin: '0 auto'`. Question H1: `fontSize: 'var(--type-title)'`, `lineHeight: 'var(--type-title-lh)'`. Error box: `padding: 'var(--space-2) var(--space-3)'`, `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--danger)'`, `color: 'var(--text)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`, `marginBottom: 'var(--space-4)'`. Option buttons: `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-3)'`, `background: 'var(--surface-2)'`, `color: 'var(--text)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`, `textAlign: 'left'`. Form: `display: 'flex'`, `gap: 'var(--space-2)'`. Input: `flex: 1`, `minHeight: 'var(--target-min)'`, `background: 'var(--surface-1)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text)'`, `padding: '0 var(--space-3)'`, `fontSize: 'var(--type-body)'`.

**Stack (lines 378–458):** Same page shell. Page cards: `marginBottom: 'var(--space-3)'`, `border: 'var(--border-1) solid var(--line)'`. Row: `gap: 'var(--space-3)'`. Number: `width: 20` (**hardcoded**), `fontFamily: 'var(--font-mono)'`, `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`. Name: `fontSize: 'var(--type-body)'`, `fontWeight: 'var(--weight-body)'`. Purpose: `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`, `marginLeft: 'var(--space-2)'`. Reorder buttons: `minHeight: 'var(--target-icon)'`, `minWidth: 'var(--target-icon)'`, `borderRadius: 'var(--radius-control)'`, `padding: '0 var(--space-1)'`, `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-grotesk)'`. Add inputs: `flex: 1`, `minHeight: 'var(--target-min)'`, `borderRadius: 'var(--radius-control)'`, `padding: '0 var(--space-3)'`, `fontSize: 'var(--type-body)'`.

**Done (lines 460–470):** `maxWidth: 420` (**hardcoded**), `textAlign: 'center'`.

Hardcoded: `maxWidth: 460`, `maxWidth: 640`, `maxWidth: 420`, `width: 20`, `minHeight: '100vh'`. `--space-8` referenced at line 314 (`padding: 'var(--space-8) var(--space-4)'`) — **UNDEFINED**.

### 6.2 SpecFlow — `src/app/intake-flow/SpecFlow.tsx` (536 lines)

Uses `Card`, `Button`, `Chip` primitives. All inline styles reference tokens:
- `minHeight: 'var(--target-min)'` on inputs/buttons.
- `background: 'var(--surface-1)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`.
- Error boxes: `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--danger)'`.
- Status text: `color: 'var(--ok)'` (✓ confirmed), `color: 'var(--text-3)'`, `fontFamily: 'var(--font-mono)'`.

No hardcoded pixel styling values found beyond layout constants. `MAX_INSTRUCTION_CHARS` is not in this file (it's in GeneratePanel).

### 6.3 SpecPanel — `src/app/intake-flow/SpecPanel.tsx` (461 lines)

**Container (line 124):** `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-3)'`, `padding: 'var(--space-3)'`, `overflowY: 'auto'`, `minHeight: 0`.

**Screen switcher (lines 126–148):** `display: 'flex'`, `gap: 'var(--space-1)'`, `flexWrap: 'wrap'`. Buttons: `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: active ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-data)'`, `cursor: 'pointer'`.

**Header (lines 150–159):** `alignItems: 'baseline'`, `justifyContent: 'space-between'`. Label: `fontSize: 'var(--type-label)'`, `color: 'var(--text-3)'`, `textTransform: 'uppercase'`, `letterSpacing: 'var(--tracking-label)'`, `fontFamily: 'var(--font-mono)'`. Coverage: `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `aria-live="polite"`.

**Error (line 162):** `padding: 'var(--space-2) var(--space-3)'`, `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--danger)'`, `color: 'var(--text)'`, `fontSize: 'var(--type-data)'`, `borderRadius: 'var(--radius-control)'`, `role="alert"`.

**Quality issues (lines 186–191):** `fontSize: 'var(--type-data)'`, `color: 'var(--warn)'`.

**FrameRow (lines 258–268):** `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `background: 'var(--surface-1)'`, `padding: 'var(--space-2) var(--space-3)'`, `display: 'flex'`, `flexDirection: 'column'`, `gap: 'var(--space-1)'`. Label: `fontSize: 'var(--type-body)'`, `color: 'var(--text)'`, `fontWeight: 'var(--weight-body)'`. Meta: `fontSize: 'var(--type-data)'`, `fontFamily: 'var(--font-mono)'`, `color: 'var(--text-3)'`. Status: `color: STATUS_COLOR[...]` (`--ok`, `--warn`, `--accent`, `--text-3`).

**Purpose (line 280):** `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`.

**Edit inputs/selects (lines 285–321):** `minHeight: 'var(--target-min)'`, `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text)'`, `padding: '0 var(--space-2)'`, `fontFamily: 'var(--font-grotesk)'` or `'var(--font-mono)'`, `fontSize: 'var(--type-data)'`.

**MiniButton (lines 364–377):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-2)'`, `background: 'var(--surface-2)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `color: disabled ? 'var(--text-3)' : 'var(--text)'`, `fontFamily: 'var(--font-mono)'`, `fontSize: 'var(--type-data)'`, `cursor`.

**AddFrame (lines 388–417):** inputs `width: 120` (**hardcoded**), `minWidth: 140` (**hardcoded**), `minHeight: 'var(--target-min)'`, `borderRadius: 'var(--radius-control)'`, `padding: '0 var(--space-2)'`, `fontSize: 'var(--type-data)'`.

**AddElement (lines 433–458):** inputs `width: 120` (**hardcoded**), `flex: 1`, `minHeight: 'var(--target-min)'`.

Hardcoded: `width: 120`, `minWidth: 140`.

---

## 7. Pages — `src/pages/`

### 7.1 Landing — `src/pages/Landing.tsx` (86 lines)

**Root (lines 16–27):** `minHeight: '100vh'`, `background: 'var(--bg)'`, `color: 'var(--text)'`, `fontFamily: 'var(--font-grotesk)'`, `lineHeight: 'var(--type-body-lh)'`, `display: 'flex'`, `flexDirection: 'column'`, `alignItems: 'center'`, `justifyContent: 'center'`.

**Inner (line 29):** `textAlign: 'center'`, `padding: 'var(--space-8) var(--space-4)'` — **`--space-8` UNDEFINED**.

**Logo row (lines 30–36):** `display: 'inline-flex'`, `alignItems: 'center'`, `gap: 'var(--space-2)'`, `marginBottom: 'var(--space-6)'`. FeatherPen `size={40}` (**hardcoded**).

**Brand name (lines 40–46):** `fontSize: 'var(--type-title)'`, `fontWeight: 'var(--weight-title)'`, `color: 'var(--text)'`.

**H1 (lines 50–62):** `fontSize: 'var(--type-display)'`, `fontWeight: 'var(--weight-title)'`, `margin: '0 0 var(--space-6)'`, `lineHeight: 'var(--type-display-lh)'`, `maxWidth: 640` (**hardcoded**), `marginLeft: 'auto'`, `marginRight: 'auto'`.

**Lead paragraph (lines 64–71):** `fontSize: 'var(--type-body)'`, `color: 'var(--text-2)'`, `maxWidth: 640` (**hardcoded**), `margin: '0 auto var(--space-6)'`.

**Button group (line 76):** `display: 'flex'`, `gap: 'var(--space-3)'`, `justifyContent: 'center'`, `flexWrap: 'wrap'`.

Buttons: `variant={href === '/new' ? 'accent' : 'quiet'}` — **`quiet` variant contract violation**.

Hardcoded: `maxWidth: 640` (x2), `size={40}`, `padding: 'var(--space-8) ...'` (undefined token).

### 7.2 Projects — `src/pages/Projects.tsx` (128 lines)

**Root (lines 36–42):** `minHeight: '100vh'`, `background: 'var(--bg)'`, `color: 'var(--text)'`, `fontFamily: 'var(--font-grotesk)'`.

**Header (lines 44–58):** `padding: 'var(--space-4) var(--space-8)'` — **`--space-8` UNDEFINED**. `display: 'flex'`, `alignItems: 'center'`, `gap: 'var(--space-3)'`, `borderBottom: var(--border-1) solid var(--line)`. Spacer: `flex: 1`.

**Content (line 60):** `padding: 'var(--space-8)'` — **`--space-8` UNDEFINED**.

**Action row (line 61):** `gap: 'var(--space-3)'`, `marginBottom: 'var(--space-6)'`. H1: `fontSize: 'var(--type-display)'`, `fontWeight: 'var(--weight-title)'`.

**Error (lines 69–82):** `padding: 'var(--space-2) var(--space-3)'`, `background: 'var(--surface-2)'`, `border: var(--border-1) solid var(--danger)`, `color: 'var(--text)'`, `fontSize: 'var(--type-body)'`, `marginBottom: 'var(--space-6)'`, `borderRadius: 'var(--radius-panel)'`.

**Empty card (line 85):** `maxWidth: 500` (**hardcoded**), `textAlign: 'center'`. Text: `color: 'var(--text-3)'`, `fontSize: 'var(--type-body)'`.

**Table (lines 90–91):** `width: '100%'`, `borderCollapse: 'collapse'`. Header row: `textAlign: 'left'`, `borderBottom: 'var(--border-1) solid var(--line)'`, `marginBottom: 'var(--space-2)'`. Header cells: `padding: 'var(--space-2) 0'`, `fontSize: 'var(--type-label)'`, `color: 'var(--text-3)'`, `fontWeight: 'var(--weight-label)'`. Body rows: `borderBottom: 'var(--border-1) solid var(--surface-3)'`. Cells: `padding: 'var(--space-3) 0'`, `fontSize: 'var(--type-body)'`, `color: 'var(--text)'`.

**Open button (lines 104–114):** `background: 'transparent'`, `border: 'none'`, `color: 'var(--accent)'`, `fontSize: 'var(--type-body)'`, `fontFamily: 'var(--font-grotesk)'`, `fontWeight: 'var(--weight-body)'`, `cursor: 'pointer'`, `padding: '0 var(--space-2)'`. — Accent-coloured text link used for navigation ("Open"); contract reserves accent for decisions/selection/focus only, though links are the sanctioned "quiet action" pattern.

Hardcoded: `maxWidth: 500`, `maxWidth: 700` (line 89). `--space-8` undefined (x3).

### 7.3 Settings — `src/pages/Settings.tsx` (170 lines)

**Root (lines 39–44):** `minHeight: '100vh'`, `background: 'var(--bg)'`, `color: 'var(--text)'`, `fontFamily: 'var(--font-grotesk)'`.

**Header (lines 46–57):** `padding: 'var(--space-4) var(--space-8)'` — **`--space-8` UNDEFINED**. `borderBottom: 'var(--border-1) solid var(--line)'`. Brand: `fontSize: 'var(--type-title)'`, `fontWeight: 'var(--weight-title)'`. Spacer: `flex: 1`.

**Content (line 59):** `padding: 'var(--space-8)'` — **`--space-8` UNDEFINED**. `maxWidth: 640` (**hardcoded**).

H1: `fontSize: 'var(--type-display)'`, `fontWeight: 'var(--weight-title)'`, `margin: '0 0 var(--space-2)'`. Lead: `fontSize: 'var(--type-body)'`, `color: 'var(--text-3)'`, `margin: '0 0 var(--space-8)'` — **undefined token**.

**Field groups (lines 68–123):** `gap: 'var(--space-4')` / `gap: 'var(--space-1)'`. Labels: `fontSize: 'var(--type-label)'`, `color: 'var(--text-2)'`, `textTransform: 'uppercase'`, `letterSpacing: 'var(--tracking-label)'`.

Inputs: `minHeight: 'var(--target-min)'`, `background: 'var(--surface-1)'`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `color: 'var(--text)'`, `padding: '0 var(--space-3)'`, `fontFamily: 'var(--font-mono)'`, `fontSize: 'var(--type-body)'`.

Hint (line 120): `fontSize: 'var(--type-data)'`, `color: 'var(--text-3)'`.

**Save/Clear buttons (lines 126–162):** `minHeight: 'var(--target-min)'`, `padding: '0 var(--space-4)'` / `'0 var(--space-3)'`, `background: canSave ? 'var(--accent)' : 'var(--surface-2)'`, `color`, `border: 'var(--border-1) solid var(--line)'`, `borderRadius: 'var(--radius-control)'`, `fontSize: 'var(--type-control)'`, `fontWeight: 'var(--weight-control)'`, `cursor`. Clear: `color: 'var(--danger)'`, `background: 'transparent'`.

**Status (line 162):** `fontSize: 'var(--type-data)'`, `color: saved ? 'var(--ok)' : 'var(--text-3)'`, `aria-live="polite"`.

Hardcoded: `maxWidth: 640`. `--space-8` undefined (x3).

### 7.4 Workspace — `src/pages/Workspace.tsx` (51 lines)

Pure routing wrapper; renders `<Shell key={projectId} projectId={projectId} />`. Error card: `maxWidth: 480` (**hardcoded**), H1 `var(--type-title)`, body `var(--type-body)` / `var(--text-3)`. No independent styling beyond delegating to Shell.

### 7.5 `src/app/router.tsx` and `src/app/index.tsx`

`router.tsx` — no styling (route declarations only).
`index.tsx` — imports fonts (`@fontsource/bricolage-grotesque`, `@fontsource/martian-mono`), `tokens.css`, `base.css`. No inline styles.

---

## 8. Layout mechanics (cross-file)

### 8.1 Flexbox
Used pervasively as the primary layout primitive:
- `Shell`: root `flex column`; Group `orientation="horizontal"`; panels `flex column`.
- `CanvasCol`: `flex column` with `alignItems: 'center'`.
- `CanvasCard`: container `flex column`; sections use `layoutStyle` (stack/centered/split/grid-2/grid-3/list).
- `DesignRail`: aside `flex column`; inner split `flex column` with `flex: '0 0 40%'` / `flex: 1`.
- `AIRail`, `GeneratePanel`, `SpecPanel`, `DecisionList`, `SpecFlow`, `IntakeFlow`, `Tooltip`, `Collapsible`, `Input`, `Textarea`, `Switch`, `Button`, `Chip`, `Card`, `Separator`, `TabsList`, `ScreenTabs`, `LayersPanel`, `ToolStrip`, `ZoomRow`, `Lock`, `ScopePicker`, `TopBar`, `Landing`, `Projects`, `Settings` — all `display: 'flex'` with `flexDirection: 'column'` or `'row'`.

### 8.2 Grid
Only in `CanvasCard.layoutStyle` (`grid-2`, `grid-3` with `repeat(2, 1fr)` / `repeat(3, 1fr)`). These are element-layout presets resolved from document props, not chrome. No CSS Grid used for chrome layout.

### 8.3 Positioning
- `TopBar`: `position: fixed`, `top: 0`, `left: 0`, `right: 0`, `zIndex: 100`.
- `Tooltip`: trigger `position: relative`; tooltip `position: absolute` with JS-computed `left`/`top`, `zIndex: 50`.
- `Popover`: trigger `position: relative`; content `position: absolute`, `zIndex: 50`, JS-computed `left`/`top` via `contentRef.style`.
- `ScreenTabs` overflow dropdown: `position: absolute`, `top: '100%'`, `zIndex: 50`.
- `CanvasCard` container: `position: relative`; zoom via `transform: scale(...)`.
- `Switch`: checkbox `position: absolute`; thumb `position: absolute`.
- `Shell` separators: inner line `position: absolute`, `left: '50%'`, `transform: 'translateX(-50%)'`.

### 8.4 Sizing & constraints
- `--target-min` (44px) applied to buttons, inputs, selects, chips, toggle buttons, layer rows, mini buttons, screen tabs, scope chips, etc. — generally respected in chrome.
- `--target-icon` (40px) applied to reorder arrows, field placeholders.
- Hardcoded sizes that bypass tokens: `minHeight: 80` (CanvasCard section), `minHeight: 120` (image), `minHeight: 160` (empty page), `maxWidth: 1200` (canvas), `width: 300`/`minWidth: 300` (DesignRail), `height: 48` (TopBar), `paddingTop: 48` (Shell Group), `width: 48px` (ZoomRow display), `width: 20`/`height: 20` (Lock icon), `width: 36`/`height: 20`/`width: 16`/`height: 16` (Switch track/thumb), `top: 2`/`left: 16|2` (Switch thumb), `paddingLeft: depth * 12` (LayersPanel), `paddingTop: 5` (ToolStrip), `width: 120`/`minWidth: 140` (SpecPanel AddFrame/AddElement), `maxWidth: 460/640/420/500/700/480` (pages), `size={40/24/16/14}` (FeatherPen/icons), `maxHeight: '200px'` (ScreenTabs overflow).

### 8.5 Stacking contexts
`zIndex: 50` on Tooltip, Popover, ScreenTabs overflow; `zIndex: 100` on TopBar. No formal stacking-context strategy (no `isolate`, no consistent z-index scale).

### 8.6 Overflow / scroll
`overflowY: 'auto'` on CanvasCard container, Inspector, SpecPanel, GeneratePanel, DecisionList, LayersPanel (implicit), AIRail tabs content, IntakeFlow questions/stack. `overflowX: 'auto'` on ScreenTabs. `scrollbarWidth: 'thin'`, `scrollbarColor` on ScrollArea. `overflow: 'hidden'` on Shell panels/Group, DesignRail inner.

---

## 9. Responsive rules (media queries / viewport conditionals)

**No viewport breakpoint media queries exist anywhere in the inspected source.** The UI contract requires "Workspace is desktop first (1100px and up)" and "Landing and sign-in are responsive to 360px", but there are no `@media (min-width: ...)` or `@media (max-width: ...)` rules in any component, `tokens.css`, or `base.css`.

Media queries that DO exist:
- `tokens.css:122` — `@media (prefers-color-scheme: light)` → light theme override (contract violation).
- `tokens.css:146` — `@media (prefers-reduced-motion: reduce)` → durations to 0ms.
- `base.css:68` — `@media (prefers-reduced-motion: reduce)` → button press transform none.

Responsiveness is achieved only through:
- `react-resizable-panels` min/max sizes (Shell panels).
- `flex: 1`, `minWidth`, `maxWidth` constraints.
- `overflowX: 'auto'` / `overflowY: 'auto'` on containers.
- `flexWrap: 'wrap'` on SpecPanel screen switcher and Landing button group.

No container queries, no `clamp()`, no viewport-relative units (`vw`/`vh` except `height: '100vh'` on page shells).

---

## 10. Transitions & animations

### 10.1 CSS transitions
- `base.css:49–51` — `button:not(:disabled) { transition: transform var(--duration-fast) var(--ease-out), box-shadow var(--duration-fast) var(--ease-out); }`
- `base.css:54–55` — `button:not(:disabled):active { transform: scale(0.97); }` (mechanical press)
- `Button.tsx:64` — `transition: 'transform var(--duration-fast) var(--ease-out)'` (inline, duplicates base.css)
- `Switch.tsx:51–52` — `transition: 'background-color var(--duration-fast) var(--ease-out)'` (track)
- `Switch.tsx:65–66` — `transition: 'transform var(--duration-fast) var(--ease-out), left var(--duration-fast) var(--ease-out)'` (thumb)

All use `--duration-fast` (120ms) and `--ease-out`. `prefers-reduced-motion` zeroes durations in `tokens.css` and `base.css`.

### 10.2 Keyframes / animation
**None found.** No `@keyframes` in `tokens.css`, `base.css`, or any component. No `animation` property anywhere.

### 10.3 framer-motion
`framer-motion ^14.14.0` is a dependency (package.json) but **not imported in any inspected file**. Zero framer-motion usage in primitives, workspace panels, intake-flow, or pages.

### 10.4 JS-driven motion
- `Tooltip.tsx:28` — `setTimeout(..., 150)` show delay (hardcoded 150ms, not a token).
- `Tooltip.tsx:41–63` — `useEffect` recomputes `x`/`y` on open via `getBoundingClientRect`; sets `left`/`top` via React state.
- `Popover.tsx:24–50` — `useEffect` computes `x`/`y`, sets `contentRef.style.left/top` directly (imperative DOM write).
- `ScreenTabs.tsx:44` — overflow dropdown opens/closes via state (`overflowOpen`), no animation.
- `CanvasCard.tsx:329` — `transform: scale(zoom / 100)` zoom, no transition on scale change.

---

## 11. Design variables defined — `src/ui/tokens.css` and `src/ui/base.css`

### 11.1 `tokens.css` (`:root`, 103 tokens)
All listed in section 1.1. Categories: fonts (2), type scale (12), weight/tracking (6), backgrounds (5), borders (3), shadows (2), popover (1), text (4), accent (4), status (3), radii (3), spacing (6), easing (2), duration (3), focus (2), targets (2), overlay/backdrop (2), topbar (1), toast (1).

### 11.2 `base.css`
Defines zero new tokens; consumes `--bg`, `--text`, `--font-grotesk`, `--type-body`, `--type-body-lh`, `--weight-body`, `--font-grotesk`, `--weight-display`, `--type-display`, `--type-display-lh`, `--duration-fast`, `--ease-out`, `--focus-width`, `--focus-offset`, `--accent`.

---

## 12. Contract violations (against UI contract)

| # | Violation | Location | Severity |
|---|---|---|---|
| 1 | **Light theme** — `@media (prefers-color-scheme: light)` overrides all colours to light values | `tokens.css:122–144` | High (contract: "dark theme only") |
| 2 | **`--space-8` undefined** but used for padding/maxWidth | `Landing.tsx:29`, `Projects.tsx:60`, `Settings.tsx:59`, `IntakeFlow.tsx:314`, `Settings.tsx:64` | Medium |
| 3 | **`--space-0-5` undefined** | `ToggleGroup.tsx:37` | Medium |
| 4 | **`--accent-ink` undefined** | `ToggleGroup.tsx:56` | Medium |
| 5 | **`--type-base` undefined** | `Input.tsx:42` | Medium |
| 6 | **`quiet`/`ghost` button variants** — contract forbids ghost/text-only buttons | `Button.tsx:8` (defines), `TopBar.tsx:101,103` (uses quiet), `ZoomRow.tsx` (all quiet), `Lock.tsx:19` (quiet), `Landing.tsx:79` (quiet), `Settings.tsx` (Save can be quiet-like when disabled) | High |
| 7 | **TopBar undo button 36px tall** — below 44px `--target-min` | `TopBar.tsx:97` (`minHeight: 36`) | High (44px min target) |
| 8 | **Lock icon 20x20px** — below 40px `--target-icon` | `Lock.tsx:20` (`width: 20, height: 20`) | Medium |
| 9 | **Switch hardcoded pixels** (36, 20, 16, 2) bypass tokens | `Switch.tsx:47–63` | Medium |
| 10 | **Tailwind HSL tokens** (`--border`, `--background`, `--radius`, etc.) referenced in `tailwind.config.js` but not defined in `tokens.css` | `tailwind.config.js:10–49` | Medium |
| 11 | **No viewport responsive breakpoints** — contract requires desktop-first 1100px+ and 360px-responsive landing | All component files | Medium |
| 12 | **Accent used for navigation "Open" link** — contract: accent reserved for decisions/selection/focus | `Projects.tsx:107` (`color: 'var(--accent)'`) | Low |
| 13 | **Tooltip show delay 150ms hardcoded** — not a duration token | `Tooltip.tsx:28` | Low |
| 14 | **`text-transform: uppercase` + tracking on labels** — present but contract doesn't forbid; noted for consistency | `Chip.tsx:54`, `ToggleGroup.tsx:56`, `Tabs.tsx:86`, `TopBar.tsx:35`, `SpecPanel.tsx:151`, etc. | Low (informational) |

### 12.1 Contract compliance summary
- **Dark theme only:** VIOLATED (light theme media query in tokens.css).
- **Monochrome + one accent (#06282F):** Generally holds for chrome; `--ok/--warn/--danger` status colours exist in tokens (per contract these are status, not accent). Accent used for selection/focus/active states correctly in most places, but also for "Open" link in Projects.
- **Tokens only:** VIOLATED (multiple hardcoded px values in Switch, CanvasCard, ToolStrip, Lock, ZoomRow, pages, LayersPanel; undefined tokens referenced).
- **44px min target:** Mostly met (`--target-min` used widely); VIOLATED by TopBar undo button (36px) and Lock icon (20x20px).
- **40px icon target:** `--target-icon` (40px) exists; Lock uses 20x20. Many icon buttons use `--target-min` (44px) which exceeds 40px.
- **Buttons solid fill:** VIOLATED by `quiet`/`ghost` variants.
- **Mechanical press:** Implemented via `base.css` `button:active { transform: scale(0.97) }` plus Button inline transition.
- **Cards 6px radius, surface colour:** Met (Card uses `--radius-panel` 6px, `--surface-1`).
- **Toast bg = card surface:** `--toast-bg: #010c0d` = `--surface-1` — met in tokens; no Toast component rendered in inspected files.
- **Workspace desktop-first grid 2fr/1fr:** Approximated via `react-resizable-panels` (Panel B 320–360px, Panel E flexible, Panel C 300–340px); not a CSS grid; no breakpoint enforcement.
- **Reduced motion:** Met (durations → 0ms in tokens.css + base.css).
- **Focus visible:** `button:focus-visible` outline with `--focus-width`/`--accent` in base.css — met.

---

## 13. Undefined token inventory (all confirmed)

| Token | File:line | Usage | Defined? |
|---|---|---|---|
| `--space-0-5` | `src/ui/primitives/ToggleGroup.tsx:37` | container padding | NO |
| `--accent-ink` | `src/ui/primitives/ToggleGroup.tsx:56` | active button color | NO |
| `--type-base` | `src/ui/primitives/Input.tsx:42` | input fontSize | NO |
| `--space-8` | `src/pages/Landing.tsx:29` | padding | NO |
| `--space-8` | `src/pages/Projects.tsx:60` | padding | NO |
| `--space-8` | `src/pages/Projects.tsx:58` (header) | padding | NO |
| `--space-8` | `src/pages/Settings.tsx:59` | padding | NO |
| `--space-8` | `src/pages/Settings.tsx:48` (header) | padding | NO |
| `--space-8` | `src/pages/Settings.tsx:64` | marginBottom | NO |
| `--space-8` | `src/app/intake-flow/IntakeFlow.tsx:314` | key-gate padding | NO |
| `--text-100` | `src/ui/primitives/FeatherPen.tsx:4` | comment only | NO |
| `--quil-accent` | `src/ui/primitives/FeatherPen.tsx:4` | comment only | NO |
| Tailwind HSL tokens (`--border`, `--input`, `--ring`, `--background`, `--foreground`, `--primary`, `--secondary`, `--destructive`, `--muted`, `--accent`, `--popover`, `--card`, `--radius`, and *-foreground variants) | `tailwind.config.js:10–49` | theme values | NO (not in tokens.css) |

---

## 14. Files inspected (complete inventory)

**Tokens & base (2):**
- `src/ui/tokens.css`
- `src/ui/base.css`

**Config (3):**
- `tailwind.config.js`
- `postcss.config.js`
- `package.json`

**Routing & entry (2):**
- `src/router.tsx`
- `src/app/index.tsx`

**Primitives (15):**
- `Button`, `Card`, `Chip`, `Collapsible`, `Input`, `Select`, `Separator`, `Switch`, `Tabs`, `Textarea`, `ToggleGroup`, `Tooltip`, `Popover`, `ScrollArea`, `FeatherPen`

**Workspace panels (17):**
- `Shell`, `CanvasCol`, `CanvasCard`, `DesignRail`, `AIRail`, `TopBar`, `ZoomRow`, `Lock`, `ScopePicker`, `ScreenTabs`, `Inspector`, `LayersPanel`, `ToolStrip`, `DecisionDock`, `DecisionList`, `BlueprintEditor`, `SitemapBoard` (+ `QuestionCard` read but not used by workspace)

**Intake-flow (3):**
- `IntakeFlow`, `SpecFlow`, `SpecPanel`

**Pages (4):**
- `Landing`, `Projects`, `Settings`, `Workspace`

**Supporting (2):**
- `src/app/colour.ts` (colour targets, contrast — references `#111113`, `#ECECE8`, `#FFFFFF` seed colours as hardcoded hex for user-design swatches, not chrome)
- `src/app/store.ts` (no styling)

---

## 15. Runtime-only styles (cannot be determined statically)

Several values are computed at runtime and not visible in source:
- `Tooltip` / `Popover` absolute `left`/`top` (JS via `getBoundingClientRect`).
- `CanvasCard` zoom `scale(zoom/100)` (zoom state 25–200%).
- `CanvasCard` element `gap`/`padding`/`background`/`borderRadius` (resolved from document props via `spacingCss`/`colourCss`, fallback to tokens).
- `colourCss()` returns any string — user-defined colours can be arbitrary hex/rgb, bypassing tokens entirely for canvas content (by design: user designs use their own values).
- `Switch` thumb `left` toggles between `16` and `2`.
- `ScreenTabs` overflow panel `maxHeight: '200px'` static but scroll position runtime.
- `LayersPanel` `paddingLeft: depth * 12` depends on tree depth.

---

End of report.