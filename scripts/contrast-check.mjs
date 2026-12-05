#!/usr/bin/env node
// Contrast gate (Phase 1, DEC-019 draft): computes every ALLOWED text/surface
// pair from .zcode/design-system/DECISION-AND-RISK-REGISTER.md §1.1 against the
// REAL hex values in src/ui/tokens.css and fails if any pair is under 7:1.
// Non-text marks (--text-muted used only for marks, focus ring) are gated at
// 3:1. The pair table lives here; the VALUES always come from the token sheet —
// a change to tokens.css that breaks a pair fails this gate.
//
// Rules encoded (DEC-019 §1.1):
//   - text: --text everywhere; --text-secondary (>=7.2:1 rule verified); status
//     colours on their washes + neutral surfaces; accent text/icons ONLY on
//     --shell/--canvas/--panel; --accent-on-accent on --accent.
//   - marks >= 3:1: --text-muted (non-text only), --focus ring, accent indicator.
//   - --text-muted is in NO >=7:1 pair: measured max 6.76:1 (--shell), so any
//     attempt to use it as text fails this gate.
// Runtime: node scripts/contrast-check.mjs  — wired as `npm run lint:contrast`.
import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const moduleRoot = new URL('..', import.meta.url).pathname
const ROOT = existsSync(join(moduleRoot, 'package.json')) ? moduleRoot : process.cwd()
const TOKENS_PATH = join(ROOT, 'src/ui/tokens.css')

// Parse the real token sheet. Returns { '--name': '#RRGGBB', ... }.
export function loadTokenColours(path = TOKENS_PATH) {
  const src = readFileSync(path, 'utf8')
  const colours = {}
  for (const m of src.matchAll(/(--[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    colours[m[1]] = m[2]
  }
  return colours
}

// WCAG 2.2 relative-luminance contrast ratio. Throws on malformed input
// (fail closed — never silently score a bad value).
export function ratio(fg, bg) {
  const lum = (hex) => {
    const h = hex.replace(/^#/, '')
    if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`malformed colour '${hex}' (need #RRGGBB)`)
    const ch = [0, 2, 4].map(i => {
      const c = parseInt(h.slice(i, i + 2), 16) / 255
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2]
  }
  const l1 = lum(fg)
  const l2 = lum(bg)
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1]
  return (hi + 0.05) / (lo + 0.05)
}

// Text pairs gated at 7:1. Surfaces restricted per DEC-019 §1.1.
const DARK_SURFACES = ['--shell', '--canvas', '--panel', '--hover', '--selected', '--accent-soft', '--elevated']
export const ALLOWED_TEXT_PAIRS = [
  // --text everywhere on dark surfaces
  ...DARK_SURFACES.map(bg => ['--text', bg]),
  // --text-secondary everywhere on dark surfaces (minimum measured: 7.22 on --accent-soft)
  ...DARK_SURFACES.map(bg => ['--text-secondary', bg]),
  // accent text/icons ONLY on shell/canvas/panel
  ['--accent', '--shell'],
  ['--accent', '--canvas'],
  ['--accent', '--panel'],
  // text on accent fills (Chip status pills use the same ink on bright fills)
  ['--accent-on-accent', '--accent'],
  ['--accent-on-accent', '--success'],
  ['--accent-on-accent', '--warning'],
  ['--accent-on-accent', '--danger'],
  // status text on their washes and neutral surfaces (never accent-soft for danger: 7.09 < 7.2 conservative cut)
  ['--danger', '--danger-bg'],
  ['--danger', '--shell'], ['--danger', '--canvas'], ['--danger', '--panel'],
  ['--danger', '--hover'], ['--danger', '--selected'], ['--danger', '--elevated'],
  ['--warning', '--warning-bg'],
  ['--warning', '--shell'], ['--warning', '--canvas'], ['--warning', '--panel'],
  ['--warning', '--hover'], ['--warning', '--selected'], ['--warning', '--elevated'],
  ['--success', '--shell'], ['--success', '--canvas'], ['--success', '--panel'],
  ['--success', '--hover'], ['--success', '--selected'], ['--success', '--elevated'],
  // page-authored ink on the artboard (the one light surface)
  ['--canvas-paper-ink', '--canvas-paper'],
]

// Non-text marks gated at 3:1 (DEC-019: --text-muted allowed ONLY as a mark).
export const ALLOWED_MARK_PAIRS = [
  ...DARK_SURFACES.map(bg => ['--text-muted', bg]),
  ...DARK_SURFACES.map(bg => ['--focus', bg]),
]

// Compute all pairs; returns failures [{ fg, bg, ratio, gate }].
export function checkPairs(pairs, gate, colours = loadTokenColours()) {
  const failures = []
  for (const [fg, bg] of pairs) {
    const f = colours[fg]
    const b = colours[bg]
    if (!f || !b) throw new Error(`unknown token in pair table: ${!f ? fg : bg}`)
    const r = ratio(f, b)
    if (r < gate) failures.push({ fg, bg, ratio: r, gate })
  }
  return failures
}

function main() {
  const textFailures = checkPairs(ALLOWED_TEXT_PAIRS, 7)
  const markFailures = checkPairs(ALLOWED_MARK_PAIRS, 3)
  const total = ALLOWED_TEXT_PAIRS.length + ALLOWED_MARK_PAIRS.length
  if (textFailures.length || markFailures.length) {
    console.error(`contrast-check: ${textFailures.length + markFailures.length}/${total} pair(s) UNDER gate`)
    for (const f of textFailures) console.error(`  [text <7:1] ${f.fg} on ${f.bg} = ${f.ratio.toFixed(2)}:1`)
    for (const f of markFailures) console.error(`  [mark <3:1] ${f.fg} on ${f.bg} = ${f.ratio.toFixed(2)}:1`)
    process.exit(1)
  }
  // Report the tightest pairs so regressions are visible before they fail.
  const scored = (pairs, colours) => pairs
    .map(([fg, bg]) => ({ fg, bg, ratio: ratio(colours[fg], colours[bg]) }))
    .sort((a, b) => a.ratio - b.ratio).slice(0, 5)
  const colours = loadTokenColours()
  console.log(`contrast-check: OK — ${total} pair(s) pass (7:1 text, 3:1 marks), values read from src/ui/tokens.css`)
  console.log('  tightest text pairs:')
  for (const s of scored(ALLOWED_TEXT_PAIRS, colours)) console.log(`    ${s.fg} on ${s.bg} = ${s.ratio.toFixed(2)}:1`)
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) main()
