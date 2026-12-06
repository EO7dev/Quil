# Traceability Matrix

**Part of:** `.zcode/design-system/` planning deliverable · **Date:** 2026-12-03 · **Reconciled:** 2026-12-04 (Deep Obsidian authority reconciliation — see `AUTHORITY-RECONCILIATION-REPORT.md`)
Cross-references every decision, token, component, screen, interaction, implementation task, and test. The machine-readable twin is `json/traceability-matrix.json` (validated; canonical). This document is the human-readable projection. IDs are stable and never reused for a different item.

## 1. ID spaces

| Prefix | Entity | Count | Defined in |
|---|---|---|---|
| DEC- | Design decisions | 18 (+DEC-014s structural rider) | DECISION-AND-RISK-REGISTER §1–§3 |
| TOK- | Design tokens | 021 colour + 010 type + 017 geometry/space + 007 motion = 55 | 01 §5–§8, 05 §3 |
| CMP- | Components | 046 | 02 §3–§7 |
| SCR- | Screens/modes | 008 | 04 §2–§9 |
| INT- | Interactions | 020 | 05 §2 |
| F- | Functional preservation items | 018 | 03 §6 |
| IMP- | Implementation tasks | 024 | 06 §3 |
| TST- | Tests | 028 | 06 §5 (+ stage docs) |
| ASM- | Assumptions | 006 | DECISION-AND-RISK-REGISTER §4 |
| CNF- | Source conflicts | 010 | DECISION-AND-RISK-REGISTER §7 |
| DEF- | Deferred functionality | 016 | DECISION-AND-RISK-REGISTER §5 |
| RSK- | Technical risks | 008 | DECISION-AND-RISK-REGISTER §6 |

## 2. Decision → artifact traceability

**Decision status (IMP-001 authority reconciliation, user approval, 2026-12-04):** DEC-001, DEC-002, DEC-003, DEC-004, DEC-005, DEC-006, DEC-007, DEC-008, DEC-009, DEC-010, DEC-011, DEC-012, DEC-014 and DEC-018 are `APPROVED` (user approval, IMP-001 mandate, 2026-12-04). The approved technology foundations are recorded as FND-ICON (Lucide React exclusively) and FND-COMP (shadcn/ui customized to Deep Obsidian). Standing decisions carry over unchanged: DEC-013 (dark-first launch — now expressed with Deep Obsidian); DEC-015 is amended (canvas sits between shell and panel, `#0E1219`; the "canvas distinct from shell" invariant is retained); DEC-016 and DEC-017 unchanged. The final direction is **Deep Obsidian**; Dark Technical Studio (2026-12-03 planning direction) and Paper/Ink light-first are superseded.

| Decision | Tokens | Components | Screens | Interactions | Tasks | Tests |
|---|---|---|---|---|---|---|
| DEC-001 direction | all TOK | all CMP | all SCR | all INT | IMP-001 | TST-027 |
| DEC-002 palette | TOK-001–021 | all styled CMP | all SCR | — | IMP-001, IMP-002, IMP-003 | TST-001, TST-002, TST-027 |
| DEC-003 typography | TOK-030–039 | all | SCR-001 (hero) | — | IMP-002, IMP-012 | TST-002 |
| DEC-004 hit areas | TOK-054–056 | CMP-002, 006, 012, 014, 015, 021, 024 | all workspace | INT-002/004 | IMP-005, IMP-012 | TST-003 |
| DEC-005 inert policy | — | CMP-014, 021, 016, 045 | SCR-005, 007 | INT-003 | IMP-007, IMP-017, IMP-021 | TST-014, TST-008 |
| DEC-006 decision-model | — | CMP-040, 042, 043 | SCR-006 | INT-016/017 | IMP-020 | TST-025 |
| DEC-007 strip contents | — | CMP-007 | workspace | INT-012 | IMP-009 | TST-021 |
| DEC-008 stale-tab | — | CMP-013 | SCR-008 | — | IMP-022 | TST-010 |
| DEC-009 delete UX | — | CMP-046 | SCR-002 | INT-009 | IMP-014 | TST-005 |
| DEC-010 BYOK | — | SCR-008 forms | SCR-008 | INT-010 | IMP-022 | TST-010 |
| DEC-011 prefs | — | CMP-008, 010 | workspace | INT-019 | IMP-004, IMP-010 | TST-026 |
| DEC-012 gen scope | — | CMP-027 | SCR-005 right | INT-015 | IMP-019 | TST-024 |
| DEC-013 dark-first | TOK-001–021 | — | — | — | IMP-001 | TST-001 |
| DEC-014 motion values | TOK-060–066 | overlays, docks | all | all INT | IMP-002, IMP-012 | TST-027 |
| DEC-015 canvas | TOK-004/005 | CMP-022 | SCR-005 | — | IMP-002, IMP-017 | TST-027 |
| DEC-016 press removal | base.css | primitives | all | — | IMP-002, IMP-012 | TST-003 |
| DEC-017 undefined tokens | TOK-043–050 | CMP-030, ToggleGroup, pages | SCR-001/002/003/008 | — | IMP-002 | TST-002 |
| DEC-018 theming | TOK-001–021 | — | SCR-008 | — | IMP-001, IMP-002, IMP-022 | TST-001 |

