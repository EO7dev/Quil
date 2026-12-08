# zcode task CONTRACT-EXTRACT-001: extract the Quil Functionality and UI Props contracts, and reconcile them

Written 2026-12-07 for repo `Quil`. Follows ENG-EXTRACT-001 (the `src/engine/` extraction).
Operator placeholders: [LOGIC_OWNER]=@EO7dev (logic), [UI_OWNER]=@EO7dev (UI; see docs/COLLABORATION.md single-owner phase), [MAIN_BRANCH]=main.

**To run:** tell zcode: "Read `.zcode/plans/contract-extraction-prompt.md` and execute Phase 0. Post the plan and stop."
After approval it runs Phases 1–6 on its own, commits at each green gate, and stops only at a stop condition (section 12).

---

## 1. Mission

Produce a **two-sided, code-derived contract** so two engineers can work from different files and meet in the middle:

| Artifact | Side | Read by | Answers |
|---|---|---|---|
| `QUIL_FUNCTIONALITY` | engine → UI | **UI engineer** | "What can the product do, how do I call it, what states and errors must I render?" |
| `QUIL_UI_PROPS` | UI → engine | **Logic engineer** | "What does each UI surface take in, emit, and demand from the logic? What must I build or fix?" |
| `QUIL_UNRESOLVED` | between them | both | Every gap, mismatch and open question, each with an owner and a closing test |
| `QUIL_RESOLVED` | between them | both | Every need↔capability pair verified as matching, plus every closed issue |

Each artifact is **JSON (source of truth) + a Markdown twin generated from it**. Never hand-edit a twin. This mirrors the repo's existing `WORKSPACE_SPEC.json`/`.md` convention.

**This is an extraction and documentation task. It changes no product code.**

### Success criteria (each must be provable by a command)

| # | Criterion | Proof |
|---|---|---|
| S1 | Product code untouched | `git diff --stat main... -- src tests/ui tests/app tests/engine tests/core design` is empty (new test files only under `tests/contract/`) |
| S2 | Complete coverage | 100% of: command types in the command union, `commandErrorCodes`, `ProjectState` top-level fields, `src/engine/index.ts` exports, and exported React components in `src/app` + `src/pages` appear in the artifacts (as an entry or an explicit, reasoned `internal`/`primitive` exclusion). Checked by `contract:check` |
| S3 | Every claim has evidence | Each entry has `evidence` anchors `path:Lstart-Lend`. A test verifies the file exists, the range is in bounds, and the named symbol appears inside the range |
| S4 | Deterministic and drift-proof | `npm run contract:generate` twice gives byte-identical output; `npm run contract:check` fails if code changed and the contract was not regenerated; CI runs it via vitest |
| S5 | Reconciliation is closed-world | Every `needs[]` entry in UI_PROPS and every capability in FUNCTIONALITY is either in RESOLVED or referenced by an open entry in UNRESOLVED. None is silently dropped |
| S6 | Every open issue is actionable | Each UNRESOLVED entry has owner, severity, evidence on both sides (where both exist), options with trade-offs, and a machine- or test-checkable `acceptance` |
| S7 | No new dependencies | `package.json` dependencies and lockfile unchanged (scripts entries added are allowed and reported) |

## 2. Authority and truth hierarchy

1. `AGENTS.md` for process, architecture, security. Follow "Process for every task" and "Report format". Do not claim a guarantee no validator or test checks (invariant 10).
2. **Truth order when sources disagree:** (1) code → (2) tests → (3) authoritative specs (`.zcode/pre-ui/*CONTRACT.md`, `.zcode/workspace/WORKSPACE_SPEC.*`, `.zcode/plans/design-plan-report.md`, `docs/ARCHITECTURE.md`, `docs/COLLABORATION.md`) → (4) everything else is historical (ignore unless a spec cites it).
3. The artifacts record **what exists** (status `implemented`/`partial`/`mock-only`/`stub`) and **what is specified but not built** (status `planned`, source = a cited spec section). Never present planned behaviour as existing. Deferred work (DEF-001…DEF-018, `DECISION-AND-RISK-REGISTER.md` §5) is out of scope: do not track it.
4. Existing overlapping docs (`WORKSPACE_STATE_CONTRACT.md` §2.1 command inventory, `COMPONENT_MAPPING.md`) are *inputs for drift detection*, not sources of truth. Differences become `DRIFT` issues. Do not edit those docs in this task.
5. Redaction: never copy secrets or keys. Describe BYOK key handling by behaviour only. `.env.example` names are fine, values are not.

