// Performance benchmark for the command path (docs/PERF.md).
//
// Two configurations are measured and reported SEPARATELY:
//
// 1. Production path — `validateProject` is sampled in production, so the
//    enforced budget (p95 < 2 ms) applies to the command path measured with
//    invariant checking disabled. This is the only budget CI enforces: the
//    script exits non-zero when it is violated.
// 2. Dev/test path — `validateProject` runs after EVERY command in dev/tests.
//    It is intentionally O(n) and has NO budget. It is reported for
//    information only and must not be "optimized" just to make a benchmark
//    line pass.
import { performance } from 'perf_hooks'
import { applyCommand, buildSyntheticFixture, setInvariantChecking } from '../src/core'

const totalNodes = 2000
const iterations = 500
/** Enforced budget: production-sampled command path, p95 (docs/PERF.md Phase 1). */
const PRODUCTION_P95_BUDGET_MS = 2

function measure(checks: boolean): number[] {
  const state = buildSyntheticFixture(totalNodes)
  setInvariantChecking(checks)
  const textElementId = [...state.nodes.keys()].filter((id) => id.includes('el-perf-'))[0]!

  // Warmup
  for (let i = 0; i < 20; i++) {
    applyCommand(state, {
      type: 'set_property',
      commandId: `bench-warm-${i}-${checks}` as never,
      baseRev: state.rev,
      targetId: textElementId,
      property: 'color',
      value: i % 2 === 0 ? '#1C1C1A' : '#F5F5F2'
    })
  }

  const timings: number[] = []
  for (let i = 0; i < iterations; i++) {
    const start = performance.now()
    applyCommand(state, {
      type: 'set_property',
      commandId: `bench-${i}-${checks}` as never,
      baseRev: state.rev,
      targetId: textElementId,
      property: 'color',
      value: i % 2 === 0 ? '#1C1C1A' : '#F5F5F2'
    })
    timings.push(performance.now() - start)
  }
  timings.sort((a, b) => a - b)
  return timings
}

function report(label: string, timings: number[], budgetLine: string | null): { p95: number; pass: boolean | null } {
  const p50 = timings[Math.floor(iterations * 0.5)]!
  const p95 = timings[Math.floor(iterations * 0.95)]!
  const max = timings[timings.length - 1]!
  console.log(`--- ${label} ---`)
  console.log(`p50: ${p50.toFixed(3)} ms`)
  console.log(`p95: ${p95.toFixed(3)} ms`)
  console.log(`max: ${max.toFixed(3)} ms`)
  let pass: boolean | null = null
  if (budgetLine !== null) {
    pass = p95 < PRODUCTION_P95_BUDGET_MS
    console.log(`${budgetLine}: ${pass ? 'PASS' : 'FAIL'}`)
  } else {
    console.log('No budget: full invariant validation is intentionally O(n) and runs only in dev/tests.')
  }
  console.log('')
  return { p95, pass }
}

console.log(`Command-path benchmark: set_property on a ${totalNodes}-element fixture`)
console.log(`Iterations: ${iterations}`)
console.log('')

// Production configuration: invariant validation is sampled, so the command
// path is measured with checking disabled. The 2 ms budget is enforced here.
const production = measure(false)
const productionResult = report(
  'Production-sampled command path (invariant validation sampled off) — enforced budget',
  production,
  `Budget p95 < ${PRODUCTION_P95_BUDGET_MS} ms`
)

// Dev/test configuration: full validateProject after every command. O(n) by
// design; reported for information only, never gated.
const devTest = measure(true)
report('Dev/test full invariant validation (validateProject after every command) — informational', devTest, null)

if (!productionResult.pass) {
  console.error(`FAIL: production-sampled p95 ${productionResult.p95.toFixed(3)} ms exceeded the ${PRODUCTION_P95_BUDGET_MS} ms budget (docs/PERF.md).`)
  process.exitCode = 1
}
