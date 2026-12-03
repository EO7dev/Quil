# Quil Component Mapping — Existing Source → Authoritative Architecture

**Date:** 2026-12-03 · **Authority:** `.zcode/plans/design-plan-report.md` §3–§4, `.zcode/plans/design-constitution-report.md` §4–§5, `design_plan (2).md` §4–§5, `.zcode/plans/behaviour-state-report.md`, `.zcode/plans/style-layout-report.md`, `.zcode/plans/repo-cartography-report.md`. Conforming detail: `.zcode/workspace/WORKSPACE_SPEC.json` / `.md`.
**Scope:** map every existing workspace-relevant source component onto the authoritative architecture — Left: Pages/Layers/Rules; Centre: Blueprint/Design/Review modes; Right: Build/Inspect contextual dock; Header: project menu/mode switch/save state/undo/redo/preview. Every current-responsibility entry is verified against actual source and the stage-4/5 reports; nothing is assumed from stale documentation.

Dispositions: **reuse** (behaviour preserved, re-composed), **reorganize** (new region/mode, same engine), **merge** (absorbed into another surface), **retire** (dead code — do not surface), **defer** (no change this phase).

---

## 1. `src/app/workspace/` components

### Shell.tsx (331 lines) — `reuse`, re-composed
| Field | Value |
| --- | --- |
| Current responsibility (verified) | TopBar + read-only banner (non-leader tab) + `react-resizable-panels` Group: left Panel B "ai-panel" (`AIRail`, 320–360px, default 340), centre Panel E "canvas-panel" (`CanvasCol`), right Panel C "design-panel" (`DesignRail`, 300–340px). Owns the `QuilStore` instance (`new QuilStore(createProjectState(projectId, 'Untitled Project'))`), lifecycle gating (loading → `RecoveryScreen` for `not-found`/`error`), Shell-local `activePageId` + `selectedId`, keyboard shortcuts (`v`/`V` select, `h`/`H` hand, `/` insert text element, `z`/`Shift+z` undo/redo, ignored in editable fields), `store.init()`/`dispose()`. |
| Target responsibility | Shell hosting the authoritative composition: header + activity strip + left nav (Pages/Layers/Rules) + central mode region (Blueprint \| Design \| Review) + right contextual dock (Build \| Inspect). Shell-level state becomes the single workspace controller contract: `activePageId, selectedId, mode, dock visibility, zoom, tool, candidate preview, request state`. |
| Importance | primary |
| Must preserve | Store lifecycle gating + recovery screens; read-only single-writer banner; keyboard shortcuts (ignored in editable fields); init/dispose discipline; resizable panels. |
| Required changes | Re-compose panels per authoritative layout (52px header, 48px activity strip, 272px left, flexible canvas, 332px right at 1440×900; `minmax(0,1fr)`, `min-height:0`, `100dvh`; separators not gutters; 40px canvas breathing). Do not create a second controller or a second editor. |

### TopBar.tsx (130 lines) — `reuse`, re-composed
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Fixed 48px header (hardcoded height, should be `var(--topbar-height)`): wordmark, project name (display-only — no `rename_project` command exists), live save-status chip (`store.subscribe` + `onSaveStatus`: saved\|saving\|unsaved\|error), undo/redo (`undo`/`redo`, no baseRev — branded commandId prevents collisions), inert Preview button, settings link. |
| Target responsibility | The authoritative header: project menu (Projects, rename if supported, settings), mode switch (Blueprint \| Design \| Review), actual save state, undo/redo, Preview. Not fixed over content. No export action until supported. |
| Importance | primary (header region) |
| Must preserve | Save status sourced from the repository only; undo/redo dispatch; toast/announcement behaviour. |
| Required changes | Add mode switch + project menu; un-fix positioning per design_plan (2).md §4; Preview stays inert until a real capability exists. |

