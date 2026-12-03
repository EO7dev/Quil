# Quil vs Penpot — Deep UI Architecture Comparison

**Scope:** How each project builds its user interface — styling system, component architecture, design tokens, canvas/rendering, panels/inspector, layout, interactivity, and tooling.

**Sources:**
- Quil (local): `src/ui/*`, `src/app/*`, `src/components/*`, `src/pages/*`, `AGENTS.md` (UI contract).
- Penpot (github.com/penpot/penpot, develop): `frontend/src/app/main/ui/*`, `frontend/src/app/main/style.clj`, `frontend/src/app/main/ui/static.scss`, `frontend/src/app/main/ui/hooks.cljs`, `frontend/src/app/main/ui/viewer.cljs`, `frontend/package.json`, `frontend/src/app/main/ui/components/`, `frontend/packages/ui`.

---

## 1. Executive summary (3 lines)

Quil builds its UI with TypeScript + React 19 + Tailwind v4, a shadcn-style `components/ui/` layer, a parallel `src/ui/primitives/` layer, and a `tokens.css` single source of truth — all inline in one repo. Penpot builds its UI with ClojureScript + React (rumext/mf), SCSS modules plus CSS-modules hashing via `style.clj` macros, a separate published `@penpot/ui` design-system package, Storybook, and react-aria-components. They are at different maturity: Quil is an MVP with hand-rolled inline styles; Penpot is a shipped product with a formal design system, token studio integration, and a dedicated UI package.

---

## 2. At-a-glance UI comparison matrix

| UI dimension | Quil (local) | Penpot (github) |
|---|---|---|
| **Frontend language** | TypeScript + React 19 | ClojureScript + React (rumext/mf, okulary signals) |
| **Styling authoring** | Tailwind v4 (`@theme inline`) + inline `style={{}}` objects in components | SCSS modules (`*.scss`) + CSS-modules hashed classes via `style.clj`/`css-case` macros |
| **Design tokens** | `src/ui/tokens.css` (custom properties `--bg`, `--accent`, `--type-body`, …) | `ds/_utils.scss`, `_sizes.scss`, `_borders.scss`, `typography.scss` + CSS vars (`--color-*`, `--sp-*`, `$sz-*`, `$br-*`) |
| **Token consumption** | Tailwind `@theme inline` maps tokens → utilities; components ALSO use raw inline `style` | SCSS `@include t.use-typography(...)`, `var(--color-*)`, `px2rem()`, SCSS vars `$sz-*`/`$br-*` |
| **Component library** | `src/components/ui/*` (shadcn/Radix primitives) + `src/ui/primitives/*` (custom Button, Card, …) — two parallel systems | `@penpot/ui` package (`frontend/packages/ui`, separate build) + inline `app.main.ui.*` CLJS components |
| **Canvas rendering** | React DOM, CSS `transform: scale(zoom)`, `data-element-id` gesture targeting | Custom viewport/clipper divs, WASM renderer (`render-wasm/`), `interactions/viewport*` for pan/zoom/selection |
| **Layout shell** | One `Editor` component: grid `2fr 1fr`, canvas + fixed right inspector | Workspace: fixed 276px left/right sidebars, center canvas, `viewer-layout` div, overlays |
| **Inspector** | `src/app/inspector.tsx` (600 lines, inline styles, grouped by content/colour/type/space) | `frontend/src/app/main/ui/inspect/` directory + `inspect/viewport` |
| **State→UI bridge** | `useSyncExternalStore(store.subscribe, store.getSnapshot)` per component | rumext `mf/defc` components over okulary/atom state (`st/state`), `use-fn`, `with-effect` |
| **Accessibility primitives** | Radix UI (dialog, popover, select, sheet, switch, tabs, tooltip, …) | react-aria-components + `icon-button*`, `modal-container*` in `@penpot/ui` |
| **Theming** | Ink (dark) + Paper (light) via `data-theme` / `@media prefers-color-scheme` | `app.util.theme`: system / dark / light via `body` class + color-scheme media query |
| **Motion** | inline `transition: ... var(--quil-duration-fast)`, `scale(0.97)` active, `prefers-reduced-motion` | SCSS transitions, storybook; no centralized motion token system found |
| **Icon system** | lucide-react | `app.main.ui.ds.foundations.assets.icon` + SVG sprites (`svg-sprite`) |
| **i18n** | None seen | `app.util.i18n`, `tr()` gettext-based, `gettext-parser` |
| **Testing** | vitest + testing-library | vitest (browser/playwright), Storybook, Playwright e2e |
| **Lint/format** | eslint + tsc | stylelint (scss), clj-kondo (clj), prettier (js), cljfmt |

