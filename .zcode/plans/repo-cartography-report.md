# Quil Repository Cartography Report

Source-backed map of the frontend architecture at `.`.
Read-only survey; no source was modified. All file paths are absolute.

## 1. Stack

| Layer | Technology | Evidence |
|---|---|---|
| Language | TypeScript 5.5.4 (strict, `noUncheckedIndexedAccess`) | `package.json`, `tsconfig.json` |
| UI framework | React 19.3.1 + react-dom 19.3.1 | `package.json` |
| Build tool | Vite 6 (plugin `@vitejs/plugin-react`, `vite-tsconfig-paths`) | `vite.config.ts`, port 5173 |
| Test runner | Vitest 2.0.5, jsdom environment, `tests/**/*.test.{ts,tsx}` | `vitest.config.ts`, `package.json` scripts |
| Routing | react-router-dom 7.18.5 (BrowserRouter) | `src/router.tsx` |
| State/persistence | Immer (produceWithPatches), Dexie (IndexedDB), zod | `package.json`, `src/core/apply.ts`, `src/persistence/indexeddb-repository.ts` |
| Gestures/drag | `@dnd-kit/*` | `package.json` |
| Animation | framer-motion 14.14.0 | `package.json` |
| Forms | react-hook-form + `@hookform/resolvers` | `package.json` |
| Colour math | culori 4.0.2 | `package.json` |
| Styling | Tailwind 4 (`tailwind.config.js`, `postcss.config.js`, `@tailwindcss/postcss`) + inline `var(--*)` tokens | `tailwind.config.js`, `src/ui/tokens.css`, component styles |
| Fonts | @fontsource (Bricolage Grotesque H1–H4, Martian Mono UI, plus Inter/Archivo/IBM Plex Mono/Archivo/space-mono registered but not all used) | `package.json`, `src/app/index.tsx` imports |
| Icons | lucide-react | `package.json` |
| Primitives | @radix-ui/* (dialog, dropdown, popover, select, switch, tabs, toggle, tooltip, etc.) | `package.json` |
| Panels | react-resizable-panels 4.24.3 | `package.json`, `src/app/workspace/Shell.tsx` |
| Property testing | fast-check 3.20.0 | `package.json`, `tests/fuzz.test.ts` |
| Benchmarking | tsx scripts (`scripts/bench.ts`, `scripts/bench2.ts`) | `package.json` `bench` script, `docs/PERF.md` |

Key `package.json` scripts: `dev` (vite), `test` (vitest run), `typecheck` (tsc --noEmit), `lint` (eslint .), `bench` (tsx scripts/bench.ts).

## 2. Rendering entry points

- **HTML bootstrap**: `index.html` — mounts `<div id="root">` and loads `/src/app/index.tsx` as a module script.
- **App entry**: `src/app/index.tsx` — imports fonts + `tokens.css` + `base.css`, then renders `<Router />` inside `React.StrictMode`. Comment notes this file used to mount Shell directly (which left other routes unreachable); now it is purely the router entry.
- **Router**: `src/router.tsx` — 5 routes:
  - `/` → `Landing` (`src/pages/Landing.tsx`)
  - `/projects` → `Projects` (`src/pages/Projects.tsx`)
  - `/p/:projectId` → `Workspace` (`src/pages/Workspace.tsx`), keyed by project id so a fresh store mounts per project
  - `/settings` → `Settings` (`src/pages/Settings.tsx`)
  - `/new` → `IntakeFlow` (`src/app/intake-flow/IntakeFlow.tsx`)
  - `*` → redirect to `/`
- **Workspace page**: `src/pages/Workspace.tsx` parses `params.projectId` with `projectIdSchema` (parse-don't-validate), fails closed with an "Invalid project link" screen, then renders `<Shell key={projectId} projectId={projectId} />`.
- **Shell**: `src/app/workspace/Shell.tsx` — outer container: `TopBar` + 3 resizable panels via `react-resizable-panels`:
  - Panel B (left, AI rail, 320–360px): `AIRail`
  - Panel E (centre, canvas): `CanvasCol` → `CanvasCard` (artboard)
  - Panel C (right, design rail, 300–340px): `DesignRail` → `LayersPanel` + `Inspector`
  - Holds `QuilStore` instance in `useState`, keyboard shortcuts (V/H select, / insert, Z undo, Shift+Z redo), calls `store.init()`.
- **Canvas rendering**: `src/app/workspace/CanvasCard.tsx` — recursive renderer; each `DesignElement` resolved through `resolveElement` (decision resolver) then rendered by kind (`section`, `heading`, `text`, `button`, `card`, `navigation`, `form`, `image`) using inline `var(--*)` token styles. Empty page shows a "Generate from blueprint" button only when `onGenerate` is supplied (no dead buttons).
- **Page components**: `src/pages/Landing.tsx`, `src/pages/Projects.tsx`, `src/pages/Settings.tsx`, `src/pages/Workspace.tsx`.

## 3. Module graph & boundaries

Declared layering (per AGENTS.md and `src/core/index.ts`):

```
core/   — pure domain (no React, DOM, network, AI). Exports ids, values, elements,
         state, commands, apply, validate, decisions, contradictions, fixtures, specs,
         generation, intake-schema.
modules/* — intake/, variants/ ; may import core/ only, never each other.
persistence/ — Dexie IndexedDB repo; imports core/ only.
app/ — composes everything (store, router, workspace, pages, intake-flow).
ui/ — tokens.css + primitives (Button, Card, Input, ...).
```

**Verified core/ purity**: grep of `src/core` for imports from `app/`, `modules/`, `persistence/` returns zero matches (only self-references like `./apply`). Boundary holds.

**Command bus**: `src/app/store.ts` (`QuilStore`) — single `dispatch(command)` → `applyCommand(state, command)` from core; applies patches via Immer, runs `validateProject` invariant check, increments `rev`, records undo/redo history, then schedules a write-behind flush (300ms debounce) to `projectRepository.appendOps`. State changes notify listeners via `useSyncExternalStore` consumers.

**Persistence**: `src/persistence/` — `indexeddb-repository.ts` (`DexieProjectRepository`, Dexie DB `Quil`, version 1), `repository.ts` (interface `ProjectRepository`), `migration.ts`, `serialize.ts` (Map→entry-array serialization; critical because `JSON.stringify` drops Maps), `save-status.ts`. Write-behind: ops appended, flushed every 300ms and on `visibilitychange`/`pagehide`. Multi-tab: Web Locks (`navigator.locks`) with in-memory `FallbackLock` fallback + `BroadcastChannel` for cross-tab flush notification; one leader writes, others read-only. Snapshots every 50 ops with FNV-1a checksum (plus legacy checksum fallback for backward compatibility).

**Actual vs claimed**:
- Claimed: core pure, single command bus, no direct document writes, write-behind persistence, incremental resolve with dependency index. Verified: all hold in code.
- Claimed: "No component writes document state directly." Verified: workspace panels dispatch through `store.dispatch`; `Shell` keyboard handlers dispatch commands.
- Styling claim: "Tokens only… No hex values… inside components." Partially violated: `CanvasCard.tsx` `defaultSkeletonProps` (in `apply.ts`, core) hardcodes `'#ECECE8'`, `'#7C3AED'`, `'#F5F3EC'`, `'#141418'`; workspace `Shell.tsx` uses inline `background: 'var(--bg)'` (OK). The skeleton default props in core contain raw hex colours — a token violation in core, which per the UI contract should not contain presentational values at all.

## 4. Styling system

- **Token file**: `src/ui/tokens.css` — `:root` custom properties under `color-scheme: dark`. Fonts `--font-grotesk` (Bricolage Grotesque) and `--font-mono` (Martian Mono). Type scale `--type-display/title/body/control/label/data` + line heights. Backgrounds `--bg` (#010007), `--surface-1/2/3`, `--canvas-bg`. Borders `--line`, `--wire`. Shadows `--shadow-1/2` (chrome only). Text intensity `--text` / `--text-2` (90%) / `--text-3` (70%) / `--text-4` (50%) — `#ECEBF3` opacity over `#010007`. Single accent `--accent` (#06282F) reserved for decisions/selection/focus. Status colours `--ok`/`--warn`/`--danger`. Radii `--radius-control` (4px) / `--radius-panel` (6px) / `--radius-lg` (10px). Spacing 8px base `--space-1..6`. Durations `--duration-fast/normal/slow` (120/180/220ms), zeroed under `prefers-reduced-motion`. Light-theme override in a `prefers-color-scheme: light` media query (contradicts "dark theme only" AGENTS claim — light theme exists in code).
- **Primitives**: `src/ui/primitives/` — Button, Card, Chip, Collapsible, FeatherPen, Input, Popover, ScrollArea, Select, Separator, Switch, Tabs, Textarea, ToggleGroup, Tooltip (+ index barrel). Barrel `src/ui/primitives/index.ts` re-exports a subset (Button, Card, Chip, Input, Textarea, ToggleGroup, Switch, Select, Tabs*, ScrollArea, Separator, Collapsible, Popover, Tooltip, FeatherPen) — note `Collapsible`, `Popover`, `Tooltip`, `FeatherPen` are exported but some primitives (e.g. `FeatherPen`) are used by pages.
- **Pattern**: primitives accept `className` + `style` props but **component bodies primarily use inline `style={{ … var(--*) … }}` objects**, not Tailwind classes. `className` is passed through but rarely set by callers. No `@apply`, no `cn()`/`clsx` composition in components (though `clsx`, `tailwind-merge`, `class-variance-authority` are dependencies). Buttons: solid fill only (`accent`/`solid` variants); `quiet`/`ghost` variants exist in the `ButtonVariant` type but produce `background: 'transparent'` and `border: none` — contradicting the UI contract ("No outline, ghost or text-only buttons; quiet actions are links").
- **base.css**: `src/ui/base.css` (imported by index.tsx; not fully inspected).
- **Tailwind config**: `tailwind.config.js` present but components do not use utility classes; appears vestigial/underused.

## 5. Application structure — routes, pages, workspace, panels

Routes (router.tsx): `/` Landing, `/projects` Projects, `/p/:projectId` Workspace, `/settings` Settings, `/new` IntakeFlow.

- **Landing** (`src/pages/Landing.tsx`): hero with "Your projects" (/projects) and "Start designing" (/new) links; FeatherPen icon.
- **Projects** (`src/pages/Projects.tsx`): lists saved projects via `projectRepository.listProjects()`; open → `/p/:id`, new → `/new`.
- **Workspace** (`src/pages/Workspace.tsx` + `src/app/workspace/Shell.tsx`): 3-panel resizable layout (AI rail / canvas / design rail), per-project store keyed by route param.
- **Canvas** (`CanvasCol.tsx` → `CanvasCard.tsx`): screen tabs, zoom row, artboard card, tool strip. Recursive element rendering via the resolver. Selection overlay via outline/accent border.
- **Design rail** (`DesignRail.tsx` → `LayersPanel.tsx`, `Inspector.tsx`): layer tree + per-element inspector; all edits go through the store.
- **AI rail** (`AIRail.tsx` → `GeneratePanel.tsx`, `SpecPanel.tsx`, `DecisionList.tsx`): Generate / Spec / Decisions tabs.
- **Intake flow** (`src/app/intake-flow/IntakeFlow.tsx`, `SpecFlow.tsx`, `SpecPanel.tsx`): guided intake; `SpecFlow` renders `BlueprintEditor` and `DecisionDock`.

**Unreferenced / dead components** (present in `src/app/workspace/` but imported by nothing, not exported from `src/app/workspace/index.ts`):
- `src/app/workspace/SitemapBoard.tsx` — zero importers, not in barrel.
- `src/app/workspace/QuestionCard.tsx` — zero importers, not in barrel.
- `src/app/workspace/ScopePicker.tsx` — zero importers, not in barrel; also has a type bug: destructures `store` in params but `ScopePickerProps` interface declares no `store` field (uses `store: any` implicitly).

Referenced workspace components (used): Shell, CanvasCol, CanvasCard, ZoomRow, ScreenTabs, ToolStrip, DesignRail, LayersPanel, Inspector, AIRail, GeneratePanel, DecisionList, TopBar (all imported by Shell/CanvasCol/DesignRail/AIRail or the barrel). `BlueprintEditor` and `DecisionDock` are imported by `src/app/intake-flow/SpecFlow.tsx`; `DecisionDock` also by `GeneratePanel.tsx` — so those are live.

## 6. State management — QuilStore, command bus, persistence

- **QuilStore** (`src/app/store.ts`): wraps `ProjectState` (core/state.ts). Single `dispatch(command)` entry point. `getState()`/`getSnapshot()` return `ProjectState`; `subscribe()` for React (`useSyncExternalStore` consumers in CanvasCol, DesignRail, CanvasCard, AIRail). `getElement(id)` reads `state.nodes`. `isLeader()` / `getSaveStatus()` / `onSaveStatus()` delegate to persistence. Persistence is write-behind (300ms debounce `scheduleFlush`/`flush`), never on the interaction path.
- **Command schema** (`src/core/commands.ts`): Zod strict schemas for every command type (`set_property`, `add_element`, `add_section`, `remove_element`, `move_element`, `apply_candidate`, `record_candidate`, `supersede_decision`, `undo`/`redo`, `batch`, intake/spec/page commands). `designCommandSchema` is the discriminated union validated at the bus boundary.
- **apply** (`src/core/apply.ts`): `applyCommand` parses the command, checks idempotency (`seenCommandIds`), checks `baseRev === state.rev` (STALE_BASE), applies via Immer `produceWithPatches`, runs `validateProject` invariant check (dev/tests on, production sampled), records undo/redo, bumps `rev`. Scoped `set_property` with a `scope` creates/updates a `DesignDecision` rather than patching base props (decision-first model). `apply_candidate` re-validates against `targetDefs` and `validateCandidate` at apply time (AI output untrusted).
- **Decisions** (`src/core/decisions/registry.ts`, `resolver.ts`): scopes = instance/page/global; precedence rank instance(3) > page(2) > global(1), ties broken by `seq` desc then `id` asc (deterministic total order, not insertion order). `resolveElement` memoizes by `(element.rev, decision fingerprint)`; `buildDependencyIndex` supports incremental re-resolution of only affected elements. `resolve.ts` (`src/app/resolve.ts`) is a thin app-side memoized wrapper over `resolveElement`.
- **ProjectState** (`src/core/state.ts`): `schemaVersion: 4`, `pages`, `nodes` (DesignElement tree), `decisions`, `assets`, undo/redo stacks, `seenCommandIds`, `seenCandidateIds`, `candidateTrail`, `facts`, `pageIntake`, `intakeStatus`, `pageSpecs`, plus `bounds` (maxNodesPerPage 5000, maxDepth 32, maxHistory 200, maxPages 50, maxDecisions 10000, etc.). `createProjectState` factory.
- **Validation** (`src/core/validate.ts`): `validateProject(state)` invariant checker, runs after every command in dev/tests.

## 7. Dead code / gaps / inconsistencies

- **Dead components**: `SitemapBoard.tsx`, `QuestionCard.tsx`, `ScopePicker.tsx` — unreferenced, absent from the workspace barrel.
- **Unused font dependencies**: `@fontsource/inter`, `@fontsource/archivo`, `@fontsource/space-mono` are listed in package.json but `src/app/index.tsx` only imports Bricolage Grotesque and Martian Mono. (Harmless, but unused.)
- **Tailwind underused**: `tailwind.config.js` + postcss exist, but components use inline `var(--*)` styles; `className` pass-through exists in primitives but is rarely consumed. No `@apply`/`cn()` usage found.
- **Token violations**: core `apply.ts` `defaultSkeletonProps` hardcodes hex colours (`#ECECE8`, `#7C3AED`, `#F5F3EC`, `#141418`) and `radius: 10`, `shadow: 'shadow-1'` — presentational values in core, which should be pure and token-free per the UI contract and core purity rule.
- **Undefined token**: `Input.tsx` uses `fontSize: 'var(--type-base)'` but `tokens.css` defines `--type-body`/`--type-control`/`--type-data`/`--type-label`, not `--type-base` (silent fallback).
- **Button contract gap**: `ButtonVariant` includes `quiet`/`ghost` which render transparent/borderless — contrary to "No outline, ghost or text-only buttons."
- **Theme contradiction**: AGENTS.md UI contract says "dark theme only," but `tokens.css` contains a full `prefers-color-scheme: light` override.
- **ScopePicker bug**: destructures `store` not declared in its props interface (dead code anyway).
- **No console.log / debugger / TODO / FIXME found** in `src/` — clean of debug stubs.
- **No `.codegraph` source** consulted (only the DB exists; no symbol index queried per instructions).
- Tests present under `tests/` covering core commands, decisions, intake, persistence, validation, and UI (AIRail, DecisionList, GeneratePanel, SpecPanel, workspace). `tests/setup-persistence.ts` + `tests/setup-dom.ts` configure vitest.

## Files of note (absolute paths)

- `index.html`
- `package.json`
- `vite.config.ts`
- `tsconfig.json`
- `vitest.config.ts`
- `tailwind.config.js`
- `src/app/index.tsx`
- `src/router.tsx`
- `src/app/store.ts`
- `src/core/index.ts`
- `src/core/state.ts`
- `src/core/commands.ts`
- `src/core/apply.ts`
- `src/core/decisions/resolver.ts`
- `src/core/validate.ts`
- `src/core/elements.ts`
- `src/core/values.ts`
- `src/core/intake-schema.ts`
- `src/core/spec-ops.ts`
- `src/core/specs.ts`
- `src/core/generation.ts`
- `src/app/workspace/Shell.tsx`
- `src/app/workspace/CanvasCol.tsx`
- `src/app/workspace/CanvasCard.tsx`
- `src/app/workspace/DesignRail.tsx`
- `src/app/workspace/AIRail.tsx`
- `src/app/workspace/GeneratePanel.tsx`
- `src/app/workspace/DecisionList.tsx`
- `src/app/workspace/Inspector.tsx`
- `src/app/workspace/LayersPanel.tsx`
- `src/app/workspace/index.ts`
- `src/app/workspace/SitemapBoard.tsx` (dead)
- `src/app/workspace/QuestionCard.tsx` (dead)
- `src/app/workspace/ScopePicker.tsx` (dead)
- `src/app/workspace/BlueprintEditor.tsx` (live, via SpecFlow)
- `src/app/workspace/DecisionDock.tsx` (live, via SpecFlow/GeneratePanel)
- `src/app/resolve.ts`
- `src/app/command-id.ts`
- `src/app/byok.ts`
- `src/app/intake-flow/IntakeFlow.tsx`
- `src/app/intake-flow/SpecFlow.tsx`
- `src/app/intake-flow/SpecPanel.tsx`
- `src/pages/Workspace.tsx`
- `src/pages/Landing.tsx`
- `src/pages/Projects.tsx`
- `src/pages/Settings.tsx`
- `src/persistence/index.ts`
- `src/persistence/repository.ts`
- `src/persistence/indexeddb-repository.ts`
- `src/persistence/migration.ts`
- `src/persistence/serialize.ts`
- `src/persistence/save-status.ts`
- `src/ui/tokens.css`
- `src/ui/base.css`
- `src/ui/primitives/index.ts`
- `src/ui/primitives/Button.tsx`
- `src/ui/primitives/Card.tsx`
- `src/ui/primitives/Input.tsx`
- `docs/PERF.md`
