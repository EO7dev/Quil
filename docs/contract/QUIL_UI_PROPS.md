# QUIL_UI_PROPS

> Generated from code. Do not hand-edit: change the code or the annotation, then `npm run contract:generate`. `contractVersion` 1.0.0 · `sourceCommit` a1fce718d116a90c9846c75760acb8a3f8954552 · `engineApiHash` bf45e1a0d5f9…

## If you are the logic engineer, start here

This is what every UI surface takes in, emits, and demands from the logic.

- `needs[]` with `satisfiedBy: null` are unmet demands — they are also listed in [QUIL_UNRESOLVED](./QUIL_UNRESOLVED.md).
- `dispatches[].staticCheck` tells you whether the payload was statically verified against the zod schema.
- Found a gap? Add it to `annotations/reconciliation.json` (see [README](./README.md)).

## Open GAP-LOGIC issues (0)

_None._

## Surfaces and components

| ID | File | Symbol | Kind | Dispatches | Needs | Purpose | Evidence |
|---|---|---|---|---|---|---|---|

## PLANNED — specified but not built (never treat as existing)

_None._

## Appendix: src/ui primitives

| Symbol | File | Exports |
|---|---|---|