---

## 3. Deep dive by UI subsystem

### 3.1 Styling system — the starkest difference

**Quil: Tailwind v4 + inline styles.**
- `src/ui/globals.css`: `@import 'tailwindcss'; @import './tokens.css';` then `@theme inline { --color-bg: var(--bg); … }`. This maps Quil's design tokens into Tailwind CSS variables, so utilities like `bg-bg`/`text-text` could work — BUT components do NOT use Tailwind classes.
- `src/app/editor.tsx`, `inspector.tsx`, `renderer.tsx` use **raw inline `style={{}}` objects** everywhere, referencing `--quil-*` variables (e.g. `background: 'var(--quil-bg)'`, `borderRadius: 'var(--quil-radius-sm)'`, `color: 'var(--quil-text-100)'`).
- `src/ui/primitives/Button.tsx` and `Card.tsx` also use inline `style={{}}`, NOT Tailwind classes.

**Penpot: SCSS modules + CSS-modules hashing.**
- Every UI file has a sibling `.scss` (e.g. `static.scss`, `comments.scss`, `dashboard.scss`, `modal.scss`).
- `frontend/src/app/main/style.clj` defines CLJS macros `css`, `css-case`, `css*` that resolve a CLJS namespace/file → CSS-module hashed class name (e.g. `(stl/css :viewer-layout)` → hashed class). `css-case` supports conditional classes.
- `static.scss` imports a design-system layer: `@use "ds/_utils.scss" as *; @use "ds/_borders.scss" as *; @use "ds/_sizes.scss" as *; @use "./ds/typography.scss" as t;` then uses `var(--color-background-secondary)`, `@include t.use-typography("title-large")`, `px2rem()`, `$sz-48`, `$br-8`, `var(--sp-xxxl)`.
- A separate `@penpot/ui` package (`frontend/packages/ui`) is built and consumed as `link:packages/ui` — a formal, versioned design system with Storybook (`build:storybook`, `storybook` dev dep).

**Key contrast:** Quil's styling is split between an unused Tailwind `@theme` layer and hand-written inline `style` objects; Penpot has a unified SCSS module system + CSS-modules hashing + a published UI package. Quil's Tailwind `@theme` mapping appears largely dead code (no component uses `className` Tailwind utilities).

### 3.2 Design tokens — Quil has a real inconsistency Penpot avoids

**Quil — tokens.css defines `--bg`, `--accent`, `--type-body`, `--focus-width`, `--radius-control`, `--space-*`, etc. (135 lines). BUT components reference `--quil-*` names that DO NOT exist anywhere:**

| Used in components | Defined in tokens.css? |
|---|---|
| `--quil-bg` | NO (tokens.css has `--bg`) |
| `--quil-surface`, `--quil-surface-1/2/3` | NO |
| `--quil-accent`, `--quil-accent-soft`, `--quil-accent-text` | PARTIAL (`--accent` exists, no `--quil-*`) |
| `--quil-text-100/70/80/90`, `--quil-text-sm/xs/lg` | NO |
| `--quil-radius-sm/md`, `--quil-radius-control/panel` | PARTIAL |
| `--quil-space-*` | PARTIAL (`--space-*` exists) |
| `--quil-shadow-1/2/3`, `--quil-border-width`, `--quil-button`, `--quil-button-text`, `--quil-warn`, `--quil-target-*`, `--quil-duration-fast`, `--quil-ease-out`, `--quil-font-ui/head/mono` | NO |

Result: Quil's components reference ~25 `--quil-*` custom properties that are never defined, so they resolve to invalid/initial values — the UI styling is effectively broken in the current source. Penpot's tokens (`--color-background-primary`, `--sp-*`, `$sz-*`) are consistently referenced by name across `static.scss` and components.

**Penpot tokens:** `static.scss` uses `var(--color-background-secondary)`, `var(--color-foreground-primary)`, `var(--sp-xxxl)`, `px2rem(80)`, `$sz-48`, `$br-8`, `@include t.use-typography("title-large")`. The design-system `ds/` folder (`_utils.scss`, `_sizes.scss`, `_borders.scss`, `typography.scss`) is the single source. `frontend/package.json` also lists `@tokens-studio/sd-transforms` and `style-dictionary` — Token Studio integration for token management.