## 3. Non-goals (hard)

- No change to `src/**`, `design/`, tokens, or existing tests. Defects you find become UNRESOLVED entries. **Do not fix them.**
- No new dependency (no `ts-morph`, no `zod-to-json-schema`, no YAML library). Use `typescript` (compiler API), `zod` runtime introspection, `tsx`, and Node built-ins.
- No speculative registry/orchestration (AGENTS scope boundary).
- No prose invented without evidence. If you cannot cite code, tests or a spec section, mark the field `unverified` and open an `AMBIGUOUS` issue.
- Do not restate existing docs at length. Link by path and section.

## 4. Preconditions (verify in Phase 0; if any fails, stop and ask)

- `src/engine/index.ts` exists and `tests/lint/layers.test.ts` passes (ENG-EXTRACT-001 is merged). The functionality side is anchored on that barrel.
- Git repo, clean tree, branch `contract/extract-001` from main.
- Baseline green: `tsc`, `lint`, full vitest. Record counts.

**Hypotheses to confirm or refute from the pre-engine snapshot of the repo (verify; line numbers have moved):**
- `QuilStore.dispatch(command: unknown)` accepts untyped input and the UI builds commands with ≈66 `as never` casts across ≈49 dispatch sites in `src/app` + `src/pages`. If true, the UI→engine boundary is checked only at runtime. This is a prime `UNTYPED-BOUNDARY` issue.
- `WORKSPACE_STATE_CONTRACT.md` §2.1 says "25 command types", but the command schema union may hold more. Count from the union itself.
- `apply-messages.ts` is compile-time exhaustive over `CommandErrorCode` (25 codes). So "unhandled error code" is likely already guarded for the *table*, but not for whether each surface actually renders `commandError`. Check the wiring, not just the table.
- Only ≈12 `src/app` components declare explicit `*Props`. Most surfaces (`Inspector`, `LeftNav`, `Shell`, `GeneratePanel`…) take their inputs ambiently via `useWorkspace*` hooks, store selectors and route params. **"UI props" must therefore cover ambient inputs, not just React props** (section 5.2).

## 5. Artifact design

All files live in `docs/contract/`.

```
docs/contract/
  README.md                      how to read, ID scheme, workflow, who edits what
  QUIL_FUNCTIONALITY.json / .md
  QUIL_UI_PROPS.json / .md
  QUIL_RESOLVED.json / .md
  QUIL_UNRESOLVED.json / .md
  annotations/functionality.json curated fields keyed by FN id
  annotations/ui.json            curated fields keyed by UI id
  annotations/reconciliation.json curated issues, decisions, closures
scripts/contract/                generator + checker (TypeScript, run with tsx)
tests/contract/                  drift, evidence, invariants, determinism
```

**Mechanical facts come from scripts; judgment comes from annotation files.** The generator merges both. It fails if an annotation points at nothing, or if a code entity has no required curated field. Nothing is hand-written into the generated JSON.

Header of every JSON: `contractVersion` (semver), `sourceCommit`, `engineApiHash` (sha256 of the sorted export names + signatures of `engine/index.ts`), `generator` version. **No wall-clock timestamps in the body** (determinism). Sort all arrays and keys.

### 5.1 `QUIL_FUNCTIONALITY` (audience: UI engineer)

Group by area: `document-editing`, `history`, `decisions-and-scope`, `intake`, `page-specs`, `generation`, `projects-and-persistence`, `store-lifecycle`, `ai-provider-config`, `errors`, `limits`. Entries (exact schema finalized in Phase 0):

