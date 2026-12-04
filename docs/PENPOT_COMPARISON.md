# Quil vs Penpot — Deep Architectural Comparison

> **Status note (2026-12-04, product-positioning reconciliation):** historical competitive-analysis document. Its descriptions of Quil as a "guided design workspace for websites" reflect the MVP as analysed at writing time and predate the positioning reconciliation — Quil's current strategic framing is an AI-powered product design environment (`PRODUCT.md`). The architectural analysis is unchanged.

**Source of truth for Quil:** `AGENTS.md`, `PRODUCT.md`, `src/core/*`, `src/app/*`, `src/persistence/*`, `src/modules/*`, `package.json`.
**Source of truth for Penpot:** `https://github.com/penpot/penpot` (develop branch) — GitHub API contents/trees, `AGENTS.md`, `README.md`, `.serena/memories/*` (backend, common, frontend).

---

## 1. Executive summary (3 lines)

Quil is a small, single-user, browser-first guided design workspace: a typed project document + scoped decision registry, one command bus, derived resolved design, IndexedDB write-behind persistence, pure TypeScript core. Penpot is a mature, multi-user, self-hosted design platform: Clojure/ClojureScript + React frontend, Clojure/Postgres/Redis backend, Rust WASM renderer, real-time collaboration over WebSocket, components/variants/design-tokens system, MCP + plugin ecosystem. They solve related problems (design→code fidelity) at very different scale and scope; Quil is an MVP (v0.1.0), Penpot is a shipped product (62k stars, 4.4k forks, MPL-2.0).

---

## 2. At-a-glance comparison matrix

