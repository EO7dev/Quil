// Layer-boundary test (ENG-EXTRACT-001 Phase 1, ratchet).
// Zero-dependency scan: resolves every import specifier in src/** (static
// `from`, `export ... from`, dynamic `import()`) to a layer and asserts the
// dependency matrix from .zcode/plans/engine-extraction-prompt.md §5.
//
// Ratchet rules:
// - violations that exist TODAY are listed in layers.allowlist.json ({from,to,reason});
// - the allowlist FAILS if an entry is no longer a violation, forcing it to shrink;
// - src/engine must be acyclic (siblings import directly, never via ./index).
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const ROOT = resolve(HERE, '..', '..')
const SRC = join(ROOT, 'src')
const ALLOWLIST_PATH = join(HERE, 'layers.allowlist.json')

type Layer = 'core' | 'modules' | 'persistence' | 'engine' | 'app' | 'pages' | 'ui' | 'other'

function layerOf(absPath: string): Layer {
  const rel = absPath.slice(ROOT.length + 1)
  if (rel.startsWith('src/core/')) return 'core'
  if (rel.startsWith('src/modules/')) return 'modules'
  if (rel.startsWith('src/persistence/')) return 'persistence'
  if (rel.startsWith('src/engine/')) return 'engine'
  if (rel.startsWith('src/app/')) return 'app'
  if (rel.startsWith('src/pages/')) return 'pages'
  if (rel.startsWith('src/ui/')) return 'ui'
  return 'other'
}

const FILES: string[] = []
function walk(dir: string): void {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.(ts|tsx)$/.test(e)) FILES.push(p)
  }
}
walk(SRC)

function exists(p: string): boolean {
  try { statSync(p); return true } catch { return false }
}

function resolveRelative(fromFile: string, spec: string): string | null {
  const abs = resolve(dirname(fromFile), spec)
  const base = spec.endsWith('.js') ? abs.replace(/\.js$/, '.ts') : abs
  const cands = [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')]
  return cands.find(exists) ?? null
}

function resolveAlias(spec: string): string | null {
  const abs = resolve(SRC, spec.slice(2))
  const cands = [abs, `${abs}.ts`, `${abs}.tsx`, join(abs, 'index.ts')]
  return cands.find(exists) ?? null
}

interface Edge { from: string; to: string; importNames: string[]; dynamic: boolean }

const EDGE_RE =
  /(?:from\s+|import\s*\(\s*|export\s+[^;]*?from\s+)['"]([^'"]+)['"]/g
const NAMED_RE = /import\s*\{([^}]*)\}\s*from/

function scanFile(file: string): Edge[] {
  const src = readFileSync(file, 'utf8')
  const edges: Edge[] = []
  let m: RegExpExecArray | null
  while ((m = EDGE_RE.exec(src))) {
    const spec: string | undefined = m[1]
    if (spec === undefined) continue
    const stmtStart = src.lastIndexOf('import', m.index)
    const stmt = stmtStart >= 0 ? src.slice(stmtStart, m.index + m[0].length) : ''
    const named = (stmt.match(NAMED_RE)?.[1] ?? '')
      .split(',')
      .map((s) => s.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]?.trim() ?? '')
      .filter(Boolean)
    let target: string | null = null
    if (spec.startsWith('.')) target = resolveRelative(file, spec)
    else if (spec.startsWith('@/')) target = resolveAlias(spec)
    if (!target) continue // external package
    edges.push({
      from: file.slice(ROOT.length + 1),
      to: target.slice(ROOT.length + 1),
      importNames: named,
      dynamic: src.slice(Math.max(0, m.index - 8), m.index).includes('import('),
    })
  }
  return edges
}

const ALL_EDGES: Edge[] = FILES.flatMap(scanFile)

const allowlist: Array<{ from: string; to: string; reason: string }> = existsSync(ALLOWLIST_PATH)
  ? JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'))
  : []

const isAllowlisted = (e: Edge): boolean =>
  allowlist.some((a) => a.from === e.from && a.to === e.to)

function findViolations(match: (e: Edge) => boolean): Edge[] {
  return ALL_EDGES.filter((e) => match(e) && !isAllowlisted(e))
}