### AIRail.tsx (106 lines) — `merge` (dissolved)
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Left AI rail (Panel B): tabs `generate` → GeneratePanel, `spec` → intake-flow SpecPanel, `decisions` → DecisionList; local `tab` (default 'spec'), `pageId`, `targetId`; BYOK key-status footer (colour-only dot — recorded violation). |
| Target responsibility | None as a container. Contents distribute: GeneratePanel engine → **Build** tab (right dock); SpecPanel → **Blueprint** mode (centre); DecisionList → **Review** mode / **Rules** surface. "Move AI to the right dock, not a permanent left rail" is the authoritative decision (`design_plan (2).md` §4). |
| Importance | primary (contents matter; container does not) |
| Must preserve | Target (`targetId`) semantics — consolidate into the controller's selection/target model; default page resolution; stable-selector subscriptions. |
| Required changes | Remove from Shell's left panel; do not port the container; the left region becomes project navigation only. |

### GeneratePanel.tsx (403 lines) — `reorganize` → Build tab (engine reused)
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Target chips (sections→hero, buttons→button via `targetDefFor`), instruction input (`MAX_INSTRUCTION_CHARS = 280`), scope picker (instance\|screen\|global, default instance), Generate/Regenerate, error + stale warnings (`candidate.baseRev !== node.rev`), DecisionDock tray, candidate-trail readout. Dispatches `edit_page_spec` (update_section FrameStatus transitions), `record_candidate`, `apply_candidate`. `resolveVariantProvider().proposeVariants()` with 30s AbortController; candidates ≤3 (`variantOutputSchema`); `buildVariantContext` history = last 5 non-approved trail entries. |
| Target responsibility | The **Build** tab engine: same lifecycle re-hosted with target breadcrumb (page/section/element), stage list from actual capabilities, active constraints collapsed with count + expandable source, composer 3–6 lines, variant count 1–3, running/cancel/error/empty states, request ID + revision tracked internally. Label "Generate alternatives" (only element variants are supported); page generation marked unavailable until implemented. |
| Importance | primary |
| Must preserve | Targeted variant generation exactly as it works (hero/button only — full-page generation does not exist); scope semantics; stale handling; AbortController timeout; `edit_page_spec` FrameStatus transitions; no fake streaming or invented progress. |
| Required changes | Right-dock composition is new UI; per-target composer draft; cancellation affordance; candidate preview must not change project revision (already true — keep). |

### DecisionDock.tsx (63 lines) — `reuse`
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Presentational candidate tray: `variants[]` (id/name/preview/active/stale), onPreview/onApprove/onReject/onRegenerate/onRebase; STALE badge; stale → Rebase instead of Regenerate; Approve enabled only for the active variant. Store-free; fed by both GeneratePanel and SpecFlow. |
| Target responsibility | Candidate tray inside **Review** mode (and referenced from Build for inline previews). |
| Importance | primary |
| Must preserve | Preview-does-not-mutate; approve-only-when-active; stale→rebase discipline; pure presentational contract. |
| Required changes | Re-host in Review mode; the scope sheet and impact diff around it are new UI. |

### DecisionList.tsx (216 lines) — `reorganize` → Review mode + Rules evidence
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Decisions rows sorted `seq` desc (documented total order), "N active" count, contradiction cards (`detectContradictions` memo) with fix actions: remove-rule → `supersede_decision`; make-exception → scoped `set_property`; adopt-rule → `set_property`; review → `onReviewSpec`. Scope chips, live `affectedCount`, orphaned/superseded dimming (`opacity: 0.55`), instance-scope rows selectable. |
| Target responsibility | Decision history and contradiction handling surface through **Review** mode and the **Rules** table (property/value/scope/source/impact with precedence detail). |
| Importance | primary |
| Must preserve | All four contradiction fix actions; scope chips; affected counts (deterministic); orphaned/superseded history retention; no silent state conversion. |
| Required changes | Re-parent; do not ship as a right-sidebar "Decisions" tab (v1 proposal — withdrawn). |