## 3. Component → screen → task traceability (majors)

| Component | Screens | Tasks | Tests |
|---|---|---|---|
| CMP-001 WorkspaceShell | all workspace | IMP-004 | TST-012 |
| CMP-002 AppHeader | workspace | IMP-005 | TST-013, TST-019 |
| CMP-003 ModeSwitch | workspace | IMP-005 | TST-020 |
| CMP-004 ProjectMenu | workspace | IMP-005 | TST-013 |
| CMP-005 SaveStateChip | workspace | IMP-005 | TST-019 |
| CMP-006 UndoRedoControls | workspace | IMP-005 | TST-019 |
| CMP-007 ActivityStrip | workspace | IMP-009 | TST-021 |
| CMP-008/009 LeftPanel/CentreRegion | workspace | IMP-004, IMP-007 | TST-012, TST-014 |
| CMP-010 RightDock | workspace | IMP-008 | TST-012 |
| CMP-012 DockTabs | workspace | IMP-008 | TST-020 |
| CMP-013 ReadOnlyBanner | workspace | IMP-004 (kept) | TST-010 |
| CMP-014 PagesList | SCR-004 left | IMP-007 | TST-014, TST-015 |
| CMP-015 LayersTree | SCR-005 left | IMP-007 | TST-016, TST-017 |
| CMP-016 RulesTable | SCR-007 | IMP-021 | TST-009 |
| CMP-020–024 canvas chrome | SCR-005 | IMP-017 | TST-008, TST-016 |
| CMP-026 BlueprintMode | SCR-004 | IMP-016 | TST-007 |
| CMP-027 BuildPanel | SCR-005 right | IMP-019 | TST-024 |
| CMP-028 InspectPanel | SCR-005 right | IMP-018 | TST-023 |
| CMP-029/030/031/032 editing controls | SCR-005, 008 | IMP-012, IMP-018 | TST-023 |
| CMP-033 StatusBadge | SCR-004/005/006 | IMP-012 | TST-007, TST-025 |
| CMP-034/035 empty/loading | all | IMP-012 | TST-014, TST-005 |
| CMP-036/037/038 overlays | workspace | IMP-012 | TST-018, TST-022 |
| CMP-039/046 dialogs | SCR-002, 006 | IMP-012, IMP-014, IMP-020 | TST-022 |
| CMP-040/041 scope/impact | SCR-006 | IMP-020 | TST-025 |
| CMP-042 CandidateTray | SCR-006 | IMP-020 | TST-025 |
| CMP-043 ReviewMode | SCR-006 | IMP-020 | TST-025 |
| CMP-044 CommandPalette | workspace | IMP-023 | TST-011 |

## 4. Functional preservation (F-) → tests

