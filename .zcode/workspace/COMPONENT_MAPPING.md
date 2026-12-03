# Quil Component Mapping — Existing Source → Canonical Workspace

**Date:** 2026-12-03 · **Authority:** `.zcode/workspace/WORKSPACE_SPEC.json` / `.md`
**Scope of this document:** map every existing workspace-relevant source component onto the canonical hierarchy. Every entry below was verified against the actual source on branch `workspace-spec-consolidation`; nothing is assumed from documentation.

Dispositions used: **keep** (stays, may re-parent), **move** (same code, new region), **consolidate** (merged into another surface), **replace** (superseded by a new surface reusing its logic), **defer** (no change in the next implementation phase).

---

## 1. `src/app/workspace/` components

### Shell.tsx (331 lines) — `keep`, adapt
| Field | Value |
| --- | --- |
| Current responsibility | Full workspace composition: fixed TopBar + read-only banner (non-leader tab) + `react-resizable-panels` Group with left Panel B "ai-panel" (`AIRail`), centre Panel E "canvas-panel" (`CanvasCol`), right Panel C "design-panel" (`DesignRail`); owns the `QuilStore` instance, lifecycle gating (loading / RecoveryScreen for `not-found`/`error`), Shell-local `activePageId` + `selectedId` state, keyboard shortcuts (`v`/`h`, `/`, `z`/`Shift+z`), `store.init()`/`dispose()`. |
| New responsibility | Same owner role, re-composed: left panel = project header + Pages + Layers + Rules; centre = workspace header + Generation Stage + canvas + persistent Generation Box; right = tabbed Decisions / Page Spec / Inspect. |
| Importance | primary |
| New location | Root composition (unchanged file role) |
| Must preserve | Store lifecycle gating and recovery screens; single-writer read-only banner; keyboard shortcuts; init/dispose discipline; resizable-panels behaviour. |
| Required changes | Re-place panel contents per the canonical layout; keep `selectedId`/`activePageId` as the single selection/page model (do not duplicate into a store or a second controller); add a workspace header row above the stage strip. |

### TopBar.tsx (130 lines) — `keep`, adapt
| Field | Value |
| --- | --- |
| Current responsibility | 48px header: wordmark, project name (display-only — no `rename_project` command exists), live save-status chip (`store.getSaveStatus()`/`onSaveStatus`: saved\|saving\|unsaved\|error), undo/redo buttons (`undo`/`redo`), inert Preview button, settings link, saving/error Toast. |
| New responsibility | The canonical Header: project breadcrumb (project > page), current page, save status, undo/redo, Preview (inert), Export (inert), workspace menu (history/versions/settings/integrations/shortcuts). |
| Importance | secondary (supports the header region) |
| New location | Header |
| Must preserve | Save status sourced from the store only; undo/redo dispatch; toast behaviour. |
| Required changes | Add breadcrumb + page name (from `activePageId`), add inert Export, convert settings link into a workspace menu; Preview/Export must render disabled until real capabilities exist — no fake actions. |

### AIRail.tsx (106 lines) — `replace` (dissolved)
| Field | Value |
| --- | --- |
| Current responsibility | Left AI rail: tabs `generate` → GeneratePanel, `spec` → intake-flow SpecPanel, `decisions` → DecisionList; local `tab`/`pageId`/`targetId` state; footer BYOK key status. |
| New responsibility | None as a container. Its three tabs distribute to: GeneratePanel logic → Generation Box (centre bottom); SpecPanel → right Page Spec tab; DecisionList → right Decisions tab. |
| Importance | primary (its contents are; the container is not) |
| New location | Dissolved |
| Must preserve | Target (`targetId`) semantics — consolidate into selection-driven targeting; BYOK status display; default page resolution. |
| Required changes | Remove from Shell's left panel; do not port the container. Its subscribers use `subscribeSlice(s => s.pages.size)` — reuse that pattern in the new surfaces. |