### DesignRail.tsx (54 lines) — `merge` (dissolved)
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Right panel (Panel C): header ("Design tree" button is a **no-op** `onClick={() => {}}` — recorded violation), top 40% `LayersPanel` (hardcoded `flex: '0 0 40%'`), remainder `Inspector` ("No element selected" empty state). Width 300 hardcoded. |
| Target responsibility | None as a container. LayersPanel → left nav **Layers**; Inspector → right dock **Inspect** tab. The right dock becomes Build \| Inspect contextual tabs. |
| Importance | secondary (contents matter; container does not) |
| Must preserve | Page-name slice subscription pattern; empty-selection state concept (moves to Inspect tab). |
| Required changes | Remove from Shell's right panel; eliminate the no-op header button; width hardcoding replaced by the 280–400px dock contract. |

### LayersPanel.tsx (163 lines) — `reuse`, re-parented
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Depth-flattened outline of `page.sectionIds` + `childIds` (`paddingLeft: depth * 12`); row select; ↑/↓ reorder dispatching `move_element` with sibling bounds check; `subscribeSlice` over a joined `sectionIds` string (stable-selector discipline). |
| Target responsibility | The **Layers** section of the left navigation; tree follows the active page and selected node. |
| Importance | secondary |
| Must preserve | Outline model, `move_element` reorder, stable-selector subscription. |
| Required changes | Re-parent to left nav; keyboard reorder alternatives (design_plan §5); rename/visibility/lock have no commands — do not surface. dnd-kit only where the command supports reorder. |

### Inspector.tsx (554 lines) — `reuse`, re-parented
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Per-element property editor: `fieldSpecs` (text/label/alt/submitLabel, level, fontSize, fontWeight, lineHeight, align, padding, radius, shadow, fit, width/height, readonly items/fields/assetId, colours bgColor/color/textColor) grouped Content / Colour / Type / Space & shape, collapsible; commits via `set_property` after local Zod validation (`propsSchemas`); `applicableDecisions` count; footer Duplicate (`batch` + `add_element` with `dup-${id}`) and Delete (`remove_element`). Colour swatches have no dispatch handler (recorded). |
| Target responsibility | The **Inspect** tab of the right dock: groups Content, Layout, Appearance, Rules; label-left/control-right rows; inherited source under value; "Change shared rule" and "Override here" as separate actions; no-selection state shows page properties/coverage + useful next step. |
| Importance | primary |
| Must preserve | Zod-validated commit path; decision count; duplicate/delete commands; grouped layout. |
| Required changes | Re-parent; render inherited-vs-overridden provenance (resolver computes it); interactions/responsive fields have no data model — omit, do not stub; "Layout/Appearance/Rules" grouping is a reorganization of the existing groups. |

### CanvasCol.tsx (84 lines) — `reuse`, re-composed
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Centre column (Panel E): `ScreenTabs` + `ZoomRow` + `CanvasCard` + `ToolStrip`; keeps `activePageId` valid (falls back to first page); owns local zoom state. Full ProjectState subscription (one of the 12 — narrowing priority). |
| Target responsibility | The **Design** mode canvas region: canvas top bar (page name, viewport, zoom fit/100%, preview) + CanvasCard + floating bottom toolbar (Select/Hand/Insert). ScreenTabs leaves for the left-nav Pages. |
| Importance | primary |
| Must preserve | activePageId validity guard; canvas/overlay coordinate consistency; zoom state sharing. |
| Required changes | Remove ScreenTabs; add canvas top bar composition; 40px inner breathing room; independent scrolling; no fixed canvas width — flexible `minmax(0,1fr)`. |

