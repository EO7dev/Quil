// Browser-only storage, image decoding and independent React consumer.
// Run after installing Chromium, with the same command used by journey.mjs.
import { chromium } from '@playwright/test'
import { createServer, build, preview } from 'vite'
import { constants, copyFile, mkdir, mkdtemp, open, rm, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
const work = await mkdtemp(resolve('.consumer-launch-'))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH })
const server = await createServer({
  configFile: false,
  server: { host: '127.0.0.1', port: 0 },
  logLevel: 'error',
})
let consumer
try {
  await server.listen()
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0] + 'e2e/fixtures/storage.html')
  const { files, measurements } = await page.evaluate(async () => {
    const { referenceProject, buildSyntheticFixture } = await import('/src/core/index.ts')
    const { QuilStore } = await import('/src/engine/store.ts')
    const { projectRepository: repo } = await import('/src/persistence/indexeddb-repository.ts')
    const { preparePackage, verifyPng } = await import('/src/engine/package.ts')
    const { designContext } = await import('/src/engine/usecases/design-context.ts')
    const measurements = []
    const load = repo.load.bind(repo)
    let reads = 0
    repo.load = async (id) => {
      reads++
      return load(id)
    }
    await repo.init()
    for (const size of [20, 2000]) {
      const data = buildSyntheticFixture(size)
      data.projectId = 'proj-' + size
      const first = data.pages.get('page-main')
      const ids = first.sectionIds.splice(0)
      const count = size === 20 ? 1 : 12
      for (let i = 0; i < count; i++) {
        const pageId = i ? 'page-' + i : first.id
        const sectionIds = ids.filter((_, j) => j % count === i)
        data.pages.set(pageId, { id: pageId, name: pageId, sectionIds })
        for (const id of sectionIds) {
          const node = data.nodes.get(id)
          node.pageId = pageId
          for (const child of node.childIds) data.nodes.get(child).pageId = pageId
        }
      }
      await repo.writeSnapshot(data.projectId, data)
      for (const phase of ['cold', 'warm']) {
        const store = new QuilStore(buildSyntheticFixture(1))
        const initial = store.getState()
        initial.projectId = data.projectId
        const before = reads,
          start = performance.now()
        await Promise.all([store.init(), store.init()])
        if (store.getLifecycle() !== 'ready' || reads - before !== 1 || store.getState().nodes.size !== size)
          throw Error('Hydration regression')
        const hydrated = performance.now()
        designContext(store, first.id)
        const cold = performance.now()
        for (let j = 0; j < 50; j++) designContext(store, first.id)
        const warm = performance.now()
        const edit = store.dispatch({
          type: 'set_property',
          property: 'text',
          value: 'Edited',
          targetId: 'el-perf-0-0',
          baseRev: store.getState().rev,
          commandId: 'cmd-' + phase,
        })
        if (!edit.ok) throw Error(edit.error.message)
        const end = performance.now()
        measurements.push({
          size,
          phase,
          reads: reads - before,
          hydration: hydrated - start,
          context: cold - hydrated,
          warmContext: (warm - cold) / 50,
          edit: end - warm,
        })
        await repo.flush(data.projectId)
        store.dispose()
      }
    }
    const state = referenceProject()
    state.brief = 'PRIVATE BRIEF'
    const page = state.pages.get('page-about')
    const section = state.pages.get('page-home').sectionIds.pop()
    page.sectionIds.push(section)
    for (const n of state.nodes.values()) if (n.id === section || n.parentId === section) n.pageId = page.id
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const bytes = new Uint8Array(await (await new Promise((resolve) => canvas.toBlob(resolve))).arrayBuffer())
    const asset = state.assets.get('asset-hero')
    Object.assign(asset, await verifyPng(bytes), { alt: '../../private.png' })
    const store = new QuilStore(state)
    const send = (cmd) => {
      const result = store.dispatch({
        ...cmd,
        commandId: 'cmd-' + store.getState().rev,
        baseRev: store.getState().rev,
      })
      if (!result.ok) throw Error(result.error.message)
    }
    send({
      type: 'add_element',
      elementId: 'el-form',
      kind: 'form',
      parentId: section,
      props: { submitLabel: 'Send', fields: [] },
    })
    send({
      type: 'set_typography',
      targetId: 'el-hero-text',
      targetRev: store.getState().nodes.get('el-hero-text').rev,
      property: 'fontFamily',
      value: 'Archivo',
      range: { start: 0, end: 1 },
      scope: 'instance',
    })
    if ((await preparePackage(store, async () => null)).files) throw Error('Missing image was exported')
    if ((await preparePackage(store, async () => bytes.slice(0, 30))).files)
      throw Error('Corrupt image was exported')
    const result = await preparePackage(store, async () => bytes)
    if (!result.files) throw Error(JSON.stringify(result.findings))
    return { files: [...result.files].map(([path, data]) => [path, [...data]]), measurements }
  })
  await page.goto('about:blank')
  await server.close()
  console.table(measurements)
  for (const m of measurements) assert.ok(m.hydration < 1000 && m.edit < 100, 'Startup or editing regression')
  const assets = resolve(work, 'assets')
  await mkdir(assets, { mode: 0o700 })
  const required = new Set(['Quil.tsx', 'README.md', 'manifest.json'])
  for (const [path, data] of files) {
    assert.equal(typeof path, 'string')
    const image = /^assets\/([a-f0-9]{64}\.png)$/.exec(path)
    if (!image) assert.ok(required.delete(path), 'Unknown or repeated export file')
    const name = image ? resolve(assets, image[1]) : resolve(work, path)
    const bytes = Buffer.from(data)
    assert.ok(!bytes.includes('PRIVATE BRIEF'))
    const handle = await open(name, 'wx', 0o600)
    try {
      await handle.writeFile(bytes)
    } finally {
      await handle.close()
    }
  }
  assert.equal(required.size, 0, 'Incomplete export')
  await copyFile('e2e/fixtures/consumer.html', resolve(work, 'index.html'), constants.COPYFILE_EXCL)
  await build({ root: work, configFile: false, logLevel: 'error', build: { assetsInlineLimit: 0 } })
  consumer = await preview({
    root: work,
    configFile: false,
    logLevel: 'error',
    preview: { host: '127.0.0.1', port: 0 },
  })
  await page.goto(consumer.resolvedUrls.local[0])
  await page.waitForSelector('img', { timeout: 6000 })
  await page.locator('img').evaluate((img) => img.decode())
  assert.equal(await page.locator('fieldset:disabled').count(), 1)
  assert.equal(await page.locator('a[href="#page-about"]').count(), 1)
  assert.equal(await page.locator('#page-about').count(), 1)
  assert.equal(
    await page
      .locator('span')
      .first()
      .evaluate((el) => getComputedStyle(el.parentElement).display !== ''),
    true,
  )
  assert.ok(
    await page
      .locator('span')
      .evaluateAll((nodes) => nodes.some((n) => getComputedStyle(n).fontFamily.includes('Archivo'))),
  )
  const html = await readFile('dist/index.html', 'utf8')
  const scripts = [...html.matchAll(/(?:src|href)="\/(assets\/[^"]+\.js)"/g)]
  assert.ok(scripts.length > 0)
  let transfer = 0
  for (const [, file] of scripts) {
    assert.match(file, /^assets\/[A-Za-z0-9_-]+\.js$/)
    const script = await open(resolve('dist', file), constants.O_RDONLY | constants.O_NOFOLLOW)
    try {
      assert.ok((await script.stat()).isFile())
      transfer += gzipSync(await script.readFile()).length
    } finally {
      await script.close()
    }
  }
  console.log('Production entry and preload gzip bytes', transfer)
  assert.ok(transfer < 1024 * 1024, 'Entry script transfer exceeds 1 MiB')
} finally {
  await browser.close()
  if (server.httpServer?.listening) await server.close()
  await consumer?.close()
  await rm(work, { recursive: true, force: true })
}
