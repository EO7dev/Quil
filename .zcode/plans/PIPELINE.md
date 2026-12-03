# Quil seven-agent pipeline

The stage order is sequential. Reports use repository-relative paths and are stored in `.zcode/plans/`.

| Stage | Agent | Output | Depends on |
|---:|---|---|---|
| 1 | Repository Cartographer | `repo-cartography-report.md` | Repository source and project contracts |
| 2 | Raw Surface Extractor | `raw-surface-report.md`, `raw-surface-report.json` | Stage 1 |
| 3 | Behavior and State Tracer | `behaviour-state-report.md`, `behaviour-state-report.json` | Stages 1–2 |
| 4 | Style and Layout Forensics | `style-layout-report.md` | Stages 1–3 |
| 5 | Surface Graph Integrator | `ui-surface-graph.md`, `ui-surface-graph.json` | Stages 1–4 |
| 6 | Design Principles Architect | `design-constitution-report.md`, `design-constitution-report.json` | Stages 1–5 and canonical design specification |
| 7 | Design Plan Compiler | `design-plan-report.md`, `design-plan.json` | Stages 1–6 and `AGENTS.md` |

## Canonical design authority

The seven-agent compiled design is the **sole authority** for Quil's UI architecture and design implementation: `.zcode/plans/design-plan-report.md` (workspace architecture, screen responsibilities, layout, implementation phases) and `.zcode/plans/design-constitution-report.md` (design principles, visual system, interaction rules, responsive behaviour, invariants) are the primary authorities; the stage 1–5 reports (`repo-cartography`, `raw-surface`, `behaviour-state`, `style-layout`, `ui-surface-graph`) are authoritative supporting evidence. `design_plan (2).md` is the visual specification the compiled design derives from. `AGENTS.md` remains authoritative for architecture, security, persistence, performance, and engineering process. Historical design documents are retained but must not override the canonical specification.

## Authority reconciliation (2026-12-03)

The workspace specification consolidated in PR #1 proposed a different arrangement (right tabs Decisions / Page Spec / Inspect; centre Generation Stage + Generation Box). That proposal has been **withdrawn**: the seven-agent compiled design — left Pages/Layers/Rules, centre Blueprint / Design / Review modes, right contextual Build / Inspect dock, header with project menu / mode switch / save state / undo/redo / preview — is the sole authoritative workspace architecture. The `.zcode/workspace/` documents were corrected to conform to it, the obsolete workspace specs (`quil-workspace-functionality (1).json`, `workspace redesign.md`) were moved to `.zcode/archive/`, and the supersession banners were removed from the authoritative reports. The full record — conflicts found, corrections made, validation results — is `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md`.

## Regeneration status

Stages 6 and 7 were regenerated on 2026-12-03 against `design_plan (2).md` and the available stage 1–5 reports. `behaviour-state-report.json` contained 11 single-quoted JSON string values (first at line 150); these were repaired on 2026-12-03 with no loss of content, and every JSON artifact under `.zcode/plans/` now parses with a standard JSON parser. JSON-only orchestration is unblocked.

## Pre-UI readiness phase

Before the Stage 7 interface is implemented, `.zcode/pre-ui/` holds the engineering readiness artifacts:

- `PRE_UI_AUDIT.md` — confirmed blockers, severities, fixes, verification evidence.
- `ARCHITECTURE_CONTRACT.md` — the stable contract the future UI must follow (state ownership, command flow, persistence boundaries).
- `DESIGN_IMPLEMENTATION_CONTRACT.md` — authoritative UI specification derived from `design_plan (2).md`, with unresolved decisions listed explicitly.
- `PRE_UI_VERIFICATION.md` — every verification command and its result.
- `REMAINING_BLOCKERS.md` — unresolved issues that materially threaten the UI build.

The UI implementation phase may start only against these contracts, not against the historical stage reports alone.

## Workspace specification documents (conforming derivatives, corrected 2026-12-03)

The `.zcode/workspace/` documents are **conforming derivatives** of the seven-agent compiled design — they add verified implementation evidence and sequencing, never new architectural requirements:

- `.zcode/workspace/WORKSPACE_SPEC.json` — machine-readable workspace specification conforming to the compiled design (parses cleanly).
- `.zcode/workspace/WORKSPACE_SPEC.md` — human-readable twin; must agree with the JSON.
- `.zcode/workspace/COMPONENT_MAPPING.md` — every existing source component mapped to the authoritative architecture (reuse / reorganize / merge / retire / defer), verified against source and the stage reports.
- `.zcode/workspace/WORKSPACE_STATE_CONTRACT.md` — state ownership, decision lifecycle, specification lifecycle, honest generation-status derivation, context resolution, command flow.
- `.zcode/workspace/IMPLEMENTATION_SEQUENCE.md` — ordered plan aligned to the authoritative phases: reuse, adapt, new surfaces, missing capabilities, dependencies.
- `.zcode/workspace/AUTHORITY_RECONCILIATION_REPORT.md` — the reconciliation record.

Authoritative hierarchy (restated from the compiled design): left navigation = Pages / Layers / Rules; centre = Blueprint / Design / Review modes; right dock = contextual Build / Inspect; header = project menu, mode switch, actual save state, undo/redo, preview. The v1 arrangement (Decisions / Page Spec / Inspect tabs, Generation Stage strip, Generation Box) is withdrawn; its surfaces map into Blueprint, Review, Build, Rules and the activity strip as recorded in WORKSPACE_SPEC §3.

## Artifact integrity

- Paths in generated reports must be repository-relative.
- JSON companions must be valid RFC 8259 JSON.
- `stage` metadata must match the table above.
- A downstream agent may consume only completed prerequisite stages.
- If the canonical design specification changes, rerun stages 6 and 7.