```jsonc
{
  "id": "FN-CMD-set_property",            // FN-<kind>-<key>; ids are permanent, never reused
  "area": "document-editing",
  "kind": "command | query | use-case | lifecycle | config | event | error-catalog | limit",
  "name": "Set an element property",
  "userOutcome": "…",                      // curated, one sentence, product language
  "entryPoint": { "via": "store.dispatch | engine.<symbol> | store.subscribeSlice | …",
                  "type": "set_property", "schemaRef": "src/core/commands.ts#setPropertyCommandSchema" },
  "input":  { "shape": { /* described from the zod schema: fields, types, optionality, bounds, enums */ } },
  "result": { "ok": "…", "errors": ["STALE_BASE", "TARGET_MISSING"] },   // codes actually reachable
  "preconditions": ["lifecycle === 'ready'", "isLeader()", "baseRev === state.rev"],
  "reads": ["nodes", "decisions"], "writes": ["nodes", "rev", "undoStack"],  // ProjectState slices
  "sideEffects": ["write-behind persistence within 300 ms"],
  "uiGuidance": { "loading": "…", "empty": "…", "error": "…", "readOnly": "…", "stale": "…" },  // curated
  "perf": "docs/PERF.md#…" ,                // budget the UI must respect, if any
  "status": "implemented | partial | mock-only | stub | planned",
  "tests": ["tests/commands.test.ts › set_property …"],   // existing tests that pin it
  "consumers": ["UI-…"],                    // auto-filled from UI_PROPS (reverse index)
  "evidence": ["src/core/apply.ts:120-188"],
  "refs": ["AGENTS#2", "SCR-003"]
}
```

Also catalog (as entries or sections, mechanically derived):
- **State model**: every top-level `ProjectState` field with type, owner (core), UI access (`read-only slice` / `via command only` / `internal`), and which commands write it.
- **Error catalog**: every `CommandErrorCode` with meaning, raising conditions (cite the code path), whether the UI can recover, and the surface(s) the UI currently uses (from `apply-messages.ts`).
- **Store lifecycle machine**: states, transitions, which states block `dispatch` (`BLOCKED`/`READ_ONLY`), save-status values, leader/read-only semantics.
- **Limits**: the `bounds` constants the UI needs for validation and counters.
- **AI provider config states**: not-configured / configured / failing / demo, and what the engine returns in each. No silent mock fallback (SCR-003).

### 5.2 `QUIL_UI_PROPS` (audience: logic engineer)

One entry per **exported React component or hook in `src/app/**` and `src/pages/**`**, classified `surface` (touches engine/store/controller), `presentational` (props only), or `primitive` (`src/ui`, listed once in an appendix with counts, no per-prop depth). "Props" has three layers:

```jsonc
{
  "id": "UI-workspace-Inspector",
  "file": "src/app/workspace/Inspector.tsx", "symbol": "Inspector", "kind": "surface",
  "mountedIn": ["Shell › RightDock › Inspect tab"],
  // (a) explicit React props, from the type checker
  "props": [{ "name": "…", "type": "…", "required": true, "default": null, "direction": "in | out" }],
  // (b) ambient inputs
  "ambient": { "controller": ["selection", "dockTab"], "slices": ["nodes", "decisions"], "route": [], "hooks": ["useWorkspaceSelector"] },
  // (c) outputs
  "dispatches": [{ "type": "set_property", "site": "Inspector.tsx:210", "staticCheck": "ok | missing-keys | unknown-keys | dynamic | cast-bypass" }],
  "engineCalls": ["proposeCandidates"],
  "navigates": [],
  // what the UI demands of the logic: the join key to FUNCTIONALITY
  "needs": [{ "id": "UI-workspace-Inspector.N1", "kind": "command | slice | engine-call | error | config | event",
              "key": "set_property", "purpose": "…",
              "expects": { "latency": "same frame", "idempotent": true, "errorShape": "CommandError" },
              "satisfiedBy": "FN-CMD-set_property | null" }],
  "errorsHandled": [{ "code": "STALE_BASE", "surface": "inline", "copyRef": "src/app/workspace/apply-messages.ts:…" }],
  "states": ["loading", "empty", "error", "read-only", "stale"],   // user-visible states the component renders
  "hotPath": true,                                                  // true if it subscribes during drag/resize/scrub
  "status": "implemented | partial | planned",
  "plannedSource": null,                                            // spec section, only when status = planned
  "evidence": ["src/app/workspace/Inspector.tsx:40-90"]
}
```