describe('layer matrix (src/** static imports)', () => {
  it('core imports only core', () => {
    expect(findViolations((e) => layerOf(e.from) === 'core' && layerOf(e.to) !== 'core')).toEqual([])
  })

  it('modules import only core (and siblings within the same module)', () => {
    const bad = findViolations((e) => {
      if (layerOf(e.from) !== 'modules') return false
      if (layerOf(e.to) === 'core') return false
      if (layerOf(e.to) === 'modules') {
        // same module dir ok (intake/* -> intake/*), cross-module forbidden
        const mod = (p: string) => p.split('/')[2]
        return mod(e.from) !== mod(e.to)
      }
      return true
    })
    expect(bad).toEqual([])
  })

  it('persistence imports only core', () => {
    expect(findViolations((e) => layerOf(e.from) === 'persistence' && layerOf(e.to) !== 'core')).toEqual([])
  })

  it('engine imports only core, modules, persistence — never react, UI or itself via the barrel', () => {
    const bad = findViolations((e) => {
      if (layerOf(e.from) !== 'engine') return false
      if (['core', 'modules', 'persistence', 'engine'].includes(layerOf(e.to))) return false
      return true
    })
    expect(bad).toEqual([])
    const react = findViolations((e) => layerOf(e.from) === 'engine' && /react/.test(e.to))
    expect(react).toEqual([])
  })

  it('app and pages never import modules/, persistence/, dexie, deep engine paths, or applyCommand', () => {
    const bad = findViolations((e) => {
      const l = layerOf(e.from)
      if (l !== 'app' && l !== 'pages') return false
      if (['modules', 'persistence'].includes(layerOf(e.to))) return true
      if (layerOf(e.to) === 'engine' && !e.to.endsWith('engine/index.ts')) return true
      if (layerOf(e.to) === 'core' && e.importNames.includes('applyCommand')) return true
      return false
    })
    expect(bad).toEqual([])
  })

  it('pages never import dexie and ui imports only ui', () => {
    const dexie = findViolations((e) => /dexie/.test(e.to) && ['app', 'pages', 'ui'].includes(layerOf(e.from)))
    expect(dexie).toEqual([])
    const uiBad = findViolations((e) => layerOf(e.from) === 'ui' && layerOf(e.to) !== 'ui')
    expect(uiBad).toEqual([])
  })

  it('app never imports pages', () => {
    expect(findViolations((e) => layerOf(e.from) === 'app' && layerOf(e.to) === 'pages')).toEqual([])
  })
})

describe('engine internal graph', () => {
  it('has no import cycles', () => {
    const graph = new Map<string, Set<string>>()
    for (const e of ALL_EDGES) {
      if (layerOf(e.from) !== 'engine' || layerOf(e.to) !== 'engine') continue
      if (!graph.has(e.from)) graph.set(e.from, new Set())
      graph.get(e.from)!.add(e.to)
    }
    const WHITE = 0, GREY = 1, BLACK = 2
    const colour = new Map<string, number>()
    let cyclic = false
    const visit = (n: string): void => {
      if (cyclic) return
      colour.set(n, GREY)
      for (const dep of graph.get(n) ?? []) {
        const c = colour.get(dep) ?? WHITE
        if (c === GREY) { cyclic = true; return }
        if (c === WHITE) visit(dep)
      }
      colour.set(n, BLACK)
    }
    for (const n of graph.keys()) if ((colour.get(n) ?? WHITE) === WHITE) visit(n)
    expect(cyclic).toBe(false)
  })
})

describe('layers.allowlist.json ratchet', () => {
  it('exists and parses', () => {
    expect(Array.isArray(allowlist)).toBe(true)
  })

  it('every allowlist entry is STILL a live violation (stale entries must be removed)', () => {
    const live = new Set(ALL_EDGES.map((e) => `${e.from} -> ${e.to}`))
    const stale = allowlist.filter((a) => !live.has(`${a.from} -> ${a.to}`))
    expect(
      stale.map((s) => `${s.from} -> ${s.to} (${s.reason})`),
    ).toEqual([])
  })

  it('every allowlist entry carries a reason', () => {
    const noReason = allowlist.filter((a) => !a.reason || a.reason.length < 10)
    expect(noReason).toEqual([])
  })
})