| F-item | Test(s) | F-item | Test(s) |
|---|---|---|---|
| F-01 store lifecycle | TST-012, TST-028 | F-10 property commit | TST-023 |
| F-02 recovery | TST-010 | F-11 duplicate/delete | TST-023 |
| F-03 read-only banner | TST-010 | F-12 layer reorder | TST-017 |
| F-04 shortcuts | TST-021, TST-011 | F-13 proposal lifecycle | TST-024, TST-025 |
| F-05 selection | TST-016 | F-14 spec lifecycle | TST-007 |
| F-06 zoom | TST-016 | F-15 intake persistence | TST-006 |
| F-07 undo/redo | TST-019 | F-16 BYOK | TST-010 |
| F-08 save status | TST-019 | F-17 persistence | TST-028 |
| F-09 insert | TST-008 | F-18 error codes | TST-015, TST-023 |

## 5. Test → level → interaction/component mapping

| Test | Level | Validates | Origin |
|---|---|---|---|
| TST-001 token contrast/sheet | L1/L4 | DEC-002 values; Stage 1 | 01 §11 |
| TST-002 token lint | L1 | DEC-017; no raw values | 01 §7.4 |
| TST-003 primitives a11y | L2 | DEC-004/016; CMP-029+ | 02 §13 |
| TST-004 landing | L3 | SCR-001 acceptance | 04 §2 |
| TST-005 projects states | L3 | SCR-002 states | 04 §3 |
| TST-006 discovery | L3 | SCR-003 + F-15 | 04 §4 |
| TST-007 blueprint | L3 | SCR-004 + F-14 | 04 §5 |
| TST-008 canvas chrome | L3 | SCR-005 + F-05/09 | 04 §6 |
| TST-009 rules | L3 | SCR-007 | 04 §8 |
| TST-010 settings/recovery | L3 | SCR-008 + F-02/03/16 | 04 §9 |
| TST-011 palette/keyboard | L3 | INT-008 | 05 §5 |
| TST-012 shell layout | L3/L4 | Stage 3 layout numbers | 03 §9 |
| TST-013 header | L3 | CMP-002..006 | 03 §7 |
| TST-014 pages/selection sync | L3 | INT-002, controller | 03 §5 |
| TST-015 page command errors | L3 | INT-003, F-18 | 05 §2 |
| TST-016 selection/zoom coords | L3 | INT-004, F-05/06 | 04 §6 |
| TST-017 reorder/drag | L3 | INT-006, F-12 | 05 §2 |
| TST-018 menus/dialogs kb | L2/L3 | INT-007/009 | 05 §2 |
| TST-019 save/undo/redo | L3 | INT-013/014, F-07/08 | 05 §2 |
| TST-020 mode/tabs | L3 | INT-001 | 05 §2 |
| TST-021 strip derivation | L3 | INT-012, DEC-007 | 03 §8 |
| TST-022 dialog focus | L2 | INT-009 | 05 §2 |
| TST-023 forms/validation | L2/L3 | INT-010/011, F-10/11 | 05 §2 |
| TST-024 async lifecycle | L3 | INT-012/015 | 05 §2 |
| TST-025 decision lifecycle | L3 | INT-016/017/018, F-13 | 04 §7 |
| TST-026 panels/focus mode | L3 | INT-019/020 | 05 §2 |
| TST-027 visual matrix | L4 | all SCR @ 4 viewports | 01 §11, 06 §5 |
| TST-028 subscriptions/persistence | L3/L5 | F-01/17, IMP-011 | 03 §5 |

## 6. Risks and assumptions → mitigations/validation

Every RSK-* lists its mitigation in the register §6; every ASM-* lists its validation method and owner. RSK-002/003 trace to IMP-006/IMP-011 and tests TST-016/028; RSK-004 traces to IMP-001; RSK-006 to TST-025 and the golden flow.

## 7. Deferred → task/screen impact

Each DEF-* in register §5 names the gated UI: DEF-001 → SCR-006 defer action; DEF-002/003 → CMP-014/015 controls omitted; DEF-004/005/006/007 → CMP-027 stage list; DEF-008 → SCR-005 viewport previews; DEF-011/012 → SCR-008; DEF-013 → INT-005 (not surfaced); DEF-014 → CMP-045; DEF-015 → CMP-025; DEF-016 → CMP-004 rename item.
