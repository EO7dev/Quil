import assert from 'node:assert/strict'
import { constants } from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

// Treat every browser-supplied filename and byte as untrusted. Stage the whole
// package first so a rejected entry cannot leave even the earlier files behind.
export async function writePackage(root, files, io) {
  const required = new Set(['Quil.tsx', 'README.md', 'manifest.json'])
  const staged = new Map()
  const assets = resolve(root, 'assets')
  let total = 0
  for (const [path, data] of files) {
    assert.equal(typeof path, 'string')
    assert.ok(Array.isArray(data) && data.length > 0 && data.length <= 16 * 1024 * 1024, 'Invalid file size')
    total += data.length
    assert.ok(total <= 48 * 1024 * 1024, 'Consumer package too large')
    assert.ok(
      data.every((n) => Number.isInteger(n) && n >= 0 && n <= 255),
      'Invalid byte',
    )
    const bytes = Buffer.from(data)
    assert.ok(!bytes.includes('PRIVATE BRIEF'))
    let destination
    if (required.delete(path)) {
      destination = resolve(root, path)
    } else {
      const digest = createHash('sha256').update(bytes).digest('hex')
      const filename = digest + '.png'
      assert.equal(path, 'assets/' + filename, 'Unexpected path or wrong asset hash')
      destination = resolve(assets, filename)
    }
    assert.ok(!staged.has(destination), 'Repeated export file')
    staged.set(destination, bytes)
  }
  assert.equal(required.size, 0, 'Incomplete export')
  await io.mkdir(assets, { mode: 0o700 })
  for (const [destination, bytes] of staged) {
    const handle = await io.open(
      destination,
      constants.O_CREAT | constants.O_WRONLY | constants.O_EXCL | constants.O_NOFOLLOW,
      0o600,
    )
    try {
      assert.ok((await handle.stat()).isFile())
      await handle.writeFile(bytes)
    } finally {
      await handle.close()
    }
  }
}

export async function measureScripts(html, io) {
  const scripts = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)]
  assert.ok(scripts.length > 0)
  const paths = scripts.map(([, file]) => {
    assert.match(file, /^assets\/[A-Za-z0-9_-]+\.js$/)
    return resolve('dist', file)
  })
  for (const dir of ['dist', 'dist/assets'])
    assert.ok((await io.lstat(dir)).isDirectory(), 'Unsafe build directory')
  let transfer = 0
  for (const path of paths) {
    const script = await io.open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const stat = await script.stat()
      assert.ok(stat.isFile() && stat.size <= 32 * 1024 * 1024, 'Invalid entry script')
      transfer += gzipSync(await script.readFile()).length
    } finally {
      await script.close()
    }
  }
  return transfer
}