### 3.3 Component architecture — two parallel systems vs one published package

**Quil maintains two parallel component systems:**
1. `src/components/ui/*` (22 files): shadcn/Radix-based primitives (button, card, dialog, dropdown-menu, form, input, label, popover, select, sheet, slider, switch, tabs, textarea, toggle, tooltip, collapsible, separator, scroll-area, command). These use Tailwind `className` strings (`className="..."`) — consistent with Tailwind.
2. `src/ui/primitives/*` (13 files): custom Button, Card, Chip, Input, SelectableCard, Tabs, Textarea, Badge, IconButton, Segmented, StatusMessage, FeatherPen, PenLoader. These use **inline `style={{}}`** and `--quil-*` tokens — inconsistent with #1 and with the undefined-token problem above.

The editor (`editor.tsx`, 606 lines) writes ALL its styles inline (header, buttons, canvas wrapper, page tabs, zoom controls, sidebar, etc.), bypassing both component systems for chrome. This is "inline-style-first" rather than "component-first."

**Penpot:** `@penpot/ui` package is the single design-system source, consumed via `pnpm link`. Components in `frontend/src/app/main/ui/components/` and `frontend/src/app/main/ui/ds/` (foundations: icon-button, icon, loader; product: loader) compose from it. `viewer.cljs` references `icon-button*`, `modal-container*`, `loader*`. Storybook documents components (`build:storybook`, `@storybook/react-vite`). react-aria-components provides accessible primitives.

### 3.4 Canvas & rendering — DOM scale vs WASM scale

**Quil (React DOM):** `renderer.tsx` recursively renders `page.sectionIds` → `childIds` as DOM elements (`<h1>`, `<div>`, `<button>`, `<nav>`, `<form>`), each with `data-element-id` and inline `style` from the decision resolver. Zoom is a CSS `transform: scale(zoom)` on the canvas root with `transform-origin: top left`. Gestures (drag/pan/resize) attach to the DOM root via `attachGestures`. SelectionOverlay and TextEditor render on top as overlays. Budget: same-frame command→resolve→render for 500-element pages (docs/PERF.md referenced but not present).

**Penpot (WASM + custom viewport):** `viewer.cljs` builds a nested viewport structure: `viewer-layout` > `viewer-content` > `viewer-section` > `viewer-wrapper` > `viewport-container` divs, each sized via `:style {width/height/position}`. Pan/zoom/selection handled by `interactions/viewport*`. Actual shape rendering delegates to `render-wasm/` (Rust → WASM) — `frontend/src/app/main/render.cljs` and `render_viewer_wasm.cljs`. `frontend/src/app/main/dom.cljs` (26KB) is a DOM abstraction layer; `frontend/src/app/util/` has `intervaltree_impl.js`, `kdtree_impl.js`, `quadtree.js`, `range_tree.js` — spatial indexes for hit-testing thousands of shapes. `frontend/src/app/main/snap.cljs` + `frontend/src/app/worker/snap.cljs` handle snapping. `worker/` runs exports, thumbnails, selection, trim, wasm off the main thread.

**Key contrast:** Quil's React-DOM canvas is appropriate for hundreds of elements (MVP). Penpot's WASM renderer + spatial indexes + web workers are necessary for thousands of shapes at 60fps. Quil should not adopt WASM yet; Penpot is the reference when it needs canvas scale.

### 3.5 Layout shell — fixed sidebars vs flexible grid

**Quil `editor.tsx`:** outer `grid` `auto 1fr` (header + body); body `grid` `2fr 1fr` (canvas + inspector sidebar). Canvas sits in a scrollable div with `transform: scale(zoom)`. Sidebar contains InsertMenu, LayersPanel, DecisionsPanel, Inspector, ScopePicker, DriftBadge, ContrastBadge, generation tray. Everything inline-styled. Page tabs are buttons in a row above the canvas.

**Penpot `static.scss` + `viewer.cljs`:** Workspace is `inline-size: 100%; block-size: 100%; display: flex` with `.workspace-left` and `.workspace-right` at fixed `px2rem(276)` width, `var(--color-canvas)` background, center canvas. Viewer has `viewer-pagination` (prev/next frame buttons, counter), overlays, header, comments sidebar, thumbnails panel, inspect sidebar. Fixed sidebar widths are explicit (276px workspace, 300px dashboard sidebar).

**Key contrast:** Quil uses proportional `2fr/1fr` with independent scrolling panels (per AGENTS.md UI contract). Penpot uses fixed-pixel sidebars. Both keep chrome separate from canvas content.