`planned` entries come only from authoritative specs and only where they imply a **logic need** (new command, slice, engine call, error, config). Pure visual specs are not tracked.

### 5.3 `QUIL_UNRESOLVED` and `QUIL_RESOLVED`

```jsonc
// UNRESOLVED entry (open issues only)
{
  "id": "U-014",
  "type": "GAP-LOGIC | GAP-UI | MISMATCH | UNHANDLED-ERROR | UNTYPED-BOUNDARY | AMBIGUOUS | DRIFT | DEBT",
  "severity": "blocker | major | minor | info",
  "owner": "logic | ui | both | product",
  "title": "…", "detail": "…",
  "ui": ["UI-…"], "fn": ["FN-…"],
  "evidence": { "ui": ["path:L-L"], "logic": ["path:L-L"], "spec": ["doc §"] },
  "options": [{ "label": "…", "tradeoff": "…" }], "recommended": "…",
  "acceptance": "the exact test or contract:check rule that proves it closed",
  "blocks": ["U-…"], "status": "open | proposed | agreed | in-progress | verified",
  "source": "auto | curated", "raisedAt": "<sourceCommit>"
}
// RESOLVED entry
{ "id": "R-031", "type": "MATCHED | CLOSED",
  "ui": ["UI-…"], "fn": ["FN-…"], "closes": "U-014 | null",
  "verifiedBy": ["static: dispatch payload keys ⊆ schema", "test: tests/ui/… › …"],
  "resolvedAt": "<sourceCommit>" }
```

**Rules**
- An issue is **resolved only when verified** (static check or named test), then it moves: remove from UNRESOLVED, add a `CLOSED` entry in RESOLVED with `closes`. IDs are permanent and never deleted or reused. `contract:check` enforces: no id in both files, no dangling refs, no reused ids.
- A `MATCHED` entry requires **all** of: key match, input compatible (statically, where checkable), every reachable error code has UI treatment or is explicitly `internal-only`, both sides have evidence, and at least one test cites it or the gap is recorded as an issue.
- Severity: **blocker** = a specified feature cannot ship, or data loss or security exposure is possible; **major** = incorrect or incomplete behaviour the user can hit; **minor** = polish, naming, ergonomics; **info** = observation.
- Group per-site findings under one parent issue with `sites[]`. Keep the list actionable, not noisy.

**Mechanical detectors (seed `source: "auto"` issues; a human-curated pass then edits, merges or dismisses with reason):**

| Detector | Produces |
|---|---|
| D1 Error code reachable but no UI surface renders `commandError` for it (check wiring, not just the exhaustive table) | `UNHANDLED-ERROR` |
| D2 Command type in the schema never dispatched by UI or engine use cases | `GAP-UI` (or `info` if engine-internal) |
| D3 UI `need` with no FN | `GAP-LOGIC` |
| D4 Dispatch-site object literal vs zod schema: missing required keys, unknown keys (schemas are `.strict()`), wrong enum literal, wrong scope shape | `MISMATCH` |
| D5 `as never`/`as any`/`unknown` at the boundary (count, sites) | one `UNTYPED-BOUNDARY` parent with `sites[]`. Recommend (do not implement) typed command builders in `engine` |
| D6 Engine barrel export with no consumer | `GAP-UI` or `info` (dead API) |
| D7 UI imports from `core` beyond types/schemas/pure reads | `DEBT` |
| D8 FN status `partial`/`stub`/`mock-only` with a UI consumer | `GAP-LOGIC` |
| D9 `planned` UI entry whose need has no FN | `GAP-LOGIC` (planned) |
| D10 Contract/spec docs disagree with code (e.g. command counts, state ownership, lifecycle table) | `DRIFT` |
| D11 `ProjectState` slice with no UI read and not internal | `info` |

