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

`design_plan (2).md` is the active product/interface specification. `AGENTS.md` remains authoritative for architecture, security, persistence, performance, and engineering process. Historical design documents are retained but must not override the canonical specification.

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

## Artifact integrity

- Paths in generated reports must be repository-relative.
- JSON companions must be valid RFC 8259 JSON.
- `stage` metadata must match the table above.
- A downstream agent may consume only completed prerequisite stages.
- If the canonical design specification changes, rerun stages 6 and 7.
