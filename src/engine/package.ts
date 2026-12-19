import { resolveElement, propsSchemas, assetIdSchema, ID_PATTERN, type Asset, type AssetId, type ElementId } from '../core'
import { isImageKind } from '../core/validate'
import { fontFact, projectFont } from '../core/project-font'
import { typography } from '../core/typography'
import { newCommandId, newId } from './command-id'
import { remoteGatewayIfActive, requireSessionUser } from './session'
import { renderReact } from './export-react'
import type { QuilStore } from './store'

const cap = 4 * 1024 * 1024
const digestPattern = /^[a-f0-9]{64}$/
function encode(bytes: Uint8Array) {
  let raw = ''
  for (let i = 0; i < bytes.length; i += 8192) raw += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(raw)
}
function decode(content: string) {
  if (typeof content !== 'string' || content.length > 5592408) throw Error('Invalid image size.')
  return Uint8Array.from(atob(content), (c) => c.charCodeAt(0))
}

export async function verifyPng(bytes: Uint8Array) {
  if (bytes.length < 45 || bytes.length > cap) throw Error('Invalid image size.')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const width = view.getUint32(16),
    height = view.getUint32(20)
  if (
    view.getUint32(0) !== 0x89504e47 ||
    view.getUint32(4) !== 0x0d0a1a0a ||
    view.getUint32(8) !== 13 ||
    view.getUint32(12) !== 0x49484452 ||
    !width ||
    !height ||
    width > 8192 ||
    height > 8192 ||
    width * height > 16000000 ||
    view.getUint32(bytes.length - 8) !== 0x49454e44 ||
    view.getUint32(bytes.length - 4) !== 0xae426082
  )
    throw Error('Unsupported PNG structure or dimensions.')
  const data = bytes.slice()
  const bitmap = await createImageBitmap(new Blob([data], { type: 'image/png' }))
  try {
    if (bitmap.width !== width || bitmap.height !== height) throw Error('Invalid decoded size.')
    const hash = await crypto.subtle.digest('SHA-256', data)
    const digest = Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('')
    return { width, height, digest }
  } finally {
    bitmap.close()
  }
}

// A storage adapter may ignore cancellation. Never publish a late read or upload.
async function imageOperation<T>(store: QuilStore, signal: AbortSignal | undefined, run: () => Promise<T>) {
  const lifetime = store.closedSignal
  if (signal?.aborted === true || lifetime.aborted) throw Error('Image operation stopped')
  const controller = new AbortController()
  const stop = () => {
    controller.abort()
  }
  const stopped = new Promise<never>((_, reject) => {
    controller.signal.addEventListener(
      'abort',
      () => {
        reject(Error('Image operation stopped'))
      },
      {
        once: true,
      },
    )
  })
  const timer = setTimeout(stop, 30000)
  signal?.addEventListener('abort', stop)
  lifetime.addEventListener('abort', stop)
  try {
    return await Promise.race([stopped, run()])
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', stop)
    lifetime.removeEventListener('abort', stop)
  }
}

export async function importImage(store: QuilStore, file: Blob, alt: string, signal?: AbortSignal) {
  const state = store.getState()
  const gateway = remoteGatewayIfActive()
  const valid = () =>
    !signal?.aborted &&
    !store.closedSignal.aborted &&
    store.getState() === state &&
    gateway === remoteGatewayIfActive()
  try {
    if (
      !valid() ||
      !gateway?.storeImage ||
      !gateway.readImage ||
      store.getLifecycle() !== 'ready' ||
      !store.isLeader()
    )
      throw Error('Unavailable')
    const owner = requireSessionUser().id
    const storeImage = gateway.storeImage.bind(gateway)
    const readImage = gateway.readImage.bind(gateway)
    if (
      !(file instanceof Blob) ||
      file.type !== 'image/png' ||
      file.size > cap ||
      typeof alt !== 'string' ||
      alt.length > 1000
    )
      return { ok: false as const, error: 'Choose a PNG up to 4 MiB and alt text up to 1,000 characters.' }
    const bytes = new Uint8Array(await imageOperation(store, signal, () => file.arrayBuffer()))
    const metadata = await imageOperation(store, signal, () => verifyPng(bytes))
    const content = encode(bytes)
    if (!valid()) throw Error('Stale')
    await imageOperation(store, signal, () => storeImage(owner, state.projectId, metadata.digest, content))
    if (
      !valid() ||
      (await imageOperation(store, signal, () => readImage(owner, state.projectId, metadata.digest))) !==
        content ||
      !valid()
    )
      throw Error('Upload verification failed')
    const assetId = assetIdSchema.parse(newId('image'))
    const result = store.dispatch({
      type: 'register_image',
      commandId: newCommandId('image'),
      baseRev: state.rev,
      projectId: state.projectId,
      assetId,
      ...metadata,
      alt,
    })
    return result.ok ? { ok: true as const, assetId } : { ok: false as const, error: result.error.message }
  } catch {
    return {
      ok: false as const,
      error: valid()
        ? 'Could not verify or save this PNG. Check project sync and image dimensions.'
        : 'Import cancelled or project changed. Select the image again.',
    }
  }
}