## 6. Extraction method (how mechanical facts are produced)

- **Commands and state (FUNCTIONALITY):** `tsx` script imports the core schemas and walks them via zod `_def` (`ZodObject`, `ZodDiscriminatedUnion`, `ZodEnum`, `ZodLiteral`, `ZodOptional`, `ZodArray`, `ZodRecord`, `ZodString/Number` checks). Emit a compact shape (~60 lines of code; no new dependency). Command inventory = the exported command union, not a grep.
- **Reads/writes per command:** derive from the apply handlers with the TS compiler API (property writes on the draft state). If that is not statically derivable for a handler, mark `unverified` and open `AMBIGUOUS`.
- **Errors:** `commandErrorCodes` × raise sites (search for `code: '…'` in `core` and `engine`) × UI treatment (`apply-messages.ts` + surfaces that read `controller.commandError`).
- **UI props:** TS compiler API with a `Program` over `tsconfig.json`: for each exported component, resolve the first parameter's type via the checker (expands `extends React.HTMLAttributes` to declared-only members; do not dump DOM attributes). Detect hooks (`useWorkspace`, `useWorkspaceSelector`, `useControllerSlice`, `store.subscribeSlice`, `useSyncExternalStore`), state reads (`getState().x`, selector arrow bodies), dispatch sites (object literals passed to `dispatch`, or builders from `element-ops`), engine barrel imports, route params, `navigate()` calls.
- **Dispatch static check (D4):** for each dispatch literal, find the schema by `type`, then compare keys. Where the payload is not a literal (spread, builder, variable) record `dynamic` and try to follow builders in `engine/element-ops`. Anything unresolvable stays `dynamic` and is counted, not guessed.
- **Evidence anchors:** captured by the scripts from AST node positions, so they cannot rot silently.
- **Curated fields** (`userOutcome`, `uiGuidance`, `expects`, `purpose`, issue judgement) go in `annotations/*.json`, one entry per id. The checker lists every id lacking required curation.

## 7. Tool-use protocol (follow strictly)

1. **Orient small.** Read `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/COLLABORATION.md`, `src/engine/README.md`, and this file. Do not read `.zcode/plans/*` wholesale (≈700 KB). Search them for a specific section only when a detector or annotation needs it.
2. **Script first, read second.** Build the extractors, run them, then read source only for (a) curated fields, (b) items the scripts flag `dynamic`/`unverified`. Never hand-transcribe 56 components.
3. **Batch independent calls in one turn** (greps, reads, `git status`). Group UI components by directory (`workspace/`, `intake-flow/`, `settings/`, `pages/`) and process each group from one AST dump, not file by file.
4. **Large files:** read only line ranges (`IntakeFlow`/`SpecPanel`/`Shell`/`Inspector`/`SpecFlow`/`GeneratePanel`/`CanvasCard` are 480–770 lines). Rely on AST anchors.
5. **Each file read at most once per phase**; record facts in the ledger.
6. **Cheapest sufficient check:** after editing a script run it on a single target; after each phase run the full gate. Do not run the full suite after every edit.
7. **Output hygiene:** write long output to `/tmp/zcode-<step>.log`; show counts and `tail -n 30` or an `rg 'FAIL|error|✗|missing'` filter. Print summaries (counts per type/severity/area), not entries.
8. **Git discipline:** one commit per phase; stage explicit paths; no history rewriting. Generated files are committed with their generator in the same commit.
9. **No network, no installs.** If a needed tool is missing, stop and ask.
10. **No thrash:** if a gate fails twice for the same cause, stop and report with evidence.
11. **Ledger as memory:** append 3–6 lines per step to `.zcode/plans/contract-extraction-ledger.md` (step, command + result, decisions, open risks), so a fresh session can resume without re-reading the repo.

## 8. Phases and gates

