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
// Modes: the anti-slop classes run in REPORT mode by default (findings printed,
// exit 0) because DEC-019 is PROPOSED, not approved. `--strict` switches to fail
// mode (exit 1). `--report` is the explicit report-mode invocation.
// The two original checks (undefined tokens, raw hex) are unaffected: they are
// fatal in every mode.
// Runtime: node scripts/token-lint.mjs [--strict|--report]
//          npm run lint:tokens        (report mode)
//          npm run lint:tokens:report (report mode, explicit)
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

// 2. raw hex in chrome sources (tokens.css excluded; src/app/colour.ts and
//    src/app/element-ops.ts excluded — their hex values are default PAGE-AUTHORED
//    content seeds (user-design domain, generated-page isolation), not chrome styling)
const HEX_EXEMPT = new Set([
  'src/app/colour.ts',
  'src/app/element-ops.ts',
  // Landing fixture (SCR-001): the miniature artboard deliberately renders
  // page-authored colours (canvas-paper ink, demo decision values) to show the
  // user-design domain — chrome itself on that page stays tokenized.
  'src/pages/Landing.tsx',
])
for (const dir of ['src/ui', 'src/app', 'src/pages']) {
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

function main() {
  const strict = process.argv.includes('--strict')
  const reportFlag = process.argv.includes('--report')
  if (strict && reportFlag) {
    console.error('token-lint: --strict and --report are mutually exclusive')
    process.exit(2)
  }

  // Anti-slop scan over chrome sources, tokens.css excluded (DEC-019 sanctions
  // the --backdrop / --overlay definitions and shadow tokens defined there).
  const findings = []
  for (const dir of ['src/ui', 'src/app', 'src/pages']) {
    for (const file of walk(join(ROOT, dir))) {
      if (file.endsWith('tokens.css')) continue
      const rel = file.replace(ROOT, '')
      findings.push(...scanAntiSlop(readFileSync(file, 'utf8'), rel))
    }
  }

  const mode = strict ? 'FAIL MODE (--strict)' : 'REPORT MODE (not enforced; DEC-019 is PROPOSED)'
  if (findings.length) {
    const byFile = new Map()
    for (const f of findings) {
      if (!byFile.has(f.file)) byFile.set(f.file, 0)
      byFile.set(f.file, byFile.get(f.file) + 1)
    }
    console.error(`token-lint: ${findings.length} anti-slop finding(s) in ${byFile.size} file(s) — ${mode}`)
    for (const f of findings) {
      console.error(`  [${f.cls}] ${f.file}:${f.line}: ${f.snippet}`)
    }
  } else {
    console.log(`token-lint: anti-slop scan clean (${strict ? 'fail' : 'report'} mode)`)
  }

  if (strict && findings.length) {
    console.error(`token-lint: strict mode — exiting 1 on ${findings.length} anti-slop finding(s)`)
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
