# Quil Workspace Build Plan

> **Design authority:** Superseded for visual and interaction decisions by [`design_plan (2).md`](./design_plan (2).md). Retained as historical/reference material; architecture, security, persistence, and performance contracts remain governed by `AGENTS.md`.


Source of truth: `quil-workspace-functionality (1).json` (regions A–E, tools A1–M15, T1–T4, flows F1–F4), `workspace redesign.md` (Layers 1–10), AGENTS.md (architecture + UI contract).

**Official palette** (provided by user) is mapped to `--quil-*` tokens in `src/ui/tokens.css`. Every component references `var(--quil-*)` only — no hex, font-size, or shadow inside components.

---

## 1. Palette → `--quil-*` token map

| User token | Value | Quil token | Used in |
|---|---|---|---|
| `--background` / `--void-black` | `#030407` | `--quil-bg` | App shell, top bar |
| `--surface` / `--carbon-black` | `#0B0E12` | `--quil-surface` | Rails, cards, inspector surfaces |
| `--surface-elevated` | `#0B0E12` | `--quil-surface-hover` | Hover states |
| `--canvas-background` / `--absolute-black` | `#000000` | `--quil-canvas-bg` | Artboard |
| `--primary` / `--accent` | `#82D9EF` | `--quil-accent` | Selection, buttons, active states |
| `--primary-hover` | `#B5EEFA` | `--quil-accent-hover` | Button hover |
| `--primary-active` | `#4BAFCB` | `--quil-accent-active` | Button active |
| `--accent-subtle` | `rgba(130,217,239,0.08)` | `--quil-accent-subtle` | Selected-row backgrounds |
| `--accent-border` | `rgba(130,217,239,0.30)` | `--quil-accent-border` | Active selection borders |
| `--porcelain` / `--text-primary` | `#F0F0EB` | `--quil-text-100` | Headers, primary text |
| `--text-secondary` | `rgba(240,240,235,0.72)` | `--quil-text-90` | Secondary UI text |
| `--text-muted` | `rgba(240,240,235,0.48)` | `--quil-text-70` | Muted/caption text |
| `--border` | `rgba(240,240,235,0.10)` | `--quil-line` | Dividers, input borders |
| `--border-strong` | `rgba(240,240,235,0.18)` | `--quil-border-strong` | Active/selected borders |
| `--focus-ring` | `#82D9EF` | `--quil-focus-ring` | Keyboard focus |
| `--selection` | `rgba(130,217,239,0.18)` | `--quil-selection` | Selected element highlight |
| `--overlay` | `rgba(0,0,0,0.82)` | `--quil-overlay` | Modal backdrops |

Kept from existing tokens: `--quil-space-1…6` (4/8/12/16/20/24px), `--quil-radius-sm/md/lg` (6/10/12px), `--quil-shadow-1/2/3`, `--quil-border-width: 1px`, `--quil-target-min: 44px`, `--quil-target-icon: 40px`, `--quil-duration-press/fast: 100ms`.

---

## 2. shadcn/ui + Radix component map

### Guided journey screens

| Screen | Route | shadcn components | Custom |
|---|---|---|---|
| Welcome | `/welcome` | `Card`, `Button`, `Separator` | Hero typography (Archivo), brand mark, single primary CTA |
| Project setup | `/projects` | `Card`, `Button`, `Input`, `Textarea`, `Select`, `ToggleGroup`, `Dialog` | New-project dialog |
| BYOK provider | `/settings#byok` | `Card`, `Select`, `Button`, `Alert` | Provider cards, connection state |
| BYOK key entry | `/settings#byok` | `Input` (password), `Button`, `ToggleGroup`, `Toast` | Reveal toggle, masked key, last-four chip |
| BYOK test | `/settings#byok` | `Button`, `Alert`, `Chip` | Connection spinner, success/error state, cost disclaimer |
| Product discovery | `/new/:projectId/1…N` | `Card`, `Button`, `Textarea`, `ToggleGroup`, `Select`, `ScrollArea`, `Separator` | Conversation bubbles, option chips, progress bar, slot confidence badges |
| Spec generation | `/new/:projectId/generate` | `Card`, `Button`, `Separator`, `ScrollArea`, `Skeleton` | Stage progress indicator |
| Spec review | `/p/:projectId/spec-review` | `Card`, `Button`, `Textarea`, `ToggleGroup`, `Tabs`, `ScrollArea` | Section cards, assumption badges, revision compare |
| Workspace entry | `/p/:projectId` | `Card`, `Button`, `Tabs` | Empty state, "Generate first interface" CTA |

