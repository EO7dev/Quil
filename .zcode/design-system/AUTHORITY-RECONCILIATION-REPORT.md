# Authority Reconciliation Report — IMP-001 (Deep Obsidian)

**Task:** IMP-001 — Approved Decisions & Authority Reconciliation
**Branch:** `decision-authority-reconciliation` · **Date:** 2026-12-04 · **Type:** documentation and specification reconciliation only
**Mandate:** user's 13 approved decisions (2026-12-04) + two approved technology foundations, applied across the entire design-authority tree.

---

## 1. Confirmation of final authority

**Deep Obsidian is the final, binding palette authority.** The approved anchors — Shell `#090B0F`, Surface `#141820`, Elevated `#202733`, Accent `#8BA7FF` — are immutable; all remaining semantic tokens are derived from them and validated (see `AUTHORITY-RECONCILIATION-VALIDATION.md`). Decision history is preserved and explicitly superseded in sequence:

1. **Paper/Ink light-first** — original authority direction (superseded).
2. **Dark Technical Studio** — 2026-12-03 planning direction (superseded).
3. **Deep Obsidian** — user's explicit selection, 2026-12-04 (final, binding).

No active instruction in the reconciled tree recommends any other palette. Application source code was **not modified** — this reconciliation touched only Markdown specifications, JSON artifacts, and documentation (verified: `git status` contains no `src/**` or `package.json` entries).

## 2. Decisions incorporated (all 13 + foundations)

The mandate's 13 decisions map onto existing register IDs (DEC-001 and DEC-002 together record the palette decision; no new DEC IDs invented):

| Mandate decision | Register ID(s) | Recorded resolution |
|---|---|---|
| Deep Obsidian visual direction + historical correction | DEC-001 (revised), DEC-013 | Deep Obsidian final/binding; Dark Technical Studio superseded; dark-first launch stands |
| Approved palette anchors + derived semantic tokens | DEC-002, DEC-015 (amended) | Anchors immutable; TOK-001–021 derived & validated; canvas amended to sit between shell and panel (`#0E1219`); light artboard concept retained (`#F4F4F2`) |
| Inter + IBM Plex Mono typography | DEC-003 | Approved; Bricolage Grotesque / Martian Mono no longer active chrome typography |
| Control dimensions (28/32/32/36/36/28/44) | DEC-004 | Approved with 4px rhythm; 44px applies to touch targets only |
| Hide unavailable controls + EmptyState | DEC-005 | Approved |
| Ship against existing decision lifecycle; defer v4→v5 | DEC-006 | Approved; unsupported domain behaviour not simulated |
| Contextual activity strip | DEC-007 | Approved; not a permanent event log/notification feed |
| Stale-state banner + manual refresh | DEC-008 | Approved; never silently overwrite unsaved work |
| Project deletion via row menu + confirmation | DEC-009 | Approved; no duplicate in settings |
| BYOK keys session-only | DEC-010 | Approved; memory only, never plaintext localStorage, cleared at session end |
| Layout persistence in localStorage `quil.layout` | DEC-011 | Approved; non-project data only, no secrets |
| Targeted page generation | DEC-012 | Approved; multi-stage engine deferred; no full-page/progressive claims |
| Motion 160/120/100ms | DEC-014 | Approved; dialog 200ms retained; reduced-motion mandatory |
| CSS variables + `data-theme`, dark-only launch | DEC-018 | Approved; `quil-dark` at launch, light reserve unimplemented, no switcher |
| Icons: Lucide React | FND-ICON | Approved foundation; no second icon library |
| Components: shadcn/ui (customized) | FND-COMP | Approved foundation; never default shadcn appearance |

Previously standing decisions DEC-013, DEC-016, DEC-017 carry over unchanged (DEC-013 now expressed with Deep Obsidian). Standing register structure (assumptions, conflicts, risks, deferred register) updated in place — `DECISION-AND-RISK-REGISTER.md`.

## 3. Files changed (every file)