### CanvasCard.tsx (374 lines) — `reuse`
| Field | Value |
| --- | --- |
| Current responsibility (verified) | The artboard: `ResolverMemo` cleared on state change; `resolveElement(state, id, memo)` before rendering kinds section (layout presets stack\|centered\|split\|grid-2\|grid-3\|list), heading (`h${level}` clamped 1–6), text, button, card, navigation, form, image (default → null); `transform: scale(zoom/100)`; click selects (`stopPropagation`), background deselects; empty-page skeleton with Generate button only when `onGenerate` supplied (never supplied by CanvasCol — test-only); selection outline `var(--focus-width) solid var(--accent)`. |
| Target responsibility | Unchanged as the Design mode renderer. Keyboard-operable canvas elements are a required a11y addition. |
| Importance | primary |
| Must preserve | Projection purity (structured project state → resolveElement → render); selection semantics; memoized resolution; no drag/resize/scrub handlers (none exist). |
| Required changes | Keyboard operability (A9 recorded violation); do not supply `onGenerate` until a real capability backs it; `maxWidth: 1200` hardcoding replaced by flexible sizing. |

### ScreenTabs.tsx (55 lines) — `reuse`, re-composed → Pages
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Page tabs with derived coverage dots (`coverageOf`: empty / `full` if elementCount ≥ sections×3 / half), first 6 + "…" overflow (`zIndex: 50`, `maxHeight: 200px`), "+" button with **no handler**. CoverageDot is colour-only (recorded a11y violation A2). |
| Target responsibility | Seed of the left-nav **Pages** section: searchable list, active row accent-soft, real add/rename/delete/start-page commands; per-page status. |
| Importance | secondary |
| Must preserve | Coverage derivation (must add text/state semantics — no colour-only); overflow behaviour pattern. |
| Required changes | Tabs → list rows; fix or remove the handlerless "+" (capability honesty); rename/delete require existing commands (they exist); duplicate/reorder have no commands — omit. |

### ZoomRow.tsx (13 lines) — `reuse`
| Field | Value |
| --- | --- |
| Current responsibility (verified) | −/+/Fit zoom buttons (25–200%, step 25), state lifted via props; quiet variants flagged (I6). |
| Target responsibility | **Canvas top bar** zoom controls (page name, viewport, zoom fit/100%, preview). |
| Importance | secondary |
| Must preserve | Zoom range/step semantics; coordinate-consistent transform sharing with overlays. |
| Required changes | Re-host into the canvas top bar; variant compliance per token migration. |

### ToolStrip.tsx (128 lines) — `reuse`, wired or trimmed
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Bottom tool strip `select\|frame\|text\|insert\|hand`; **only `insert` dispatches** (`add_element` via `insertParent`/`defaultPropsFor` from element-ops); others set local active state only. |
| Target responsibility | **Floating bottom toolbar**: Select, Hand, Insert, optionally Text if functional. "Do not expose a freeform frame tool if model cannot represent it." |
| Importance | secondary |
| Must preserve | `insertParent`/`defaultPropsFor` insertion logic; `/` shortcut integration. |
| Required changes | Wire actual tools or omit unsupported ones — Select/Hand have no real behaviour today (capability honesty); drop `frame` unless the model can represent it. |

### BlueprintEditor.tsx (91 lines) — `defer` (stays with SpecFlow)
| Field | Value |
| --- | --- |
| Current responsibility (verified) | Element rows (kind select, move up/down, remove) + Approve; imported only by `intake-flow/SpecFlow.tsx`; not part of the Shell workspace. |
| Target responsibility | None in the workspace: real Blueprint-mode editing is `intake-flow/SpecPanel.tsx`, re-hosted as the Blueprint central document. Leave SpecFlow as-is. |
| Importance | tertiary |
| Must preserve | SpecFlow integration. |
| Required changes | None. |