### GeneratePanel.tsx (403 lines) — `replace` by Generation Box, logic reused
| Field | Value |
| --- | --- |
| Current responsibility | Target chips (only elements with a matching ComponentDef: `section`→hero, `button`→button), instruction input (≤280 chars), scope picker (instance\|screen\|global), Generate/Regenerate, error + stale-candidate warnings, DecisionDock variant tray, candidate-trail readout (last 8). Dispatches `edit_page_spec` (update_section status transitions generating/needs-approval/approved), `record_candidate`, `apply_candidate`. Calls `resolveVariantProvider().proposeVariants(...)` with 30s AbortController; staleness = `candidate.baseRev !== node.rev`; ≤3 candidates. |
| New responsibility | Engine of the **Generation Box**: same dispatch/timeout/stale logic, persistent at the bottom of the centre column, selection-driven target, draft preservation, in-flight duplicate-submission guard, cancellation affordance. |
| Importance | primary |
| New location | Central workspace, bottom region |
| Must preserve | Targeted variant generation exactly as it works today (hero/button only — do **not** claim full-page generation); scope semantics; stale handling; AbortController timeout; `edit_page_spec` status transitions. |
| Required changes | Lift draft state so it survives tab/stage changes; disable submit while a request is in flight; add context chip row (project/page/selection/spec status/pending count); wire cancellation; "Ask about design" mode is future — do not render a dead control for it. |

### DecisionList.tsx (216 lines) — `move`
| Field | Value |
| --- | --- |
| Current responsibility | Decisions tab inside AIRail: decisions sorted by `seq` desc, "N active" count, contradiction cards (`detectContradictions`) with fix actions (`remove-rule`→`supersede_decision`; `make-exception`→scoped `set_property`; `adopt-rule`→`set_property`; `review`→spec), scope chips, live `affectedCount`, orphaned/superseded dimming, instance-scope rows select the element. |
| New responsibility | The **Decisions** tab (right sidebar, default): same content, plus prominent unresolved-first ordering, pending counts, and (once the model supports them) rationale/preview/defer. |
| Importance | primary |
| New location | Right sidebar tab 1 (default) |
| Must preserve | Contradiction detection + all four fix actions; scope chips; affected counts; orphaned/superseded history display; no silent state conversion. |
| Required changes | Re-parent from AIRail to the right sidebar; add pending-candidates section (from `candidateTrail` outcome `proposed` + `needs-approval` frames); unresolved items first. |

### DecisionDock.tsx (63 lines) — `keep`
| Field | Value |
| --- | --- |
| Current responsibility | Presentational variant tray (`variants[]` with id/name/preview/active/stale, activeVariantId, onPreview/onApprove/onReject/onRegenerate/onRebase); STALE badge; stale → Rebase instead of Regenerate; Approve enabled only for the active variant. Store-free. |
| New responsibility | Same tray, used by the Generation Box (proposal previews) and referenced from the Decisions tab for candidate review. |
| Importance | primary |
| New location | Generation Box + Decisions tab context |
| Must preserve | Preview-does-not-mutate; approve-only-when-active; stale→rebase discipline; pure presentational contract (no store access). |
| Required changes | None structural; re-host. |

### DesignRail.tsx (54 lines) — `replace` (dissolved)
| Field | Value |
| --- | --- |
| Current responsibility | Right panel container: header ("Design tree" + page name), top 40% `LayersPanel`, remainder `Inspector` (or "No element selected"). Header button is a no-op (`onClick={() => {}}`). |
| New responsibility | None as a container. LayersPanel → left sidebar Layers; Inspector → right sidebar tab 3 Inspect. |
| Importance | secondary (contents matter, container does not) |
| New location | Dissolved |
| Must preserve | Page-name slice subscription pattern. |
| Required changes | Remove from Shell's right panel; port the "no selection" empty state to the Inspect tab. |

### LayersPanel.tsx (163 lines) — `move`
| Field | Value |
| --- | --- |
| Current responsibility | Flattened outline of `page.sectionIds` + `childIds` with depth indentation; row select; ↑/↓ reorder dispatching `move_element`; `subscribeSlice` over a joined `sectionIds` string (stable-selector discipline). |
| New responsibility | The **Layers** section of the left sidebar. |
| Importance | secondary |
| New location | Left sidebar, under Pages |
| Must preserve | Outline model, reorder command usage, stable-selector subscription. |
| Required changes | Re-parent; visibility/lock/rename are future capabilities — do not render dead toggles. |