### Workspace regions A → E

| Region | Geometry | shadcn components | Custom |
|---|---|---|---|
| **A Top bar** | Full width, 48px, fixed | `Button` (undo/redo/preview), `Input` (inline project name), `Chip` (save + BYOK status), `IconButton` (settings) | Brand wordmark |
| **B AI rail** | Left column, 320–360px, resizable | `Tabs` (Generate/Spec/Decisions), `Select` (target chip), `Input`/`Textarea` (prompt box, pinned), `Button` (generate), `Card` (queue + variant tray), `ScrollArea` (tray), `Separator` | Variant miniatures, PREVIEW pill, ghost Generate button on placeholders |
| **C Design rail** | Right column, 300–340px min, resizable | `Collapsible` (design tree header), `ScrollArea` (tree + inspector), `Card` (inspector groups), `Button` (duplicate/delete), `ToggleGroup` (scope picker) | Design tree rows w/ badges ◆⚠⌕, inspector property controls, selection header |
| **D Overlays** | Positioned, not docked; Esc closes | `Dialog` (project creation, recovery), `Popover` (colour picker anchored to swatch), `DropdownMenu` (context menus canvas + tree), `Tooltip` (badges + disabled kinds), `Sheet` (<1100px rail drawers) | Colour picker canvas, insert menu kind picker, command palette (cmdk wrapper), candidate preview overlay |
| **E Canvas column** | Flexible centre column | `Tabs` (screen tabs w/ coverage dots), `Button` (zoom −/100%/+/Fit), `ScrollArea` (artboard) | Floating tool strip (Select/Frame/Text/Insert/Hand), artboard renderer, selection overlay + handles, ghost placeholders |

### Companion libraries → interactions

| Library | Quil usage |
|---|---|
| react-resizable-panels | `PanelGroup`: Panel B (AI rail), Panel E (canvas), Panel C (design rail). Resizable inspector/layers/canvas/sidebar. |
| @floating-ui/react | Context menus anchored to canvas element / tree row; insert menu near insertion point; colour picker anchored to swatch. |
| dnd-kit | Design tree row reorder w/ drop indicators; spec row reorder; element move in flow layout. |
| motion | Panel collapse/expand, variant preview swap (hard cut under `prefers-reduced-motion`), selection outline feedback. |
| cmdk | Command palette (Cmd+K), quick screen switcher (Cmd+P). |
| lucide-react | Icons: undo/redo, preview, settings, tree badges ◆⚠⌕, PREVIEW pill. |
| react-hook-form + zod | Intake wizard forms, settings, project rename (Zod validation matches core schemas). |

---

## 3. Custom components (editor-specific; shadcn doesn't cover)

| Component | Region | Built with |
|---|---|---|
| CanvasArtboard | E | Custom DOM/CSS renderer, `var(--quil-canvas-bg)` |
| SelectionOverlay | E | Selection outlines + per-kind resize handles (DOM layer) |
| VariantTrayCard | B | `Card` + live miniature + PREVIEW pill + Approve/Reject/Regenerate |
| SpecBlueprintRow | B (Spec tab) | Custom row w/ inline editor, kind picker, reorder handles |
| DecisionRow | B (Decisions tab) | Custom row w/ swatch, scope chip, provenance, supersede chain |
| ColorPickerOverlay | D | `Popover` + custom colour canvas + contrast badge |
| InsertMenuOverlay | D | `Popover`/`DropdownMenu` + 7-kind picker (image disabled) |
| CommandPalette | D | `cmdk` wrapper + subsequence matching over command registry |
| GhostPlaceholder | E | Dashed placeholder frame w/ inline ghost Generate button |
| DesignTreeRow | C | Custom row w/ badges ◆⚠⌕, drag handle, context menu |
| IntakeConversationBubble | Onboarding | Custom message bubble (Quil vs user) + option chips |