### Lock.tsx (27), QuestionCard.tsx (72), ScopePicker.tsx (33), SitemapBoard.tsx (63) — `retire` (dead code)
Not imported anywhere; not in the barrel (repo-cartography: "zero importers"). ScopePicker additionally has a type bug (destructures `store` that its props interface lacks). Per the constitution's risk register: "Do not surface them without an explicit product need and integration." Do not wire into the workspace; retirement (file removal) is a separate cleanup decision — not done in this documentation task.

### index.ts (10 lines) — `reuse`, update
Barrel exports Shell, CanvasCol, CanvasCard, ZoomRow, ScreenTabs, ToolStrip, DesignRail, LayersPanel, Inspector (not AIRail/GeneratePanel/DecisionList). Update as components re-parent; internal file names may persist where renaming adds risk.

## 2. Intake-flow components

| File | Current responsibility (verified) | Disposition |
| --- | --- | --- |
| `src/app/intake-flow/IntakeFlow.tsx` (472–475) | Project creation journey (stages key→questions→stack→done); creates its own temporary QuilStore; dispatches intake commands + `add_page`×N + `confirm_intake`; `writeSnapshot` before navigating to `/p/:projectId` | `reuse` — becomes the authoritative **Discovery `/new`** screen (one useful question per turn, confirmed vs inferred facts, never silently fake results) |
| `src/app/intake-flow/SpecFlow.tsx` (535) | Page-level journey: pick-page → questions → spec → variants → done; `step()` orchestrator; `suggestSpec` via `intakeProvider.generatePageSpec` + `validatePageSpec`; `handleApproveSpec` = `set_page_spec` → `approve_page_spec` → `instantiate_spec_skeleton`; `handleApproveVariant` = `apply_candidate` instance scope | `reuse` — remains the /new discovery flow feeding Blueprint; its approve chain is the specification-flow implementation |
| `src/app/intake-flow/SpecPanel.tsx` (480) | Full spec editing surface: `dispatchOps` → `edit_page_spec` (baseSpecVersion STALE_SPEC guard); `approve_page_spec` → `onApproved`; purpose/layout/emphasis editing; element toggles; AddFrame/AddElement ops; `assessSpecQuality` warnings | `reorganize` — the **Blueprint mode** editing engine (central document layout is new UI around it) |
| `src/app/workspace/BlueprintEditor.tsx` (91) | Simple element list editor used only by SpecFlow | `defer` — unchanged |

## 3. Store, core, persistence — all `reuse` (binding contracts)

