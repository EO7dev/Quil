#!/usr/bin/env node
// Token lint (IMP-003): fails on
//  1. var(--x) references not defined in src/ui/tokens.css (or runtime-set),
//  2. raw hex colours / raw px font sizes outside tokens.css in chrome sources
//     (src/ui, src/app, src/pages).
// Anti-slop extension (Phase 0, DEC-019 draft 2026-12-05): additionally detects
// seven violation classes in the same chrome sources —
//  1. gradients            (any `gradient(` — linear/radial/conic/repeating)
//  2. shadows              (box-shadow / boxShadow / text-shadow / textShadow / drop-shadow()
//  3. filters              (filter: / backdrop-filter / backdropFilter)
//  4. partial opacity      (an `opacity` declaration on a line carrying a fractional value)
//  5. alpha colour fns     (rgba( / hsla( literals)
//  6. color-mix(           (any colour-mix() usage)
//  7. raw z-index          (numeric literal assigned to z-index / zIndex instead of a --z-* token)
// DEC-019 sanctions exactly one transparency: the neutral black dialog backdrop
// scrim (--backdrop), defined in tokens.css only. tokens.css is therefore exempt
// from the anti-slop scan, and any --backdrop/--overlay DEFINITION outside
// tokens.css is itself flagged under the colour-function class.
//
// Modes: FAIL mode is the default (Phase 1 — the anti-slop classes are
// enforced; explicit (file, class) deferrals to named phases are honoured via
// DEFERRED). `--report` prints findings without failing. The two original
// checks (undefined tokens, raw hex) are unaffected: fatal in every mode.
// Runtime: node scripts/token-lint.mjs [--report]
//          npm run lint:tokens        (fail mode)
//          npm run lint:tokens:report (report mode)
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

// Repo root. Under vitest the module is served from a virtual /@fs/ URL, so the
// module-derived path is used only when it really exists; CLI runs fall back to cwd.
const moduleRoot = new URL('..', import.meta.url).pathname
const ROOT = existsSync(join(moduleRoot, 'package.json')) ? moduleRoot : process.cwd()
const tokens = readFileSync(join(ROOT, 'src/ui/tokens.css'), 'utf8')
const defined = new Set([...tokens.matchAll(/(--[a-zA-Z0-9-]+)\s*:/g)].map(m => m[1]))
// Runtime-set custom properties (JS writes these inline; not token definitions).
const runtime = new Set(['--quil-popover-top', '--quil-popover-left', '--fabric-left', '--fabric-top'])

const errors = []

// 1. undefined var() references anywhere in src
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(tsx?|css)$/.test(name)) out.push(p)
  }
  return out
}
for (const file of walk(join(ROOT, 'src'))) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, i) => {
    for (const m of line.matchAll(/var\((--[a-zA-Z0-9-]+)/g)) {
      if (!defined.has(m[1]) && !runtime.has(m[1])) {
        errors.push(`undefined token ${m[1]} at ${file.replace(ROOT, '')}:${i + 1}`)
      }
    }
  })
}

// 2. raw hex in chrome sources (tokens.css excluded; src/app/colour.ts excluded —
//    its hex values are default PAGE-AUTHORED content seeds (user-design domain,
//    generated-page isolation), not chrome styling).
//    ENG-EXTRACT-001: the former src/app/element-ops.ts exclusion was removed when
//    the file moved to src/engine/ (no longer a scanned chrome source).
export const SCAN_ROOTS = ['src/ui', 'src/app', 'src/pages']

export const HEX_EXEMPT = new Set([
  'src/app/colour.ts',
  // Landing fixture (SCR-001): the miniature artboard deliberately renders
  // page-authored colours (canvas-paper ink, demo decision values) to show the
  // user-design domain — chrome itself on that page stays tokenized.
  'src/pages/Landing.tsx',
])
for (const dir of SCAN_ROOTS) {
  for (const file of walk(join(ROOT, dir))) {
    if (file.endsWith('tokens.css')) continue
    const rel = file.replace(ROOT, '')
    if (HEX_EXEMPT.has(rel)) continue
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, i) => {
      if (/#[0-9a-fA-F]{3,8}\b/.test(line)) {
        errors.push(`raw hex in chrome at ${file.replace(ROOT, '')}:${i + 1}`)
      }
    })
  }
}

// ---------------------------------------------------------------------------
// 3. Anti-slop scan (DEC-019, report mode until approved)
// ---------------------------------------------------------------------------

