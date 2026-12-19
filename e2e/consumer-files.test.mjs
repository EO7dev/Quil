import assert from 'node:assert/strict'
import { measureScripts, writePackage } from './consumer-files.mjs'

const entries = ['Quil.tsx', 'README.md', 'manifest.json'].map((name) => [name, [1]])
let calls = 0
function unexpectedIO() {
  calls++
  throw Error('Unexpected file operation')
}
const blocked = { mkdir: unexpectedIO, open: unexpectedIO, lstat: unexpectedIO }
for (const path of [
  '../file',
  '/tmp/file',
  'assets/../file',
  'Quil.tsx',
  'assets/' + 'a'.repeat(64) + '.png',
]) {
  await assert.rejects(writePackage('.', [...entries, [path, [1]]], blocked), /Unexpected path/)
}
await assert.rejects(writePackage('.', entries.slice(1), blocked), /Incomplete/)
await assert.rejects(measureScripts('<script src="/assets/../private.js">', blocked), assert.AssertionError)
assert.equal(calls, 0)
const html = '<script src="/assets/index.js">'
await assert.rejects(
  measureScripts(html, { ...blocked, lstat: async () => ({ isDirectory: () => false }) }),
  /Unsafe build directory/,
)
assert.equal(calls, 0)
let closed = 0
const failed = {
  mkdir: async () => undefined,
  open: async () => ({
    stat: async () => ({ isFile: () => true }),
    writeFile: async () => {
      throw Error('Storage full')
    },
    close: async () => {
      closed++
    },
  }),
}
await assert.rejects(writePackage('.', entries, failed), /Storage full/)
assert.equal(closed, 1)