type Kind =
  | 'image-invalid'
  | 'image-missing'
  | 'image-inaccessible'
  | 'destination'
  | 'navigation'
  | 'button'
  | 'form'
  | 'font'
  | 'structure'
  | 'cancelled'
  | 'stale'
export type ExportFinding = {
  kind: Kind
  severity: 'blocker' | 'warning' | 'info'
  page?: string
  element?: string
  reason: string
  remedy: string
}
type Report = { revision: number; findings: ExportFinding[]; files?: Map<string, Uint8Array> }
type Reader = ReturnType<typeof projectImageReader>

export async function preparePackage(store: QuilStore, read: Reader, signal?: AbortSignal): Promise<Report> {
  const state = store.getState()
  const findings: ExportFinding[] = []
  const files = new Map<string, Uint8Array>()
  const paths = new Map<string, string>()
  const report = { revision: state.rev, findings }
  const check = () => {
    if (signal?.aborted === true || store.closedSignal.aborted || store.getState() !== state)
      throw Error('Stopped')
  }
  function issue(
    kind: Kind,
    reason: string,
    remedy: string,
    page?: string,
    element?: string,
    severity: ExportFinding['severity'] = 'blocker',
  ) {
    findings.push({ kind, reason, remedy, page, element, severity })
  }
  try {
    check()
    if (state.facts.has(fontFact) && !projectFont(state))
      issue('font', 'Unknown project font.', 'Choose a catalogue font.')
    const pages = new Set(
      [...state.pages.values()]
        .filter(
          (p) => p.sectionIds.length && (state.pageSpecs.get(p.id)?.status ?? 'approved') === 'approved',
        )
        .map((p) => p.id),
    )
    const seen = new Set<ElementId>()
    let total = 0
    const visit = async (id: ElementId, page: string, depth: number) => {
      check()
      const node = state.nodes.get(id)
      if (!node || node.pageId !== page || seen.has(id) || depth > 32 || seen.size >= 5000)
        throw Error('Invalid tree')
      seen.add(id)
      const r = resolveElement(state, id)
      if (!r.ok) throw Error('Unresolved')
      const props = r.result.props
      if (node.kind === 'button')
        issue('button', 'Display-only button.', 'Connect an event handler.', page, id, 'warning')
      if (node.kind === 'form')
        issue(
          'form',
          'Form is disabled.',
          'Implement submission and validation before enabling it.',
          page,
          id,
          'warning',
        )
      if (node.kind === 'navigation') {
        for (const item of propsSchemas.navigation.parse(props).items) {
          if (!pages.has(item.pageId))
            issue(
              'destination',
              'Destination is unavailable.',
              'Approve or replace the linked page.',
              page,
              id,
            )
          else issue('navigation', 'Internal anchor link.', 'Keep the exported page IDs.', page, id, 'info')
        }
      }
      if (node.kind === 'text' || node.kind === 'heading') {
        try {
          typography(state, id)
        } catch {
          issue(
            'font',
            'Unsupported text styling.',
            'Review family, weights and highlighted words.',
            page,
            id,
          )
        }
      }
      if (node.kind === 'image') {
        const { assetId } = propsSchemas.image.parse(props)
        const asset = state.assets.get(assetId)
        if (!asset?.digest) issue('image-missing', 'Image has no stored bytes.', 'Upload a PNG.', page, id)
        else if (
          asset.id !== assetId ||
          !isImageKind(asset.kind) ||
          typeof asset.digest !== 'string' ||
          !digestPattern.test(asset.digest) ||
          !ID_PATTERN.test(assetId)
        )
          issue('image-invalid', 'Invalid image reference.', 'Replace this image.', page, id)
        else {
          const path = 'assets/' + asset.digest + '.png'
          let bytes = files.get(path)
          if (!bytes) {
            try {
              bytes = (await imageOperation(store, signal, () => read(asset)))?.slice()
            } catch {
              check()
              issue(
                'image-inaccessible',
                'Image could not be read.',
                'Check account access and connectivity.',
                page,
                id,
              )
              return
            }
            check()
          }
          if (!bytes) issue('image-missing', 'Missing stored image.', 'Upload the image again.', page, id)
          else {
            try {
              const verified = await imageOperation(store, signal, () => verifyPng(bytes))
              if (
                asset.digest !== verified.digest ||
                asset.width !== verified.width ||
                asset.height !== verified.height
              )
                throw Error('Mismatch')
              if (!files.has(path)) total += bytes.length
              if (total > 32 * 1024 * 1024) throw Error('Package too large')
              files.set(path, bytes)
              paths.set(assetId, path)
            } catch {
              check()
              issue(
                'image-invalid',
                'Image failed verification or package exceeds 32 MiB.',
                'Replace or reduce the images.',
                page,
                id,
              )
            }
          }
        }
      }
      for (const child of node.childIds) await visit(child, page, depth + 1)
    }
    for (const page of pages) {
      const entry = state.pages.get(page)
      if (!entry) throw Error('Missing export page')
      for (const id of entry.sectionIds) await visit(id, page, 0)
    }
    check()
    if (findings.some((f) => f.severity === 'blocker')) return report
    const output = renderReact(state, paths)
    if (!output.ok) {
      issue('structure', output.error, 'Review approved pages and references.')
      return report
    }
    const put = (name: string, text: string) => files.set(name, new TextEncoder().encode(text))
    const fonts = [
      ...new Set([...output.source.matchAll(/^import '(@fontsource\/[a-z-]+)\//gm)].map((m) => m[1])),
    ]
    put('Quil.tsx', output.source)
    put(
      'manifest.json',
      JSON.stringify(
        { version: 1, pages: [...pages], images: Object.fromEntries(paths), fonts, findings },
        null,
        2,
      ),
    )
    put(
      'README.md',
      [
        'Use a React ESM project with TypeScript, CSS and import.meta.url asset support (e.g. Vite).',
        'Install dependencies with npm install react react-dom ' + fonts.join(' ') + '.',
        'Keep assets next to Quil.tsx. Render the default export. Buttons are static and forms are disabled.',
      ].join('\n'),
    )
    check()
    return { ...report, files }
  } catch {
    const kind =
      signal?.aborted === true || store.closedSignal.aborted
        ? 'cancelled'
        : store.getState() !== state
          ? 'stale'
          : 'structure'
    issue(
      kind,
      kind === 'structure' ? 'Invalid page structure.' : 'Export stopped.',
      'Check the project and run preflight again.',
    )
    return report
  }
}

function projectImageReader(store: QuilStore) {
  const gateway = remoteGatewayIfActive()
  const project = store.getState().projectId
  return async (asset: Asset): Promise<Uint8Array | null> => {
    if (!gateway?.readImage || !asset.digest || gateway !== remoteGatewayIfActive())
      throw Error('Access denied')
    const content = await gateway.readImage(requireSessionUser().id, project, asset.digest)
    if (gateway !== remoteGatewayIfActive()) throw Error('Session changed')
    return content === null ? null : decode(content)
  }
}

// The caller supplies only the registry id. Never trust an asset path or
// digest from canvas props, and never publish bytes after a session switch.
export async function readProjectImage(store: QuilStore, id: AssetId, signal?: AbortSignal): Promise<Blob> {
  const state = store.getState()
  const asset = state.assets.get(assetIdSchema.parse(id))
  if (asset?.id !== id || !isImageKind(asset.kind) || typeof asset.digest !== 'string' ||
      !digestPattern.test(asset.digest)) throw Error('Invalid image reference.')
  const owner = requireSessionUser().id
  const gateway = remoteGatewayIfActive()
  const read = projectImageReader(store)
  const check = () => {
    const current = store.getState()
    if (signal?.aborted === true || store.closedSignal.aborted || current.projectId !== state.projectId ||
        current.assets.get(id) !== asset || gateway !== remoteGatewayIfActive() ||
        requireSessionUser().id !== owner) throw Error('Image request expired.')
  }
  check()
  const bytes = await imageOperation(store, signal, () => read(asset))
  check()
  if (!bytes) throw Error('Stored image unavailable.')
  const verified = await imageOperation(store, signal, () => verifyPng(bytes))
  check()
  if (asset.digest !== verified.digest || asset.width !== verified.width || asset.height !== verified.height)
    throw Error('Image verification failed.')
  return new Blob([bytes.slice()], { type: 'image/png' })
}

export function exportPackage(store: QuilStore, signal?: AbortSignal) {
  return preparePackage(store, projectImageReader(store), signal)
}
export async function exportReadiness(store: QuilStore, signal?: AbortSignal) {
  const { revision, findings, files } = await exportPackage(store, signal)
  return { revision, findings, ready: !!files }
}