### 3.6 Inspector — grouped controls vs inspect viewport

**Quil `inspector.tsx` (600 lines):** Field specs map element properties → controls (`text`, `number`, `select`, `segmented`, `readonly`, `colour`). Groups: Content, Colour, Type, Space and shape. ColourSwatchRow renders approved-colour swatches (✓) + neutral seeds + custom `+`. Reads state via `useSyncExternalStore`. Dispatches `set_property` commands through the command bus. Shows a "decisions" badge when scoped decisions apply to the element.

**Penpot `frontend/src/app/main/ui/inspect/`:** an inspect directory with `inspect/viewport` referenced from `viewer.cljs`. The viewer routes sections (`:interactions`, `:comments`, `:inspect`) — inspect is one of several viewer modes, not a persistent side panel like Quil's. Penpot's inspect shows code/SVG/CSS/HTML (per README "Inspect mode: Work with ready-to-use code and make your workflow easy and fast").

**Key contrast:** Quil's inspector is a live property editor that writes commands (design-tool editing). Penpot's inspect is a read-only code-export panel (developer handoff). Different philosophies: Quil = design-time editing; Penpot = design + inspect handoff.

### 3.7 Theming & color scheme

**Quil:** `tokens.css` defines Ink (dark, default) and Paper (light) themes under `:root[data-theme='paper']` and `@media (prefers-color-scheme: light)`. Monochrome + ONE orange accent (`--accent: #FF6A3D`). AGENTS.md UI contract mandates dark-only mono with one violet accent — but tokens.css actually uses ORANGE and supports light theme, contradicting AGENTS.md. Another inconsistency worth flagging.

**Penpot:** `app.util.theme.cljs` resolves `profile.theme` (`system`/`default`/`dark`/`light`) against the OS color-scheme media query, applies a `body` class (`default`=dark, `light`), and notifies listeners. `use-theme` / `use-initialize` hooks. SCSS uses `var(--color-foreground-primary)`, `var(--color-background-primary)`, `var(--color-accent-primary)` — semantic light/dark tokens.

### 3.8 Interactivity & input

**Quil:**
- `editor.tsx`: one giant keyboard handler (Ctrl+K palette, Ctrl+= zoom, space hand, h hand tool, Enter/t edit text, C colour, / insert, d decisions, d+d duplicate, arrows nudge, Escape deselect).
- `gestures.ts`, `resize.ts`, `pan.ts`, `overlay-box.ts` handle drag/resize/pan ephemeral interaction, committing one command on release (per AGENTS.md perf contract).
- `selection-overlay.tsx` renders selection handles on an overlay layer so canvas content never re-renders for selection changes.

**Penpot:**
- `frontend/src/app/util/keyboard.cljs`, `mouse.cljs`, `dom.cljs` (26KB DOM abstraction), `normalize-wheel.cljs`.
- `frontend/src/app/main/ui/hooks.cljs` (23KB) — React hooks for UI state (`use-equal-memo`, `use-shortcuts`, etc.).
- `shortcuts.cljs` (43KB!) — keyboard shortcut registry; `viewer.cljs` calls `hooks/use-shortcuts`.
- `css_cursors.cljs` / `cursors.cljs` — custom cursor management.
- `webapi.cljs` — fullscreen, clipboard; `clipboard.js`.

**Key contrast:** Penpot has dedicated, modular input modules (shortcuts, cursors, wheel normalization, fullscreen API). Quil consolidates input into `editor.tsx` + gesture files — fine for MVP, harder to maintain as shortcuts grow.

### 3.9 Icons, fonts, i18n

**Quil:** `lucide-react` icons. Fonts via `@fontsource/*` (Archivo, Inter, Bricolage Grotesque, IBM Plex Mono, Martian Mono, Space Mono). No i18n. Self-hosted fonts.

**Penpot:** `app.main.ui.ds.foundations.assets.icon` + SVG sprite (`svg-sprite` dep). Fonts via `fonts.cljs` + `opentype.js`. i18n via `app.util.i18n` (`tr()`), `gettext-parser`, `marked`, `highlight.js`. `react-aria-components` for a11y primitives.

### 3.10 Tooling & process

**Quil:** vitest + testing-library, eslint, tsc, `tsx scripts/bench.ts`. Single package, no Storybook, no dedicated design-system package.