| File | Responsibility (verified) | Disposition |
| --- | --- | --- |
| `src/app/store.ts` (284) | QuilStore: `dispatch` → `applyCommand`; Immer patches; `validateProject`; rev bump; undo/redo (max 200, gesture-keyed); idempotency (`seenCommandIds`); lifecycle `uninitialized\|initializing\|ready\|not-found\|error`; leader election (Web Locks + FallbackLock + BroadcastChannel); 300ms debounced flush (10s timeout, 5 bounded retries 0.5s→8s, ops re-queued); `subscribe`/`subscribeSlice` (Object.is)/`onSaveStatus`/`getElement`/`isLeader`; `dispose()` flush + lock release | **The only write path. Never duplicate.** |
| `src/core/commands.ts` (468) | Zod-strict discriminated union of 25 command types (design / intake / page-spec sets) with `commandId` + `baseRev`; 23 error codes | keep |
| `src/core/apply.ts` (1496) | Command bus reducer; baseRev staleness (`STALE_BASE`); scoped `set_property` creates/updates decisions ("decision-first model"); `apply_candidate` re-validates against `targetDefs` + `validateCandidate` (AI output untrusted); orphaning on element delete; `instantiate_spec_skeleton` (idempotent); spec-changed flip | keep |
| `src/core/state.ts` (212) | ProjectState v4: pages, nodes, decisions, assets, undo/redo, idempotency sets, candidateTrail (200), turnRecords, facts, pageIntake, pageSpecs, bounds (maxNodesPerPage 5000, maxDepth 32, maxHistory 200, maxPages 50, maxDecisions 10000) | keep |
| `src/core/specs.ts` (214) / `spec-ops.ts` (246) | PageSpec model; FrameStatus = pending\|generating\|needs-approval\|approved\|spec-changed; `validatePageSpec`; `assessSpecQuality`; atomic spec ops with uniqueKey collision handling | keep |
| `src/core/generation.ts` (639) | `targetDefs` = hero (section) + button only; prop allowlists + validators; hard constraints (contrast WCAG AA 4.5:1 via culori, finite/positive numbers, dedupe); `buildGenerationContext`/`buildVariantContext`; `variantOutputSchema` 1–3 | keep |
| `src/core/decisions/registry.ts`, `resolver.ts` | `upsertDecision` (idempotent, supersedes matching approved); precedence rank instance(3) > page(2) > global(1), ties seq desc then id asc; memoized `resolveElement` by (element.rev, decision fingerprint); `buildDependencyIndex` | keep |
| `src/core/contradictions.ts` (286) | `detectContradictions` + fix kinds (remove-rule / make-exception / adopt-rule / review) | keep |
| `src/core/intake-schema.ts` (558) | SlotValue/SlotBasis, TurnRecord, `renderBrief` | keep |
| `src/persistence/*` | Dexie DB `Quil`; write-behind op-log + snapshot every 50 ops with FNV-1a checksum; Web Locks single writer; BroadcastChannel flush notify; `PersistenceError` codes; Map→entry-array serialization | keep — **no second persistence mechanism** |
| `src/modules/variants/*`, `src/modules/intake/*` | Mock/LLM/BYOK provider adapters; intake orchestrator | keep |
| `src/app/element-ops.ts` (98), `byok.ts` (59), `provider-config.ts` (29), `resolve.ts` (14), `colour.ts` (87), `command-id.ts` (13), `gestures.ts` (191), `pan.ts` (56), `resize.ts` (92), `overlay-box.ts` (13) | Supporting modules (insertion helpers, BYOK storage, provider gating, resolver wrapper, colour targets, id generation, gestures/pan/resize/overlay) | keep |
| Editor behaviour (design-plan-report §3: "reuse the existing editor behavior rather than creating a second independent editor") | The audited archive's standalone editor module is **not present in the current tree**; the tested selection/zoom/pan/gesture/undo behaviour lives in `CanvasCol.tsx`, `CanvasCard.tsx`, `gestures.ts`, `pan.ts`, `resize.ts` and the store's undo/redo. Reuse those; **never fork a second editor**. |

## 4. Retirement list (dead code — do not surface; removal is a separate decision)

`SitemapBoard.tsx`, `QuestionCard.tsx`, `ScopePicker.tsx` (zero importers, not in barrel; ScopePicker has a props/type bug). Unused primitives with no confirmed consumer: Select, Popover, Tooltip, ScrollArea, Separator, Collapsible — per the constitution risk register, do not surface without explicit product need; accessible Radix behaviour is required where they are used in the target design.

## 5. Rule check

- **No second editor, no second store, no duplicated dispatch/persistence** — every row re-parents or re-hosts existing modules; nothing forks `editor` behaviour or state ownership.
- **Capability honesty** — targeted hero/button generation + deterministic skeleton fill are the only real generation capabilities; full-page generation does not exist and is never claimed.
- **Authoritative composition preserved** — Blueprint, Design, and Review remain distinct central modes; Build and Inspect remain right-dock tabs; Pages, Layers, and Rules remain left-nav responsibilities; the AI composer lives in Build (right), never a left rail or centre strip.
- **Naming** — user-facing labels use Blueprint / Design / Review / Build / Inspect / Pages / Layers / Rules; the v1 labels ("Decisions" tab, "Page Spec" tab, "Generation Stage", "Generation Box") are not used as surface names; internal code names (e.g. `DesignRail.tsx`) may persist until removal is safe.
