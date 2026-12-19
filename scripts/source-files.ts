// Only files enumerated under the checked-out source tree can become inputs.
// Evidence supplied by annotations is a lookup key, never a filesystem path.
import { lstatSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import ts from 'typescript'

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
if (process.cwd() !== root || !lstatSync('src').isDirectory() ||
    !lstatSync('scripts').isDirectory() || !lstatSync('scripts/contract').isDirectory()) {
  throw new Error('Run from the repository root with regular source directories')
}

const sources = new Map<string, string>()
for (const entry of [...readdirSync('src', { recursive: true, withFileTypes: true }),
                     ...readdirSync('scripts/contract', { withFileTypes: true })]) {
  if (entry.isSymbolicLink()) throw new Error('Symlinks are forbidden in scanned sources')
  if (!entry.isFile() || !/\.(tsx?|css)$/.test(entry.name)) continue
  const file = path.resolve(entry.parentPath, entry.name)
  const name = path.relative(root, file).split(path.sep).join('/')
  if ((!name.startsWith('src/') && !name.startsWith('scripts/contract/')) || ts.sys.realpath?.(file) !== file) {
    throw new Error('Source outside the checkout')
  }
  const content = ts.sys.readFile(file, 'utf8')
  if (content === undefined) throw new Error(`Cannot read source ${name}`)
  sources.set(name, content)
}

export const sourceNames = Object.freeze([...sources.keys()].sort())
export function findSource(name: string) {
  return sources.get(name)
}
export function readSource(name: string) {
  const content = findSource(name)
  if (content === undefined) throw new Error(`Unknown source file ${name}`)
  return content
}