**`.zcode/design-system/` (12 files):**
- `00-MASTER-IMPLEMENTATION-PLAN.md` — discrepancy narrative rewritten (Deep Obsidian final; history preserved); DEC-002 anchors recorded; §2 amendments marked executed; stage-1 row retitled; validation pointer updated.
- `01-VISUAL-CONSTITUTION-PLAN.md` — retitled Deep Obsidian; §4 direction principles (canvas between shell and panel, ΔL*-validated); §5.1 token table replaced with validated Deep Obsidian TOK-001–021; §5.2 DEC-018 `data-theme="quil-dark"` architecture; §6 DEC-003 approved; §7.2/§8 DEC-004 dimensions (28px desktop hit area, TOK-054a 32×32 standard icon buttons, 44px touch-only); §9 validated contrast summary; §10/§11 statuses.
- `02-COMPONENT-SYSTEM-PLAN.md` — §2.1 "Approved technology foundations" added (FND-ICON Lucide React, FND-COMP shadcn/ui customized); CMP contracts aligned to DEC-005/DEC-007.
- `03-WORKSPACE-SHELL-PLAN.md` — DEC-011 (`quil.layout`), DEC-008 (stale banner), DEC-010 (session-only keys) aligned.
- `04-SCREEN-SPECIFICATIONS-PLAN.md` — SCR-002 delete UX (DEC-009), SCR-007 hidden controls (DEC-005), SCR-008 theme/BYOK (DEC-018/DEC-010) aligned.
- `05-INTERACTION-AND-MOTION-PLAN.md` — DEC-014 durations 160/120/100 (+200ms dialog) binding; shipped 120/180/220/150 removed from active instructions; reduced-motion requirements.
- `06-IMPLEMENTATION-HANDOFF.md` — IMP-001 marked COMPLETED (documentation gate); decision gate closed; IMP-002 retargeted to the Deep Obsidian sheet; IMP-005/009/012/022 aligned to DEC-004/007/FND-*/DEC-010.
- `TRACEABILITY-MATRIX.md` — decision-status note added (all approved IDs, foundations); rows/IDs untouched.
- `PLAN-VALIDATION-REPORT.md` — §3 historical Dark Technical Studio validation kept but explicitly marked SUPERSEDED, pointing to `AUTHORITY-RECONCILIATION-VALIDATION.md`; blockers updated (1–3 resolved, 4 = IMP-002 token sheet).
- `DECISION-AND-RISK-REGISTER.md` — rewritten to approved state: §1 all decisions + foundations `APPROVED`; §2 amendments recorded executed; §3 empty (no unresolved decisions); assumptions/deferrals/risks/conflicts updated (RSK-004/RSK-007 resolved; RSK-009 added; CNF-001/002/003/004/009 resolved).
- `json/implementation-backlog.json` — IMP-001 rewritten as approved-and-executed; IMP-002 retargeted to Deep Obsidian; acceptance cites the canonical approval basis.
- `json/component-inventory.json` — FND-COMP and FND-ICON records appended to contract/icon fields.

**Root and `.zcode/plans/` (5 files):**
- `design_plan (2).md` — §3 active direction now Deep Obsidian with marked-superseded history (Paper/Ink → Dark Technical Studio → Deep Obsidian); typography/dimensions/motion subsections aligned to DEC-003/004/014; DEC-009/010/011/012 aligned in §4–5; forbidden-treatments list retained.
- `.zcode/plans/design-plan-report.md` — §2 Paper/Ink hex table replaced with pointer to the design-system token table (single source of truth).
- `.zcode/plans/design-constitution-report.md` — §3 rewritten "Visual constitution: Deep Obsidian"; light-first launch rule superseded; product principles untouched.
- `.zcode/plans/design-constitution-report.json` — JSON twin updated in kind; parses clean.
- `.zcode/plans/design-plan.json` — theme/palette/fonts/geometry/motion fields aligned; `reconciledAt` recorded.

**`.zcode/pre-ui/` (1 file):**
- `DESIGN_IMPLEMENTATION_CONTRACT.md` — §1 authority row → Deep Obsidian (final); §2 token table → canonical TOK set; §4 items 4.1–4.8 recorded RESOLVED per DEC-013/008/009/005/006/010/011/012; BYOK aligned with `AGENTS.md` secret rules; §5 gate updated.

**`.zcode/workspace/` (5 files):**
- `WORKSPACE_SPEC.md` — §6 Deep Obsidian direction; stale "shipped dark tokens.css is a violation" framing replaced (shipped palette = baseline, replaced by the approved sheet in IMP-002); DEC-010/011 aligned.
- `WORKSPACE_SPEC.json` — JSON twin updated; parses clean.
- `IMPLEMENTATION_SEQUENCE.md` — Phase 0 decision table recorded RESOLVED by user approval (0.1–0.6 → DEC-013/018, 006, 005, 007, 008, 009); Phase 2 → Deep Obsidian/IMP-002; capability 5.1 → DEC-006.
- `WORKSPACE_STATE_CONTRACT.md` — §3.3/§5.2/§7 aligned to DEC-006/DEC-012/DEC-007/DEC-008/DEC-009.
- `AUTHORITY_RECONCILIATION_REPORT.md` — historical record; content untouched; clearly-marked STATUS NOTE added at top (visual-direction outcomes superseded; current authority = this report).

