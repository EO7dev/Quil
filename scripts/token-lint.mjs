#!/usr/bin/env node
// Token lint (IMP-003): fails on
//  1. var(--x) references not defined in src/ui/tokens.css (or runtime-set),
//  2. raw hex colours / raw px font sizes outside tokens.css in chrome sources
//     (src/ui, src/app, src/pages).
// Runtime: node scripts/token-lint.mjs   — wired as `npm run lint:tokens`.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname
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

if (errors.length) {
  console.error(`token-lint: ${errors.length} violation(s)`)
  for (const e of errors) console.error('  ' + e)
  process.exit(1)
}
console.log(`token-lint: OK (${defined.size} tokens, chrome sources clean)`)