### Inspector.tsx (554 lines) — `move`
| Field | Value |
| --- | --- |
| Current responsibility | Per-element property editor: `fieldSpecs` (text/label/alt/submitLabel, level, fontSize, fontWeight, lineHeight, align, padding, radius, shadow, fit, width/height, readonly items/fields/assetId, colours bgColor/color/textColor) grouped Content / Colour / Type / Space & shape, collapsible; commits via `set_property` after local Zod validation (`propsSchemas`); shows `applicableDecisions()` count; footer Duplicate (`batch` of one `add_element` with `dup-${id}`) and Delete (`remove_element`). |
| New responsibility | The **Inspect** tab (right sidebar, tab 3, secondary, responds to selection). |
| Importance | secondary |
| New location | Right sidebar tab 3 |
| Must preserve | Zod-validated commit path; decision count display; duplicate/delete commands; grouped layout. |
| Required changes | Re-parent; render inherited-vs-overridden provenance (resolver already computes it); per-property rule links are future work — do not fake them; interactions/responsive fields have no data model — omit, don't stub. |

### CanvasCol.tsx (84 lines) — `keep`, adapt
| Field | Value |
| --- | --- |
| Current responsibility | Centre column: `ScreenTabs` + `ZoomRow` + `CanvasCard` + `ToolStrip`; keeps `activePageId` valid. |
| New responsibility | Canvas region inside the centre column, below the Generation Stage strip; ScreenTabs moves out to the left sidebar (Pages), ZoomRow/ToolStrip fold into the canvas toolbar. |
| Importance | primary |
| New location | Central workspace (canvas area) |
| Must preserve | activePageId validity guard; composition order of canvas controls. |
| Required changes | Remove ScreenTabs from the column; add Generation Stage strip above; ensure the Generation Box below does not steal canvas height (box collapsible, canvas largest area). |

### CanvasCard.tsx (374 lines) — `keep`
| Field | Value |
| --- | --- |
| Current responsibility | The artboard: resolves props through `resolveElement(state, id, memo)` before rendering kinds section (archetypes stack\|centered\|split\|grid-2\|grid-3\|list), heading (h1–h6), text, button, card, navigation, form, image; empty page shows dashed skeleton + "Generate from blueprint" (`onGenerate` — never supplied by CanvasCol, test-only); click selects, background clears. |
| New responsibility | Unchanged: the Design Canvas projection. Decision-highlight and spec-mismatch overlays are future additions. |
| Importance | primary |
| New location | Central workspace |
| Must preserve | Projection purity (state → resolveElement → render); selection semantics; memoized resolution. |
| Required changes | None for re-composition. Do not supply `onGenerate` until a real capability backs it. |

### ScreenTabs.tsx (55 lines) — `move`, adapt
| Field | Value |
| --- | --- |
| Current responsibility | Page tabs with derived coverage dots (`empty\|half\|full` via `coverageOf`), first 6 + "…" overflow; a "+" button rendered with **no handler**. |
| New responsibility | Seed of the **Pages** section in the left sidebar (list, switch, status dots); "+" must dispatch `add_page` or be removed. |
| Importance | secondary |
| New location | Left sidebar |
| Must preserve | Coverage derivation; overflow behaviour. |
| Required changes | Convert tabs → list rows; fix or remove the handlerless "+" (capability honesty); per-page pending-decision and spec-status indicators are future additions. |

### ZoomRow.tsx (13 lines) — `keep`
| Field | Value |
| --- | --- |
| Current responsibility | −/+/Fit zoom buttons (25–200%, step 25), state lifted via props. |
| New responsibility | Canvas toolbar zoom controls (with undo/redo/preview/selection controls per canonical layout). |
| Importance | secondary |
| New location | Canvas toolbar |
| Must preserve | Zoom range/step semantics. |
| Required changes | Re-host next to ToolStrip controls. |