**Common gate G (end of every phase; record in the ledger):**
- G1 `npx tsc --noEmit` clean. G2 `npm run lint` no new warnings. G3 `npm run lint:tokens` unchanged.
- G4 full vitest: baseline test multiset ⊆ current, all pass, no skips; new tests only in `tests/contract/`.
- G5 `git diff --stat -- src design tests/ui tests/app tests/engine tests/core` empty.
- G6 `npm run contract:generate` twice → identical bytes; `npm run contract:check` green (from Phase 1 on).
- G7 ledger appended, commit made.

### Phase 0: Survey and plan (no files written). Then STOP.
1. Verify section 4 preconditions. Record baseline.
2. **Inventory with counts** (script output, summarized): command types; error codes; `ProjectState` fields; `engine/index.ts` exports by kind; components in `src/app` + `src/pages` by `surface/presentational/primitive`; `dispatch` sites; `as never|any` sites; existing docs overlapping (§2.1 inventory, `COMPONENT_MAPPING`, `WORKSPACE_SPEC.json` component list).
3. Confirm or refute each hypothesis in section 4 with evidence.
4. **Finalize the entry schemas** (sections 5.1–5.3), the ID scheme, the curated-field list, and the detector list. Propose any change as a diff against this prompt.
5. Post the plan per AGENTS (understanding, files, schemas, failure modes, tests, budgets, risks) and the ledger skeleton. **STOP for approval.**

### Phase 1: Contract kit
- `scripts/contract/types.ts` (the schemas as TS types), `ids.ts`, `write.ts` (deterministic JSON + Markdown renderers; stable ordering; LF), `check.ts`, `generate.ts` skeleton; `package.json` scripts `contract:generate` and `contract:check` (**report this edit**, it touches a shared file).
- `tests/contract/` first, adversarial: duplicate ids, dangling refs, id in both RESOLVED and UNRESOLVED, id reuse after deletion, nondeterministic ordering, evidence out of bounds, evidence symbol absent, annotation pointing at nothing, missing required curation, MD twin ≠ JSON, secret-looking strings in output (`sk-`, `AKIA`, long base64).
- Gate G.

### Phase 2: Extract `QUIL_FUNCTIONALITY`
- Implement the zod and state extractors, error catalog, lifecycle, limits, engine API entries. Write `annotations/functionality.json` (curated fields, `uiGuidance` for every command/use case/lifecycle state).
- Coverage test: S2 for commands, error codes, state fields, engine exports. Gate G.

### Phase 3: Extract `QUIL_UI_PROPS`
- Implement the component/props/ambient/dispatch/error extractors. Write `annotations/ui.json` (`purpose`, `expects`, `states`). Include `planned` entries from authoritative specs only where they imply a logic need.
- Dispatch static check (D4) implemented and unit-tested with synthetic fixtures (good, missing key, unknown key, dynamic).
- Coverage test for S2 (components). Gate G.

### Phase 4: Reconcile
- Join `needs` ↔ FN by `(kind, key)`; fill `consumers` on FN; run detectors D1–D11 to seed UNRESOLVED; run the curated pass to merge/dismiss/refine, set owner, severity, options, acceptance. Emit MATCHED entries for every verified pair.
- Closed-world test (S5) and actionability test (S6). Gate G.
- Present a **reconciliation summary**: counts by type × severity × owner, and the top 10 issues the operator should look at first (with `blocks` chains).