---

## 4. Guided journey → existing page mapping

| Journey step | Route | Existing file | Action |
|---|---|---|---|
| 1. Welcome | `/welcome` | `Landing.tsx` | **Rewrite** to minimal welcome (one primary CTA) |
| 2. Project setup | `/projects` | `Projects.tsx` | **Keep** list + add new-project shadcn dialog |
| 3. BYOK | `/settings#byok` | `Settings.tsx` | **Rewrite** BYOK section to F4 flow (provider → key → test → cost) |
| 4. Product discovery | `/new/:projectId/1…N` | `IntakeWizard.tsx` | **Upgrade UI** to guided conversation (bubbles, chips, progress) |
| 5. Generate spec | `/new/:projectId/generate` | New page | **Build** spec generation + progress stages |
| 6. Spec review | `/p/:projectId/spec-review` | New page | **Build** edit/refine/approve (draft → approved) |
| 7. Enter workspace | `/p/:projectId` | `Workspace.tsx` → `Shell` | **Build** workspace shell A→E |

Routes to add to `src/router.tsx`: `/welcome`, `/new/:projectId`, `/p/:projectId/spec-review`.

---

## 5. Build order (layers)

| Layer | What ships | Files |
|---|---|---|
| **L0 Tokens** | Official palette → `src/ui/tokens.css`; `src/ui/base.css` dark reset; `color-scheme: dark` | `src/ui/tokens.css`, `src/ui/base.css` |
| **L1 Shell** | `react-resizable-panels` `PanelGroup`: Panel B (AI rail) / Panel E (canvas) / Panel C (design rail); responsive <1100px → `sheet` drawers | `src/app/workspace/Shell.tsx` |
| **L2 Top bar** | Region A: fixed 48px, brand, inline project name, save chip, BYOK chip, Undo/Redo, Preview, Settings | `src/app/workspace/TopBar.tsx` |
| **L3 AI rail** | Region B: tabs, target chip, prompt box (pinned), stepper, Generate, queue, variant tray placeholder | `src/app/workspace/AIRail.tsx` |
| **L4 Canvas col** | Region E: screen tabs (coverage dots, `+`, overflow), zoom row, artboard card, floating tool strip | `src/app/workspace/CanvasCol.tsx`, `CanvasCard.tsx`, `QuickTools.tsx` |
| **L5 Design rail** | Region C: design tree (top 40%, collapsible) + inspector (selection header, Content/Colour/Type/Space-shape groups, empty state) | `src/app/workspace/DesignRiley.tsx`, `layers-panel.tsx`, `inspector.tsx` |
| **L6 Overlays** | Region D: colour picker, insert menu, command palette, context menus, candidate preview, read-only banner, recovery screen | `src/app/workspace/Overlays/` |
| **L7 Wiring** | Connect to `QuilStore` command bus; selection sync canvas↔tree; inspector → `set_property`; undo/redo | `src/app/store.ts` + region components |
| **L8 Onboarding** | Welcome → Projects → BYOK → Intake → Spec review → Workspace entry | `src/pages/Welcome.tsx`, `SpecReview.tsx`, rewritten `Settings.tsx` (BYOK), upgraded `IntakeWizard.tsx` |
| **L9 Migration** | Replace `src/ui/primitives/` usage with shadcn equivalents page-by-page; delete `editor.tsx` + old primitives per `workspace redesign.md` | `src/ui/primitives/` (gradual) |

---

## 6. Files to create / modify / delete