**Penpot:** vitest (browser + playwright), Playwright e2e, Storybook 10.6, stylelint (scss), clj-kondo (clojure), cljfmt, prettier. `postcss-modules`, `postcss-scss`, `autoprefixer`, `sass`. Separate `@penpot/ui` package with its own build. `pnpm` monorepo. `render-wasm` built separately (`build:wasm`).

---

## 4. What Quil should adopt from Penpot (prioritized)

| # | Adoption | Why | Effort |
|---|---|---|---|
| 1 | **Fix the `--quil-*` token gap** | Components reference ~25 undefined custom properties; styling is effectively broken. Either define them in `tokens.css` or switch components to the defined `--bg`/`--accent`/… names. | Small (high impact) |
| 2 | **Pick ONE component system** | `components/ui/` (Tailwind) and `ui/primitives/` (inline) are parallel and contradictory. Consolidate, preferably on the shadcn/Radix layer with Tailwind classes. | Medium |
| 3 | **Extract a design-system package** | Penpot's `@penpot/ui` + Storybook is the model for a maintainable token/component boundary as Quil grows. | Medium |
| 4 | **Modularize input/shortcuts** | `editor.tsx`'s 606-line keyboard handler should split into `shortcuts.cljs`-style modules (cursors, wheel, fullscreen, keyboard). | Medium |
| 5 | **SCSS modules or consistent Tailwind** | Inline `style={{}}` everywhere is hard to maintain and conflicts with the Tailwind `@theme` layer. Commit to one approach. | Large |

---

## 5. What Penpot does that Quil should NOT copy yet

- **WASM renderer + spatial indexes (quadtree/kdtree/intervaltree/range_tree)** — needed for thousands of shapes; Quil budgets for 500-element DOM pages. Premature.
- **Fixed 276px sidebars + viewer pagination** — Penpot is a file-based design tool with multi-frame documents; Quil is page-based. Different information architecture.
- **i18n/gettext + Token Studio + Storybook** — mature-product investments; Quil is pre-product-market-fit.
- **CSS-modules hashing via `style.clj` macros** — a ClojureScript-specific build solution; not applicable to a Vite/TypeScript project.

---

## 6. Critical findings (actionable, from this crawl)

1. **Undefined `--quil-*` CSS variables.** Quil's `editor.tsx`, `inspector.tsx`, `renderer.tsx`, `Button.tsx`, `Card.tsx` all reference `--quil-bg`, `--quil-surface`, `--quil-accent`, `--quil-text-100`, `--quil-radius-sm`, `--quil-space-*`, `--quil-shadow-3`, `--quil-font-ui`, `--quil-button`, `--quil-warn`, `--quil-target-min`, `--quil-duration-fast`, etc. None are defined in `tokens.css` (`--bg`, `--accent`, `--space-*`), `base.css`, or `globals.css`. The UI is effectively unstyled in current source.
2. **Theme contract violation.** AGENTS.md mandates dark-only mono with one VIOLET accent. `tokens.css` implements ORANGE (`--accent: #FF6A3D`) and a light Paper theme. Contradiction between docs and implementation.
3. **Dead Tailwind layer.** `globals.css` maps tokens into `--color-bg`/… Tailwind variables, but no component uses Tailwind utility classes; all use inline `style`. The `@theme` layer is unused.
4. **Two component systems.** shadcn/Radix `components/ui/` (Tailwind `className`) coexists with `ui/primitives/` (inline `style` + `--quil-*`). They contradict each other and neither is complete.
5. **No PERF.md.** AGENTS.md references `docs/PERF.md` for perf budgets; the file does not exist.

---

## 7. Verification performed

- Read Quil: `src/ui/tokens.css`, `base.css`, `globals.css`, `ui/primitives/Button.tsx`, `Card.tsx`, `app/editor.tsx` (606 lines), `app/inspector.tsx` (600 lines), `app/renderer.tsx` (185 lines), `src/components/ui/*` listing (22 files), `src/components/landing/*`, `src/pages/*`, `AGENTS.md` UI contract.
- Fetched Penpot via GitHub API/raw: `frontend/src/app/main/ui/` listing (50+ files incl. `static.scss`, `viewer.cljs`, `hooks.cljs`, `shortcuts.cljs`, `comments.cljs`, `settings.cljs`), `frontend/src/app/main/style.clj`, `frontend/src/app/util/theme.cljs`, `frontend/package.json`, directory listings of `frontend/src/app/main`, `main/ui`, `main/ui/components`, `util`, `worker`, `plugins`.
- No build or test run — this is a static structural/UI comparison only.
