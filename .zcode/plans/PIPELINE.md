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

Stages 6 and 7 were regenerated on 2026-12-03 against `design_plan (2).md` and the available stage 1–5 reports. Stage 3 Markdown was used because `behaviour-state-report.json` remains malformed; repair that JSON before any JSON-only orchestration.

## Artifact integrity

- Paths in generated reports must be repository-relative.
- JSON companions must be valid RFC 8259 JSON.
- `stage` metadata must match the table above.
- A downstream agent may consume only completed prerequisite stages.
- If the canonical design specification changes, rerun stages 6 and 7.