**Create:**
- `src/app/workspace/Overlays/` — colour-picker.tsx, insert-menu.tsx, command-palette.tsx, context-menu.tsx, candidate-preview.tsx
- `src/pages/Welcome.tsx` — welcome screen
- `src/pages/SpecReview.tsx` — specification review
- `src/components/onboarding/` — conversation bubbles, option chips, progress stages (custom onboarding pieces)

**Modify:**
- `src/ui/tokens.css` — replace with official palette mapped to `--quil-*`
- `src/ui/base.css` — dark reset
- `src/app/workspace/Shell.tsx` — rewrite with `PanelGroup`
- `src/app/workspace/TopBar.tsx` — rewrite with all chips/buttons
- `src/app/workspace/AIRail.tsx` — rewrite with shadcn + real state
- `src/app/workspace/CanvasCol.tsx`, `CanvasCard.tsx`, `QuickTools.tsx` — rewrite with screen tabs + zoom + tool strip
- `src/app/workspace/DesignRiley.tsx` — wire tree + inspector to store
- `src/pages/Settings.tsx` — rewrite BYOK section to F4 flow
- `src/pages/IntakeWizard.tsx` — upgrade to guided conversation UI
- `src/pages/Projects.tsx` — add new-project shadcn dialog
- `src/router.tsx` — add `/welcome`, `/new/:projectId`, `/p/:projectId/spec-review`

**Keep untouched:** `src/core/`, `src/app/store.ts`, `src/modules/intake/` (logic stays; only UI layer changes), `src/persistence/`, `tests/`, `src/pages/Projects.tsx` list logic.

**Delete (after replacements exist, per `workspace redesign.md`):** `src/app/editor.tsx`, `src/ui/primitives/`, `Quil_Ui.html`. **Do not delete `Landing.tsx`/`Settings.tsx`/`IntakeWizard.tsx` until replacements are built** — `router.tsx` still references them.

---

## 7. AGENTS.md guardrails to enforce

- **Tokens only:** No hex, font-size, or shadow inside components — all via `var(--quil-*)`.
- **Buttons:** solid fill, label colour `var(--quil-bg)`, mechanical press — hard edge collapse on `:active` with `translateY(3px)`. No ghost/outline/text-only buttons.
- **Cards:** 10px radius, `--quil-shadow-3`, surface colour.
- **No colour-only status:** Every status (save, BYOK, coverage) combines icon + text/tooltip.
- **Keyboard-first:** Every entry point has a keyboard equivalent; Esc backs out one level.
- **Interaction path:** Drag/resize/type render to DOM at frame rate; only final result commits as ONE coalesced command on release. No IndexedDB/write on interaction path.
- **Components subscribe to narrowest slice** via `useSyncExternalStore`.
- **No `dangerouslySetInnerHTML`**; untrusted text renders as text nodes only.
- **AI is untrusted input:** All provider output validated with strict Zod schemas at the boundary (already in `src/modules/intake/schemas.ts`).

---

## 8. Stop-and-ask before writing code

1. **Add dependencies** — shadcn/ui + Radix companions are new deps. Confirm to proceed with `npm install` + `npx shadcn@latest init` + component adds?
2. **Theme conflicts** — Your palette uses pure black (`#000000` canvas), arctic blue accent (not AGENTS.md's violet), and opacity-based text intensity (`rgba` for secondary/muted). AGENTS.md forbids all three. Build with your palette as-is, or switch to AGENTS.md-compliant dark monochrome + violet + solid colour-tone text?
3. **Migration strategy** — Replace existing `src/ui/primitives/` with shadcn equivalents page-by-page, or build shadcn components alongside and migrate gradually? (Gradual is safer; `router.tsx` still references existing pages.)
4. **Missing companions** — `quil-workspace-mockup.html` and `quil-redesign-spec.md` (slices S1–S8) referenced by the JSON don't exist. `workspace redesign.md` defines Layers 1–10 instead. Build from `workspace redesign.md` layers?

**Shall I start with L0 (tokens) and L1 (shell)?**