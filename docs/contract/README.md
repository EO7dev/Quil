# Quil feature contract — `docs/contract/`

Generated, code-derived contracts for the two-owner workflow (`docs/COLLABORATION.md`). **The JSON is the source of truth; the `.md` files are generated twins — never hand-edit either.** Change the code or the `annotations/*.json`, then run `npm run contract:generate` and commit both.

| File | Direction | Read by | Question it answers |
|---|---|---|---|
| `QUIL_FUNCTIONALITY` | engine → UI | UI engineer | What can the product do, how do I call it, what states/errors must I render? |
| `QUIL_UI_PROPS` | UI → engine | logic engineer | What does each surface take in, emit, and demand from the logic? |
| `QUIL_UNRESOLVED` | both | both | Every open gap/mismatch/question, with owner + acceptance test |
| `QUIL_RESOLVED` | both | both | Verified need↔capability matches and closed issues |

## If you are the UI engineer, start here

1. Open `QUIL_FUNCTIONALITY.md`, read the "start here" block and the open `GAP-UI` issues.
2. Find your surface in `QUIL_UI_PROPS.md`; follow its `needs[]` to the capability entries.
3. Render every reachable error code (see `FN-ERR-*` and `apply-messages.ts`); planned entries (`status: planned`) do **not** exist yet.
4. Found a gap? Add an entry to `annotations/reconciliation.json` (see below) and regenerate.

## If you are the logic engineer, start here

1. Open `QUIL_UI_PROPS.md`, read the "start here" block and the open `GAP-LOGIC` issues.
2. Unmet demands are `needs` with `satisfiedBy: null`; payload trust level per dispatch is `dispatches[].staticCheck` (`ok` = statically verified against the zod schema; `cast-bypass`/`dynamic` = runtime-only).
3. Found a demand the engine should serve? That is a contract change — `docs/templates/FEATURE_CONTRACT.md`, both owners approve.

## ID scheme (permanent, never reused)

- Capabilities: `FN-CMD-<type>` · `FN-UC-<useCase>` · `FN-QRY-<name>` · `FN-CFG-<key>` · `FN-LC-<symbol>` · `FN-EVT-<name>` · `FN-STATE-<field>` · `FN-ERR-<code>` · `FN-LIM-<bound>`
- Surfaces: `UI-<dir>-<Symbol>` (+ `UI-root-<module>-helpers` for non-component dispatch modules); needs numbered `UI-….N<k>`
- Issues: `U-###` (open; retired ids stay retired), resolutions: `R-###`

## Who edits what

| File | Owner |
|---|---|
| `annotations/functionality.json` + logic-owned issues in `annotations/reconciliation.json` | **logic owner** |
| `annotations/ui.json` + UI-owned issues in `annotations/reconciliation.json` | **UI owner** |
| shared issues (`owner: both`/`product`) and every generated file | **both approve** |

## Closing an issue (the move protocol)

An issue is resolved **only when verified**. In `annotations/reconciliation.json`, either add `verifiedBy: [static proof or named test]` to the `U-###` entry (it moves to RESOLVED as `CLOSED`), or `dismiss: "<reason>"` for auto-detected noise (also RESOLVED/CLOSED, with the reason). Regenerate; `contract:check` rejects dangling or duplicated ids.

## Staleness

Every artifact header carries `sourceCommit` and `engineApiHash` (sha256 over the sorted engine-barrel export signatures). If code changed and the contract was not regenerated, `npm run contract:check` fails (`HEADER_COMMIT` / `HEADER_APIHASH`). CI runs the same check via vitest (`tests/contract/`).

## Honest coverage limits

`staticCheck: dynamic` dispatch sites and `unverified` fields are counted, never guessed; they are listed in `QUIL_UNRESOLVED` (D5 untyped-boundary) and per-entry `unverified[]`. Planned behaviour lives only in `status: planned` entries with a `plannedSource` spec citation, rendered in a labelled block in the twins.