### ToolStrip.tsx (128 lines) — `keep`, adapt
| Field | Value |
| --- | --- |
| Current responsibility | Bottom tool strip `select\|frame\|text\|insert\|hand`; **only `insert` has real behaviour** (`add_element` via `insertParent`/`defaultPropsFor` from element-ops); others set local active state only. |
| New responsibility | Canvas toolbar tools (selection/insert real; frame/text/hand stay inert or are hidden until implemented — capability honesty). |
| Importance | secondary |
| New location | Canvas toolbar |
| Must preserve | `insertParent`/`defaultPropsFor` insertion logic; keyboard shortcut integration (`/`). |
| Required changes | Decide explicitly: hide inert tools or mark them disabled; do not ship dead toggles silently. |

### BlueprintEditor.tsx (91 lines) — `consolidate`, defer
| Field | Value |
| --- | --- |
| Current responsibility | Generic spec list editor; imported only by `intake-flow/SpecFlow.tsx` (lines 30–31). Not part of the Shell workspace. |
| New responsibility | None in the workspace: real spec editing is `intake-flow/SpecPanel.tsx`, which becomes the Page Spec tab. Leave SpecFlow as-is. |
| Importance | tertiary |
| New location | Unchanged (intake flow) |
| Must preserve | SpecFlow integration. |
| Required changes | None. |

### Lock.tsx (27), QuestionCard.tsx (72), ScopePicker.tsx (33), SitemapBoard.tsx (63) — `defer` (dormant scaffolding)
Not imported anywhere. `ScopePicker` takes `{store, elementId, property}` but never dispatches — its choice is local-only. Do not wire them into the workspace; either leave dormant or remove in a later cleanup pass (removal is out of scope for this task).

### index.ts (10 lines) — `keep`, update
Barrel exports Shell, CanvasCol, CanvasCard, ZoomRow, ScreenTabs, ToolStrip, DesignRail, LayersPanel, Inspector (not AIRail/GeneratePanel/DecisionList). Update exports as components re-parent; keep DesignRail's export while the file exists (internal name tolerated per naming rule).

## 2. Store, core, and supporting modules — all `keep` (binding contracts)