| Dimension | Quil (local) | Penpot (github.com/penpot/penpot) |
|---|---|---|
| **Role** | Guided design workspace for websites (MVP) | Open-source design & prototyping platform (product) |
| **Users** | Solo/technical developers, non-designers | Product teams, designers + developers |
| **Primary language** | TypeScript | Clojure (~21M chars), JS, Rust, TS, SCSS |
| **Frontend** | React 19 + Vite + Tailwind | ClojureScript + React |
| **Backend** | None (client-only, IndexedDB) | Clojure + Integrant, Postgres, Redis |
| **Rendering** | React DOM / CSS (HTML as view, not source of truth) | React DOM + Rust WASM renderer (`render-wasm/`) |
| **State source of truth** | Typed `ProjectState` (pages > sections > elements) + decisions + assets | File-based EDN/JSON shapes on server + Postgres metadata |
| **Change model** | ONE typed command bus (Zod-validated), Immer patches, undo/redo stacks | Workspace undo/redo (`:workspace-undo`), changes applied via `generate-*` + `update-file` |
| **Scope/precedence** | instance(3) > page(2) > global(1), then seq desc, then id asc (deterministic, documented) | Component variants, touched groups, library sync; styles cascade (no documented total order like Quil's) |
| **Design decisions** | Explicit `DesignDecision` registry, approved/superseded/orphaned, idempotent upsert | Design tokens (native), components, variants, swap slots |
| **Resolved design** | Derived on demand, cached by element rev + decision fingerprint, never stored | Derived by renderer from shape tree + overrides |
| **Persistence** | IndexedDB (dexie), write-behind 300ms flush, atomic snapshots, multi-tab leader (Web Locks) | Server Postgres + file storage, Redis bus, write-through on command |
| **Real-time collab** | None (single-user, read-only banners for other tabs) | WebSocket subscriptions, Redis-backed bus, presence, permission rechecks, interval revalidation |
| **AI** | Generation panel; candidates preview via overlay; `apply_candidate` → decision | MCP server (multi-directional design↔code), plugin system, AI-driven workflows |
| **Validation** | Zod strict schemas at every boundary, fail-closed, invariant checker after every command | Malli schemas, `check-fn`, `validate-file`/referential integrity + repair |
| **Defensive standard** | Explicit (AGENTS.md): bounds, no any, exhaustive switches, timeouts/AbortController, idempotency, redaction | Implicit via Clojure conventions + `.serena` memories; HARD RULES in AGENTS.md (no `!` names, commit format, etc.) |
| **Performance contract** | Explicit (AGENTS.md): command>resolve>render same frame, 500-element page, incremental resolution, budgets in docs/PERF.md | Not documented in comparable detail |
| **Module boundaries** | core → nothing; modules → core only; persistence → core only; app → all (lint-enforced) | backend/common/frontend separated; common shared CLJ/CLJC |
| **Testing** | vitest + fast-check (property-based) + testing-library | clojure.test, CLJS tests, Playwright e2e, WASM tests |
| **CI** | GitHub Actions (lint, typecheck, test, bench) | Extensive GH Actions (backend/frontend/common/wasm/exporter/plugins/e2e) |
| **License** | Private (no LICENSE file seen) | MPL-2.0 |
| **Stars/forks** | N/A | 62,828 stars / 4,480 forks / 931 open issues |
| **Repo size** | Small | 446 MB |

---

## 3. Deep dive by architectural dimension

### 3.1 Tech stack & repo shape

**Quil:** Single-package TypeScript app. `src/` is split into `core/` (pure, no React/DOM/network/AI), `modules/` (intake, variants — import core only, never each other), `persistence/` (IndexedDB, imports core only), `app/` (composes everything: workspace shell, renderer, inspector, store, panels). `package.json` lists ~45 deps (React 19, zod, immer, dexie, framer-motion, radix-ui, dnd-kit, culori). Scripts: `dev`, `test` (vitest), `typecheck` (tsc), `lint` (eslint), `bench` (tsx scripts/bench.ts).

**Penpot:** Monorepo, 446 MB. Top-level dirs: `backend/` (Clojure), `frontend/` (ClojureScript + React), `common/` (shared CLJ/CLJC schemas/logic), `render-wasm/` (Rust canvas renderer), `exporter/`, `media-processor/`, `library/`, `plugins/`, `mcp/`, `operations/`, `docker/`, `docs/`, `experiments/`, `scripts/`. pnpm workspace + `deps.edn` (Clojure). Languages: Clojure dominant, then JS, Rust, TS, SCSS, HTML, Python, Shell.

**Observation:** Quil's "core is pure" rule (AGENTS.md #8) is a strong architectural boundary Penpot approximates with `common/` (shared CLJ/CLJC between backend and frontend). Penpot splits concerns at the service level (backend, exporter, media-processor, mcp) where Quil keeps everything in one client bundle — appropriate for Quil's single-user scope but a ceiling if it ever needs server-side auth/processing.

### 3.2 State & source of truth

**Quil:** `ProjectState` (`src/core/state.ts`): `schemaVersion: 4`, `rev`, `pages` (Map), `nodes` (Map of `DesignElement`), `decisions` (Map), `assets` (Map), undo/redo stacks, seen ID sets (command/candidate/turn), intake state, page specs. HTML is never the source of truth; the canvas is a view of state (`src/app/renderer.tsx` reads from store). `DesignElement = { id, kind, pageId, parentId, childIds, rev, props }`. `Page = { id, name, sectionIds }`. `DesignDecision = { id, property, value, scope, status, seq }`.

**Penpot:** File-based shape tree (EDN/JSON) stored server-side; shapes have roles (`:main-instance`, `:component-id`, `:shape-ref`, `:component-root`), touched groups (`:touched`), position data (`:position-data`), variant containers (`:is-variant-container`). Metadata in Postgres. `app.common.schema` (Malli) defines JSON transformers; `app.common.files.validate`/`repair` enforce referential integrity across pages and components.

**Observation:** Both keep a normalized element tree with parent/child links. Quil's is fully in-memory, typed (TS), versioned per element (`rev`). Penpot's is persisted on the server with referential repair (dangling `:shape-ref` chains, missing slots). Quil's `rev`-per-element is a nice granularity Penpot doesn't appear to mirror (Penpot versions at the file/change level).

### 3.3 Command pattern & history

**Quil:** ONE command bus (`applyCommand` in `src/core/apply.ts`, 1410 lines). Every change is a Zod-discriminated `DesignCommand` (`set_property`, `add_element`, `add_section`, `remove_element`, `move_element`, `apply_candidate`, `undo`, `redo`, `batch`, `set_brief`, intake commands, page spec commands). Commands carry `commandId` + `baseRev`. Immer `produceWithPatches` yields forward + inverse patches. Undo/redo stacks hold `{ commandId, inversePatches, forwardPatches, gestureKey }`. Idempotent via `seenCommandIds` / `seenCandidateIds`. Consecutive `set_property` on same element+property+gesture coalesce into one history entry. Max history 200, max batch 100. Invariant checker (`validateProject`) runs after every command in dev/tests.

**Penpot:** Workspace undo/redo stored as `[:workspace-undo :items]`, each with `:tags`, `:redo-changes`, `:operations` (e.g. `:mod-obj`). Changes flow through `generate-*` functions producing changes, applied via `update-file` with change-scoped validation. `repair-file-until-valid` iterates until stable (fingerprint-based). Backend uses Integrant component system; HTTP-RPC + WebSocket for client-server.

**Observation:** Quil's command bus is more explicit and uniformly typed (every path — canvas gestures, inspector, AI approvals, undo/redo, imports — goes through `applyCommand`). Penpot's is more implicit (generate functions + changes). Quil's gesture coalescing and per-element `rev` are worth noting as refinements. Penpot's `repair-file-until-valid` (idempotent repair loop) is a robustness pattern Quil doesn't have.

### 3.4 Scope/precedence & design decisions (Quil's differentiator)

**Quil:** Scope is first-class: `instance | page | global`. Precedence total order: preview overlay > instance > page > global > component default; same-scope conflicts resolved by `seq` desc then `id` asc (never insertion order) — see `src/core/decisions/resolver.ts` lines 86-92. `resolver.ts` caches by `(element.rev, fingerprintOf(applicable decisions))`; `buildDependencyIndex` maps decision→elements and element→decisions for incremental re-resolution. `registry.ts` `upsertDecision` is idempotent (same scope+property+value → existing id, no new record) and supersedes prior approved matches. Decisions have status `approved | superseded | orphaned`. `decisionZeroMatchReport` flags decisions matching nothing.

**Penpot:** Design tokens (native, single source of truth between design and dev), components with variants, swap slots, touched groups, library sync that tolerates drift in geometry/content but is exact elsewhere. No equivalent of Quil's documented scope total order; override semantics live in `:touched` groups and `sync-attrs`, with complex propagation rules (`add-touched-from-ref-chain`, `make-component-instance`).

**Observation:** Quil's scoped-decision model is more rigorous and better documented than Penpot's. Penpot's tokens/components/variants are more mature and production-proven for design-system scale. If Quil grows toward shared design systems, Penpot's token/library-sync approach is a reference. If Penpot wanted stricter override precedence, Quil's resolver is a model.

### 3.5 Rendering engine

**Quil:** React DOM + CSS. `src/app/renderer.tsx` renders elements from resolved props. `src/app/resolve.ts` presumably ties resolver to React. Selection handles on an overlay layer (`src/app/selection-overlay.tsx`) so they never re-render content. UI chrome never re-renders canvas content (perf contract). Tokens from `src/ui/tokens.css`; dark theme only, one violet accent.

**Penpot:** `frontend/src/app/render.cljs` + `render_wasm.cljs` + `render-wasm/` (Rust, compiled to WASM) for canvas rendering. `rasterizer.cljs` for image export. Worker-based offloading (`worker.cljs` + `worker/`). The canvas is a custom WebGL/WASM surface, not plain React DOM, to handle thousands of shapes at 60fps.

**Observation:** Quil's React-DOM rendering is fine for hundreds of elements (budget: 500-element page, same-frame commit>resolve>render). Penpot's WASM renderer is necessary for its scale (complex artboards, thousands of shapes, export to SVG/CSS/HTML). Quil should *not* adopt WASM rendering at MVP scale; if it needs canvas-scale rendering later, `render-wasm/` is the reference.

### 3.6 Persistence & multi-tab

**Quil:** IndexedDB via dexie (`src/persistence/indexeddb-repository.ts`). Write-behind: `QuilStore.scheduleFlush` (300ms debounce) → `appendOps`. Multi-tab: `projectRepository.ensureLeader(projectId)` (Web Locks), `isLeader()` gate, read-only banner (`src/app/read-only-banner.tsx`) for non-leader tabs. Atomic snapshots (`writeSnapshot`). Saves document + decisions (incl. superseded) + asset refs + history metadata.

**Penpot:** Server-side Postgres + file storage. Writes are server-transacted; clients sync over WebSocket/HTTP-RPC. No client-side multi-tab leader problem because the server is the single writer; clients subscribe to changes.

**Observation:** Quil's write-behind + leader election is a clever client-only design that avoids a backend. Penpot's server-as-single-writer is simpler for consistency but requires hosting. Quil's approach fits its "no server" MVP; Penpot's fits multi-user collaboration.

### 3.7 Real-time collaboration

**Quil:** None. Single-user. Other tabs open read-only with a banner. `src/app/read-only-banner.tsx`.

**Penpot:** Core feature. WebSocket subscriptions (`app.http.websocket`, `app.rpc.notifications`), Redis-backed bus connecting backend instances, presence, permission rechecks on subscribe and after mutation, interval revalidation (covers external ownership changes, direct SQL, missed announcements), team-level events resolve members in watcher rather than one event per member, internal revocation topic (never `uuid/zero`), fail-open on lookup errors for interval checks, idempotent close functions.

**Observation:** If Quil ever adds multi-user editing, Penpot's WebSocket+Redis subscription model, permission rechecks, and interval revalidation are the direct reference. Quil's `baseRev` concurrency check (`STALE_BASE`) is a mini version of optimistic concurrency that would need to become distributed.

### 3.8 Components, variants, design tokens

**Quil:** No component/library system yet. `src/modules/variants/` exists (direction unclear from listing). Elements have inline props; decisions apply scoped overrides. No tokens library, no component instances, no swap.

**Penpot:** Mature system. Main instances (`:main-instance` + `:component-id`), copies (`:shape-ref`), roots (`:component-root`). Variant containers (`:is-variant-container`), variant masters (`:variant-id`/`:variant-name`), component rows (`:variant-properties`). Swap slots (`swap-slot-<uuid>` touched groups). `update-attrs-on-switch` / `generate-keep-touched` handle variant switching with touched-override preservation. Library sync compares exactly first, tolerates drift in geometry/content. Design tokens native.

**Observation:** Quil's `apply_candidate` → decision is a lightweight analog of "apply a design proposal," but Penpot's component/instance/variant/swap machinery is far more developed. Quil should not copy this wholesale at MVP; it's out of scope.

### 3.9 AI integration

**Quil:** First-class. `src/app/generation-panel.tsx`, `src/core/generation.ts` (`buildGenerationContext`, `validateCandidate`, `targetDefs`). Candidates preview via overlay layer (never touches committed document). `apply_candidate` command re-validates at apply time (model output is untrusted), records an `apply_candidate`-derived decision at the command's scope. Intake flow: brief + Q&A, facts with `stated`/`inferred` basis, confidence, evidence substring checks, confirmation status, turn records.

**Penpot:** MCP server (multi-directional design↔code workflows), plugin system, AI-driven workflows, "designed for developers" inspect mode (SVG/CSS/HTML code). Less detail available from the surface read; AI appears more as integration surface (MCP/plugins) than an embedded guided-intake flow like Quil's.

**Observation:** Quil's intake + candidate-validation flow is more rigorous about treating AI output as untrusted input (re-validate at apply, scope decisions, evidence tracing) than what's visible of Penpot's AI story. Quil's "model proposes, application validates" principle (AGENTS.md #3) is well-implemented in `applyApplyCandidateIn`.

### 3.10 Validation & defensive coding

**Quil:** Explicit standard in AGENTS.md (#36-49): Zod strict schemas (unknown keys rejected) at every boundary, fail-closed, result types (`ApplyResult` ok/error), exhaustive switches with `never`-check, no `any`, TS strict + `noUncheckedIndexedAccess`, bounds on everything (maxNodesPerPage 5000, maxDepth 32, maxHistory 200, maxDecisions 10000, etc.), clamp numbers, reject NaN/Infinity, timeouts + AbortController on boundary awaits, idempotency (CommandId/CandidateId dedupe), concurrency via baseRev, invariant checker after every command, Web Locks multi-tab, BYOK redaction in logger, prompt-injection delimiting.

**Penpot:** Malli schemas (`app.common.schema`, `check-fn` returns validators raising `ex-info` with `:type :assertion`, `:code :data-validation`). Referential + semantic validation (`validate-file` for `components/v2`, `validate-file-affected` incremental). `repair-file`/`repair-file-until-valid`. HARD RULES in AGENTS.md (no `git push` by agent, no `!` names without registration, commit body ≤80 chars, `./scripts/check-commit`, English-only identifiers/comments, writing rules from Orwell). `.clj-kondo` lint, `.cljfmt.edn`.

**Observation:** Quil's defensive standard is more explicit and machine-enforced (Zod + TS strict + invariant checker per command). Penpot relies more on Clojure conventions + Malli + repair loops. Quil's per-command invariant check is a strong practice Penpot doesn't appear to mirror (Penpot validates at file/change scope, not per-command).

### 3.11 Performance contracts

**Quil:** Explicit (AGENTS.md #26-33): interaction state ephemeral (renders straight to DOM), one coalesced command on release, command>resolve>render same frame for instance edits on 500-element page, incremental resolution via dependency index (no full re-resolve), narrowest-slice subscriptions, selection handles on overlay layer, AI off main thread via overlay preview, no network/IndexedDB/serialization on interaction path, benchmarks ship with hot-path changes (budgets in docs/PERF.md).

**Penpot:** Not documented at comparable depth. WASM renderer + workers imply performance awareness (canvas at 60fps with many shapes), but no written per-frame budget found in the surfaces read.

**Observation:** Quil's written perf contract is stronger than what's visible for Penpot. Quil should keep docs/PERF.md current as it adds hot-path work.

### 3.12 Testing & CI

**Quil:** vitest, fast-check (property-based), testing-library/react + dom. Scripts: `test` (`vitest run`), `typecheck`, `lint`, `bench`. Node tests for pure core (AGENTS.md #8).

**Penpot:** clojure.test (backend/common), CLJS tests (frontend), Playwright e2e (`tests-e2e.yml`), WASM tests (`tests-wasm.yml`), exporter tests, plugin tests, library tests. Extensive GH Actions matrix. `./scripts/check-commit` gate on commit messages.

**Observation:** Penpot's CI is far more extensive (multi-language matrix). Quil's is appropriate for a single-language MVP but should grow (e2e, perf-regression) as it matures.

---

## 4. What Quil does differently / could adopt from Penpot

| Area | Quil does well | Penpot reference Quil could adopt (later) |
|---|---|---|
| Command bus | Single typed bus, every path through it, baseRev concurrency, gesture coalescing, per-command invariant check | — (Quil leads) |
| Scoped decisions | Documented total order, idempotent upsert, dependency index, zero-match report | — (Quil leads) |
| AI-as-untrusted | Re-validate candidates at apply, evidence tracing, overlay preview | MCP/plugin integration surface |
| Defensive coding | Explicit AGENTS.md standard, Zod + TS strict, invariant per command | Malli schemas, repair-file-until-valid loop |
| Persistence | Client-only IndexedDB write-behind + Web Locks leader | Server Postgres (if Quil adds multi-user) |
| Real-time collab | — | WebSocket + Redis bus, permission rechecks, interval revalidation |
| Components/variants | — | Tokens, components, variants, swap slots, library sync |
| Rendering scale | React DOM (fine for 500 elements) | Rust WASM renderer (if Quil needs canvas scale) |
| CI/testing maturity | vitest + fast-check | Playwright e2e, multi-language CI, check-commit gate |

---

## 5. What Penpot does that Quil does not (and why it's OK)

- **Multi-user real-time collaboration** — Penpot's core value; Quil is single-user MVP. Quil's `baseRev`/`STALE_BASE` is a seed for optimistic concurrency if collaboration is added later.
- **Server-side persistence (Postgres)** — Penpot self-hosts; Quil uses IndexedDB write-behind to run with no backend. Consistent with Quil's "no server" MVP.
- **Components / variants / design tokens / libraries** — Penpot serves design-system teams; Quil serves solo developers making one-off site decisions. Out of MVP scope.
- **WASM canvas renderer** — Penpot renders complex artboards; Quil renders a few hundred DOM elements. Don't adopt yet.
- **MCP server + plugin ecosystem** — Penpot is extensible by design; Quil's AI is built-in (generation panel). Quil could expose an MCP surface later.
- **Export to SVG/CSS/HTML** — Penpot's inspect mode; Quil's resolved design is derived in-memory. A natural future feature but not MVP.

---

## 6. Recommendations for Quil (based on this comparison)

1. **Keep the command bus + scoped decisions** — this is Quil's unique, well-differentiated core. Penpot validates that scoped/override semantics matter; Quil's total order is more rigorous.
2. **Write docs/PERF.md** — AGENTS.md references it but it doesn't appear to exist yet. Capture the same-frame budget and incremental-resolution contract.
3. **Consider a repair loop** — Penpot's `repair-file-until-valid` (idempotent, fingerprint-stable) is a good pattern if Quil ever adds client-side data repair or migration.
4. **Don't adopt WASM rendering or multi-user sync yet** — both are premature for a single-user MVP; Penpot is the reference for when they're needed.
5. **Track Penpot's token/library-sync** as a future design-system direction; Quil's decision registry could evolve toward shared tokens.
6. **Keep AGENTS.md defensive standard** — it's stronger than Penpot's in explicitness; don't weaken it.

---

## 7. Verification performed

- Read Quil: `AGENTS.md`, `PRODUCT.md`, `package.json`, `src/core/{commands,state,apply,elements}.ts`, `src/core/decisions/{resolver,registry,index}.ts`, `src/app/store.ts`, `src/persistence/{repository,indexeddb-repository}.ts`, directory listings of `src/core`, `src/modules`, `src/persistence`, `src/app`.
- Fetched Penpot via GitHub API: repo metadata, root contents, languages, frontend/src, backend/src, `AGENTS.md`, `README.md`, `.serena/memories/{common/schema,common/components,backend/websocket-subscriptions}.md`.
- No code was executed (no build/test run) — this is a static structural comparison only.