**Inspected, deliberately unchanged:**
- `AGENTS.md` — defers all visual decisions to `design_plan (2).md`; no contradicting claims.
- `.zcode/workspace/COMPONENT_MAPPING.md` — no contradicting palette/typography/decision content (source-verified component facts stand).
- `.zcode/design-system/json/dependency-graph.json`, `json/traceability-matrix.json` — audited line-by-line; carry only IDs/structure, no palette/decision fields; remain valid.
- `.zcode/plans/` evidence reports (raw-surface, ui-surface-graph, style-layout, repo-cartography, behaviour-state), `PIPELINE.md`, `plan-sess_*.md`, `.zcode/archive/**` — records of observed shipped source; they legitimately describe shipped fonts/44px/etc. as source facts and are not active instructions. Untouched by design.

## 4. Obsolete instructions superseded (every instance class)

| Superseded instruction | Was asserted by | Now |
|---|---|---|
| Paper/Ink light-first is the visual direction; "dark mode deferred until light passes all gates" | `design_plan (2).md` §3; constitution §3/§9; `WORKSPACE_SPEC.md` §6; `DESIGN_IMPLEMENTATION_CONTRACT.md` §4.1; `IMPLEMENTATION_SEQUENCE.md` 0.1 | Deep Obsidian dark-only launch (DEC-001 revised, DEC-013, DEC-018); all active occurrences replaced or marked superseded |
| Dark Technical Studio is the direction; its token values (`#1C1F24`, `#24282D`, `#2C313A`, `#101216`, `#92B0FF`, …) | 2026-12-03 design-system plans; backlog; validation report | Deep Obsidian values (`#090B0F`, `#141820`, `#202733`, `#8BA7FF` anchors + validated derivation); Dark Technical Studio named only as marked-superseded history |
| "Canvas is the darkest/receded-below-shell surface" | 01 §4.1/§5 (DEC-015 original) | Canvas sits between shell and panel (`#0E1219`, ΔL* ≥ 3 vs both) — DEC-015 amended; distinctness invariant kept |
| Bricolage Grotesque / Martian Mono as chrome typography | shipped tokens; 01 §6 pending status | Inter + IBM Plex Mono (DEC-003); shipped fonts = migration baseline |
| Blanket 44px desktop targets | shipped `--target-min`; pending DEC-004 | 28×28 desktop minimum; 32×32 standard icon buttons; 44×44 touch targets only |
| Motion 120/180/220/150ms | shipped tokens; pending DEC-014 | 160/120/100ms (+200ms dialog); reduced-motion zeroing retained |
| `:root` + reserved light block (DEC-018 proposal form) | 01 §5.2 rule 3 | `data-theme="quil-dark"` root attribute; dark-only; light reserve unimplemented; no switcher |
| All 13 `NEEDS_REVIEW` statuses | register §3; 01 §10; backlog; screen/shell/motion plans | `APPROVED` with basis "User approval, IMP-001 mandate, 2026-12-04" |
| Register §2 "proposed amendments (originals untouched)" | register §2; backlog IMP-001 constraint | Amendments executed (this report) |
| Pending v4→v5 migration before Review/Rules | `IMPLEMENTATION_SEQUENCE.md` 5.1 | DEC-006: ship against existing lifecycle; migration deferred (DEF-001) |

## 5. Unresolved contradictions and fidelity limits

- **None unresolved.** Every contradiction surfaced during reconciliation was either resolved per the mandate or recorded as a resolved register entry. Evidence reports and `AUTHORITY_RECONCILIATION_REPORT.md` (historical) retain unmarked historical phrasing by design, covered by explicit supersession notes at their heads — they are records, not instructions.
- **Nothing was unrepresentable.** All 13 decisions + two foundations are expressible in documentation; the mandate's blocker clause (§9) was not triggered.
- **Token numbering note:** the reconciliation fixed 01 §7.2's stale "TOK-050–053 (Stage 5)" motion reference to the documents' actual motion numbering (TOK-060–063). No IDs were renumbered.

## 6. Implementation boundary

No application source files (`src/**`, `package.json`, lockfiles, configs) were modified; no UI was implemented; IMP-002 and later tasks remain `NOT_STARTED`. The next gate is the IMP-002 token-sheet migration (Deep Obsidian), which is an implementation task outside this reconciliation.