| File | Responsibility | Disposition |
| --- | --- | --- |
| `src/app/store.ts` (284) | QuilStore: lifecycle `uninitialized\|initializing\|ready\|not-found\|error`; leader election; `dispatch` fails closed (`BLOCKED`/`READ_ONLY` rule 'single-writer'); 300ms debounced flush, 10s timeout, 5 bounded retries (0.5s→8s), ops re-queued on failure; `subscribe`/`subscribeSlice` (Object.is)/`onSaveStatus`; `dispose()` flush + lock release. | **keep — the only write path. Do not duplicate.** |
| `src/app/command-id.ts` (13) | `newCommandId`/`newId` (seq + random; fixes Date.now collisions). | keep |
| `src/app/element-ops.ts` (98) | `insertParent`, `defaultPropsFor`, `insertableKinds`, `isContainer`. | keep |
| `src/app/provider-config.ts` (29) | Real LLM adapter only when key + http(s) endpoint stored, else mock. | keep |
| `src/app/byok.ts` (59) | localStorage `quil.provider` BYOK storage. | keep |
| `src/app/resolve.ts` (14) | Resolver wrapper. | keep |
| `src/app/colour.ts` (87) | `colourTargets`. | keep |
| `src/app/gestures.ts` (191), `pan.ts` (56), `resize.ts` (92), `overlay-box.ts` (13) | Gesture coalescing (`gestureId`), pan, resize, selection overlay box. | keep |
| `src/core/apply.ts` (1496) | Command bus / reducer for all 24 leaf command types; undo/redo (immer patches, max 200, gesture-keyed); orphaning (line 265); `instantiate_spec_skeleton` defaults; spec-changed flip (line 758). | keep |
| `src/core/commands.ts` (468) | Zod-strict command schemas with `commandId` + `baseRev`: `set_property`, `add_element`, `add_section`, `remove_element`, `move_element`, `apply_candidate`, `record_candidate`, `supersede_decision`, `undo`, `redo`, `batch`, `set_brief`, `set_intake_answer`, `apply_intake_update`, `set_intake_slot`, `edit_intake_fact`, `confirm_intake`, `add_page`, `remove_page`, `rename_page`, `set_starting_page`, `set_page_spec`, `edit_page_spec`, `approve_page_spec`, `instantiate_spec_skeleton`. | keep |
| `src/core/state.ts` (212) | Data model v4 (`schemaVersion: 4`): pages, nodes, decisions, assets, undo/redo stacks, idempotency sets, candidateTrail (200), turnRecords, brief, intakeAnswers, pageSpecs, intake, bounds (maxHistory 200, maxPages 50, maxSpecSections 20…). | keep |
| `src/core/specs.ts` (214) | PageSpec model; `FrameStatus` = pending\|generating\|needs-approval\|approved\|spec-changed; `validatePageSpec`; `assessSpecQuality`. | keep |
| `src/core/spec-ops.ts` (246) | Atomic spec ops (add/remove/move/update section\|element) + uniqueKey collision handling. | keep |
| `src/core/generation.ts` (639) | `targetDefs` = hero (section) + button only; prop allowlists + validators; hard constraints (contrast WCAG AA 4.5:1 via culori, finite/positive numbers, dedupe); `buildGenerationContext`/`buildVariantContext`; `variantOutputSchema` 1–3 candidates. | keep |
| `src/core/decisions/registry.ts`, `resolver.ts` | `upsertDecision` (idempotent, supersedes matching approved); scope rank instance > page > global; memoized `resolveElement` with provenance; `buildDependencyIndex`. | keep |
| `src/core/contradictions.ts` (286) | `detectContradictions` + fix kinds (remove-rule / make-exception / adopt-rule / review). | keep |
| `src/core/intake-schema.ts` (558) | SlotValue/SlotBasis, TurnRecord, `renderBrief`. | keep |
| `src/persistence/*` (repository, indexeddb-repository 805, serialize, migration, save-status) | Dexie DB `Quil`, op-log replay, snapshot every 50 ops, FNV-1a checksum, leader election, PersistenceError codes. | keep — **no second persistence mechanism** |
| `src/modules/variants/*`, `src/modules/intake/*` | Mock/LLM/BYOK provider adapters; intake orchestrator. | keep |
| `src/app/intake-flow/IntakeFlow.tsx` (475), `SpecFlow.tsx` (535), `SpecPanel.tsx` (480) | Project creation (persists before navigating to `/p/:id`); spec journey (uses BlueprintEditor + DecisionDock); **the full spec editing UI** (`edit_page_spec`/`approve_page_spec`/`set_page_spec` inline editors). | keep; SpecPanel is **re-hosted** as the Page Spec tab source |

## 3. New surfaces required (no existing component — see IMPLEMENTATION_SEQUENCE.md)

| New surface | Seeds from |
| --- | --- |
| Generation Stage strip (derived status) | FrameStatus aggregate + candidateTrail + in-flight request flags; no fake stages |
| Generation Box (persistent centre-bottom) | GeneratePanel.tsx logic |
| Right sidebar tab container (Decisions / Page Spec / Inspect) | AIRail tab pattern; DesignRail dissolves |
| Left sidebar Pages/Layers/Rules sections | ScreenTabs, LayersPanel, new Rules aggregation over decisions + contradictions |
| Workspace menu (header) | TopBar settings link |
| Rules section UI | registry + contradictions (data exists, no UI) |
| Responsive preview presets | nothing (future) |

## 4. Rule check

- **No second canvas/editor, no second store, no duplicated dispatch/persistence** — every row above re-parents or re-hosts existing modules; nothing in the mapping forks `editor` behaviour or state ownership.
- **Targeted generation honesty** — the mapping preserves hero/button targeted generation as the only real generation capability; `instantiate_spec_skeleton` is deterministic fill, not AI page generation.
- **Naming** — user-facing labels use the canonical terms; internal file names (`DesignRail.tsx`, `AIRail.tsx`) may persist until removal is safe.