// One entry per violation class. `test` decides whether the line violates.
// Order matters only for reporting; every matched class on a line is reported.
export const ANTI_SLOP_CLASSES = [
  { cls: 'gradient', test: line => /gradient\(/i.test(line) },
  { cls: 'shadow', test: line => /box-shadow|boxShadow|text-shadow|textShadow|drop-shadow\(/i.test(line) },
  { cls: 'filter', test: line => /\bfilter\s*[:=]|backdrop-filter|backdropFilter/i.test(line) },
  // Partial opacity only: `opacity: 1` / `opacity: 0` are allowed (hidden or
  // fully-opaque resting states); a fractional value on an opacity line is not.
  { cls: 'opacity', test: line => /\bopacity\b/i.test(line) && /(?:^|[^0-9.])0?\.\d/.test(line) },
  { cls: 'color-function', test: line => /rgba\(|hsla\(/i.test(line) || /^\s*--(backdrop|overlay)\s*:/.test(line) },
  { cls: 'color-mix', test: line => /color-mix\(/i.test(line) },
  { cls: 'z-index', test: line => /z-index\s*:\s*-?\d|zIndex\s*:\s*-?\d|zIndex\s*=\s*\{?\s*-?\d/.test(line) },
]

const SNIPPET_MAX = 120

// Scan one chrome source file's content, line by line. `relPath` is used for
// reporting and for the tokens.css exemption. Returns findings:
// { cls, file, line, snippet } — one per violated class per line.
export function scanAntiSlop(content, relPath = 'fixture') {
  // DEC-019 sanctions the transparency scrims (--backdrop / --overlay) and the
  // shadow tokens as DEFINITIONS in tokens.css only; the file is exempt here
  // and the CLI never passes it in either.
  if (relPath.endsWith('tokens.css')) return []
  const findings = []
  const lines = content.split('\n')
  lines.forEach((line, i) => {
    for (const { cls, test } of ANTI_SLOP_CLASSES) {
      if (test(line)) {
        findings.push({
          cls,
          file: relPath,
          line: i + 1,
          snippet: line.trim().slice(0, SNIPPET_MAX),
        })
      }
    }
  })
  return findings
}

// Explicit deferral register (Phase 1): (file, class) pairs deferred to a named
// later phase, with a reason. Everything else in fail mode is fatal. The list
// is deliberately short; a deferred finding still prints in every run.
export const DEFERRED = [
  {
    file: 'src/app/workspace/DecisionList.tsx',
    cls: 'opacity',
    phase: 'Phase 10',
    reason: 'dimmed (non-approved decision) state needs a token-compliant redesign — removing opacity dimming is a component-state change (S3/S7), not a token swap',
  },
]

// Split findings into fatal (not deferred) and deferred (to a named phase).
export function splitDeferred(findings) {
  const allow = new Map(DEFERRED.map(d => [`${d.file}:${d.cls}`, d]))
  const fatal = []
  const deferred = []
  for (const f of findings) {
    const d = allow.get(`${f.file}:${f.cls}`)
    if (d) deferred.push({ ...f, deferredTo: d.phase, reason: d.reason })
    else fatal.push(f)
  }
  return { fatal, deferred }
}

function main() {
  const reportFlag = process.argv.includes('--report')
  // Default: FAIL MODE (Phase 1 — the anti-slop classes are enforced; the DEC-019
  // treatments are in force in tokens.css/base.css). `--report` prints findings
  // without failing.

  // Anti-slop scan over chrome sources, tokens.css excluded (DEC-019 sanctions
  // the --backdrop / --overlay definitions and shadow tokens defined there).
  const findings = []
  for (const dir of SCAN_ROOTS) {
    for (const file of walk(join(ROOT, dir))) {
      if (file.endsWith('tokens.css')) continue
      const rel = file.replace(ROOT, '')
      findings.push(...scanAntiSlop(readFileSync(file, 'utf8'), rel))
    }
  }
  const { fatal, deferred } = splitDeferred(findings)

  const mode = reportFlag ? 'REPORT MODE (not enforced)' : 'FAIL MODE'
  if (findings.length) {
    const byFile = new Map()
    for (const f of findings) {
      if (!byFile.has(f.file)) byFile.set(f.file, 0)
      byFile.set(f.file, byFile.get(f.file) + 1)
    }
    console.error(`token-lint: ${findings.length} anti-slop finding(s) in ${byFile.size} file(s) — ${mode}`)
    for (const f of fatal) {
      console.error(`  [${f.cls}] ${f.file}:${f.line}: ${f.snippet}`)
    }
    for (const f of deferred) {
      console.error(`  [${f.cls}|DEFERRED→${f.deferredTo}] ${f.file}:${f.line}: ${f.snippet}`)
    }
  } else {
    console.log(`token-lint: anti-slop scan clean (${reportFlag ? 'report' : 'fail'} mode)`)
  }

  if (fatal.length && !reportFlag) {
    console.error(`token-lint: FAIL — ${fatal.length} anti-slop violation(s) (${deferred.length} deferred to later phases)`)
    process.exit(1)
  }

  if (errors.length) {
    console.error(`token-lint: ${errors.length} violation(s)`)
    for (const e of errors) console.error('  ' + e)
    process.exit(1)
  }
  console.log(`token-lint: OK (${defined.size} tokens, chrome sources clean)`)
}

// Run as CLI only; when imported (tests) no side effects.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
