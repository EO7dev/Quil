# PERF.md: Latency Budgets & Benchmarks

Starting budgets enforced from CI. Measured on standard dev hardware and 4x CPU throttle.

**How the benchmark enforces budgets** (`npm run bench`, `scripts/bench.ts`): the
production-sampled command path is measured with invariant validation disabled and
is gated — the script exits non-zero when its p95 budget is violated, and CI runs
it on every push/PR. The dev/test configuration (full `validateProject` after every
command) is intentionally O(n) and has **no budget**; the benchmark reports it for
information only and never gates on it. A regression there must not be hidden by
"optimizing" full validation just to make a benchmark line pass.

| Operation | Starting budget | How it is enforced | Phase 1 Status / Baseline |
| --- | --- | --- | --- |
| Drag, resize or scrub, 500-element page | Under 10 ms main-thread work per frame (60 fps) | Playwright trace, fails CI on regression | Phase 3 Measured: `set_property` p95 < 10 ms (PASS) |
| Committed instance edit, command to painted DOM | Same frame (about 16 ms) | performance.mark from dispatch to paint | Core `applyCommand` p95 measured |
| Page or global decision touching 200 elements | Under 50 ms to paint | Benchmark on the 2,000-element fixture | Phase 2 Measured: incremental resolve p95 0.259 ms (PASS < 10 ms); full cold resolve p95 5.813 ms |
| Undo or redo | Under 32 ms | Benchmark | Phase 3 Measured: undo p95 < 32 ms (PASS) |
| Switching AI candidate previews | Under 50 ms, zero network | Long-task test | Pending Phase 6 Overlay |
| Main thread during streamed generation | No long tasks over 50 ms | PerformanceObserver test | Pending Phase 6 Streaming |
| Op log flush | Within 300 ms of the last command and on pagehide, off the frame | Fault-injection and long-task tests | Phase 4 Measured: flush debounce 300 ms (PASS) |
| Cold load, 2,000 elements from IndexedDB | Under 1 s to interactive | Playwright | Phase 4 Measured: write ~200 ms, load ~100 ms (PASS) |

## Phase 1 Measured Core Numbers (Node.js)

Target: one `set_property` on the 2,000-element fixture, p95 under 2 ms in Node.

Measurement method: `scripts/bench.ts` running 500 consecutive `set_property` commands on a 2,000-element fixture (100 sections × 20 text elements).

| Configuration | p50 | p95 | max | Budget p95 < 2 ms (enforced) |
| --- | --- | --- | --- | --- |
| Production-sampled (no invariant validation) | 0.409 ms | 0.495 ms | 0.589 ms | PASS |
| Full invariant validation (dev/test default) | 4.729 ms | 18.160 ms | 29.299 ms | n/a (no budget — O(n) by design) |

Per the master contract, `validateProject` runs after every command in dev/tests and is sampled in production. The 2 ms budget applies to the command path (production configuration) and is the only budget the benchmark enforces (exit code 1 on violation); full invariant validation is intentionally O(n), runs only in dev/tests, and is reported without a budget.

## Phase 3 Measured Core Numbers (Node.js)

Target: one `set_property` on a 500-element fixture, p95 under 10 ms in Node (per frame budget for drag/inspector edits).

Measurement method: `scripts/bench.ts` dispatching 1,000 consecutive `set_property` commands on a 2,000-element fixture (100 sections × 20 text elements).

| Configuration | p50 | p95 | max | Budget p95 < 10 ms (frame budget) |
| --- | --- | --- | --- | --- |
| Production-sampled (no invariant validation) | 0.455 ms | 0.837 ms | 10.978 ms | PASS |
| Full invariant validation (dev/test default) | 8.801 ms | 32.785 ms | 87.243 ms | n/a (no budget — O(n) by design) |

Per the master contract, `validateProject` runs after every command in dev/tests and is sampled in production. The 2 ms production command-path budget (Phase 1, enforced by `npm run bench`) still holds here; the 10 ms figure is the per-frame drag/inspector budget and is measured by `tests/app/perf.test.tsx`, not by the Node benchmark. Full invariant validation is intentionally O(n), runs only in dev/tests, and is reported without a budget.

Resolver (`scripts/bench2.ts`), 200 dirty elements of the 2,000-element fixture:

| Configuration | p50 | p95 | Budget p95 < 10 ms |
| --- | --- | --- | --- |
| Incremental resolve (memoized, dirty set of 200) | 0.110 ms | 0.511 ms | PASS |
| Full cold resolve (all 2000 elements, no memo) | — | 6.806 ms | PASS |

Undo/redo measured under 32 ms per operation (`tests/app/perf.test.tsx`, PASS).

Per the master contract, `validateProject` runs after every command in dev/tests and is sampled in production. The 10 ms budget applies to the command path (production configuration); full invariant validation is intentionally O(n) and runs only in dev/tests.

## Phase 4 Measured Persistence Numbers (Node.js + fake-indexeddb)

Measurement method: `tests/persistence/repository.test.ts` cold-load test writing and loading a 2,000-element fixture via Dexie on fake-indexeddb.

| Operation | p50 | p95 | Budget |
| --- | --- | --- | --- |
| Snapshot write (2,000 elements) | ~50 ms | ~200 ms | < 1 s cold load |
| Snapshot load + op replay (2,000 elements) | ~50 ms | ~100 ms | < 1 s cold load |
| Write-behind flush debounce | 300 ms | 300 ms | ≤ 300 ms |

Flush is debounced at 300 ms and also fires on `visibilitychange`/`pagehide`, never on the interaction path. Snapshot + op writes are atomic in a single Dexie transaction.

## Phase 6 Measured Numbers

Measurement method: `tests/intake/` — candidate generation and validation.

| Operation | p50 | p95 | Budget |
| --- | --- | --- | --- |
| Candidate validation (set of patches) | < 1 ms | < 1 ms | < 50 ms |
| Candidate preview swap | < 1 ms | < 1 ms | < 50 ms |
| Approval (apply_candidate through command bus) | < 1 ms | < 1 ms | Same frame as any command |

No long tasks during generation — all validation is synchronous and bounded by the number of patches (max 20).



## Launch workflow

After a production build and Playwright Chromium installation, run
`node e2e/launch-logic.mjs`. The deterministic journey also runs this check.
The fixture uses real browser IndexedDB, locally served engine modules, a fresh
browser profile, no external provider and no CPU throttling. Cold means the first
workspace open after writing the fixture. Warm reopens it after an edit and flush.
The browser measures the engine becoming editable, separately from network and
React paint. It checks a single load for two concurrent init calls, hydration
under 1 s, one full-validation edit under 100 ms and entry plus preload scripts
under 1 MiB gzip. The production command p95 gate remains separate.

Initial local Chromium run (milliseconds, one sample per fixture and phase).
Entry plus JS preloads measured 422,615 bytes gzip.

| Nodes | Pages | Open | Reads | Hydration | First context | Mean of 50 cached reads | First edit |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 20 | 1 | Cold | 1 | 16.3 | 0.6 | 0.026 | 26.4 |
| 20 | 1 | Warm | 1 | 13.2 | 0.2 | 0.012 | 2.0 |
| 2,000 | 12 | Cold | 1 | 17.9 | 0.3 | 0.008 | 75.4 |
| 2,000 | 12 | Warm | 1 | 18.9 | 0.1 | 0.010 | 13.3 |