### Phase 5: Views, workflow, CI
- Generate the four Markdown twins, each opening with **"If you are the UI engineer / logic engineer, start here"**: summary table, how to read an entry, what to do when you find a gap. FUNCTIONALITY's top section lists open `GAP-UI` issues; UI_PROPS's top section lists open `GAP-LOGIC` issues.
- `docs/contract/README.md`: ID scheme, the move protocol (UNRESOLVED → RESOLVED), who edits which annotation file ([LOGIC_OWNER]: functionality + logic-owned issues; [UI_OWNER]: ui + UI-owned issues; shared issues need both), the regenerate-and-commit rule, how to read staleness (`sourceCommit`, `engineApiHash`).
- Minimal amendments (flag them as shared-file edits): `AGENTS.md` (read `docs/contract/` before touching `engine/index.ts` or a UI surface; regenerate on change), `docs/COLLABORATION.md` (the feature contract is now a **delta to the annotation files**; `contract:check` must be green in every PR touching `src/engine/index.ts`, `src/core/commands.ts`, or UI surfaces), `docs/templates/FEATURE_CONTRACT.md` (point to the annotation files), `.github/pull_request_template.md` (checkbox: contract regenerated), `.github/CODEOWNERS` (`/docs/contract/annotations/functionality.json` → logic; `ui.json` → UI; `reconciliation.json` and the four generated files → both), `changelog.md`.
- Add `tests/contract/` to the normal vitest run so CI enforces S4.
- Gate G.

### Phase 6: Final report and reviewer handoff
- AGENTS report format plus: S1–S7 before/after table; counts by artifact; detector yield (how many auto issues were kept, merged, dismissed, and why); `dynamic`/`unverified` totals (honest coverage limits); the 10 first-look issues; operator TODOs (fill handles; decide ambiguous items; schedule the first two-engineer walkthrough).
- **Reviewer handoff:** the operator runs the Prompt Pack reviewer and red-team prompts in fresh sessions on the diff. Suggested extra check: pick 10 random FN and 10 random UI entries and verify each against its evidence by hand.

## 9. Hostile-reviewer risk register (each needs a test or a check)

| Risk | Mitigation |
|---|---|
| Generated contract rots as code changes | S4: drift test regenerates in memory and compares; CI fails |
| "Documentation by assertion" (plausible but unverified claims) | S3: evidence anchors verified; `unverified` is explicit and counted |
| Planned behaviour read as existing | `status` mandatory; `planned` requires `plannedSource`; MD twin renders planned items in a separate, labelled block |
| False MATCHED (shapes agree on paper, not in code) | MATCHED requires static compatibility proof or a cited test; `dynamic` sites can never be MATCHED without a test |
| Issue-list noise buries real blockers | Group by parent with `sites[]`; severity rubric; top-10 view; every issue needs `acceptance` |
| Two engineers edit the same file and conflict | Annotation files split by owner; generated files never hand-edited; CODEOWNERS per file |
| Non-deterministic output creates churn | Sorted keys/arrays, LF, no timestamps in body; determinism test |
| Zod introspection misses refinements/transforms | Extractor records unsupported node kinds as `unverified` and opens `AMBIGUOUS`; never guesses |
| Leaking secrets into docs | Redaction test over all outputs |
| Agent "fixes" product code while documenting | S1: empty diff outside `scripts/contract`, `tests/contract`, `docs/contract`, and the listed shared-file edits |

Rollback: each phase is one commit; undo with `git revert`; nothing merges without operator approval.

## 10. Definition of done

S1–S7 proven with commands and shown in the report; the four artifacts exist as JSON + MD twins and agree; `contract:check` is green in CI; every open issue has owner, severity, options and acceptance; the README tells a new engineer in five minutes where to start; AGENTS.md "Definition of done" satisfied (adversarial tests present, typecheck/lint/full suite green, no TODO hiding a missing failure path).

## 11. Stop and ask (in addition to AGENTS.md)

- ENG-EXTRACT-001 not merged, dirty tree, or no baseline.
- Any need to change product code, tests outside `tests/contract/`, or a dependency.
- A schema construct the extractor cannot represent and a human decision is needed on how to model it.
- Authoritative specs contradict each other on something that changes a `planned` entry (open `AMBIGUOUS` and ask).
- The same gate fails twice for the same cause.
- Detector yield above ≈150 open issues after curation (the scope or severity rubric needs the operator's call).

## 12. Final report (AGENTS format, plus)

Summary (3 lines) · files by phase · commands run with pass/fail counts · S1–S7 table · artifact counts · issue breakdown (type × severity × owner) · top-10 first-look issues · coverage limits (`dynamic`/`unverified`) · risks with their tests · operator TODOs · reviewer handoff.
