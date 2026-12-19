import * as React from 'react'
import { importImage, type QuilStore } from '../../engine'
import type { AssetId } from '../../core'

const updates = new WeakMap<QuilStore, EventTarget>()
function channel(store: QuilStore) {
  let events = updates.get(store)
  if (!events) {
    events = new EventTarget()
    updates.set(store, events)
  }
  return events
}
const previews = new WeakMap<QuilStore, Map<string, Blob>>()
export function rememberImage(store: QuilStore, digest: string, file: Blob) {
  if (store.closedSignal.aborted) return
  let files = previews.get(store)
  if (!files) {
    files = new Map()
    previews.set(store, files)
    store.closedSignal.addEventListener('abort', () => previews.delete(store), { once: true })
  }
  files.set(digest, file)
  channel(store).dispatchEvent(new Event(digest))
}

export function CanvasImage({ store, props }: { store: QuilStore; props: Record<string, unknown> }) {
  const asset = store.getState().assets.get(props.assetId as AssetId)
  const digest = asset?.digest ?? ''
  const file = React.useSyncExternalStore(
    (cb) => {
      const events = channel(store)
      events.addEventListener(digest, cb)
      return () => events.removeEventListener(digest, cb)
    },
    () => previews.get(store)?.get(digest),
  )
  const [src, setSrc] = React.useState<{ file: Blob; url: string }>()
  React.useEffect(() => {
    if (!file || !URL.createObjectURL || store.closedSignal.aborted) return
    const url = URL.createObjectURL(file)
    setSrc({ url, file })
    const release = () => URL.revokeObjectURL(url)
    store.closedSignal.addEventListener('abort', release, { once: true })
    return () => {
      store.closedSignal.removeEventListener('abort', release)
      release()
    }
  }, [file, store])
  const alt = String(props.alt || 'Image')
  return src && src.file === file && !store.closedSignal.aborted ? (
    <img
      alt={alt}
      src={src.url}
      style={{
        width: '100%',
        height: '100%',
        objectFit: props.fit === 'contain' || props.fit === 'fill' ? props.fit : 'cover',
      }}
    />
  ) : (
    <span>
      {alt} · Preview unavailable
      {digest ? ' · Check export with images in the project menu for approved pages' : ''}
    </span>
  )
}

export function ImagePicker({
  store,
  current,
  choose,
}: {
  store: QuilStore
  current?: string
  choose: (id: AssetId) => void
}) {
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const request = React.useRef<AbortController | null>(null)
  React.useLayoutEffect(() => () => request.current?.abort(), [store])
  async function upload(file: File) {
    if (request.current) return
    setError('')
    if (file.type !== 'image/png' || !file.size || file.size > 4194304) {
      setError('Choose a PNG up to 4 MiB.')
      return
    }
    const controller = new AbortController()
    request.current = controller
    setBusy(true)
    try {
      const result = await importImage(store, file, file.name, controller.signal)
      if (controller.signal.aborted || store.closedSignal.aborted) return
      if (!result.ok) {
        setError(result.error)
        return
      }
      const asset = store.getState().assets.get(result.assetId)
      if (!asset?.digest) {
        setError('Upload could not be verified.')
        return
      }
      rememberImage(store, asset.digest, file)
      choose(result.assetId)
    } catch {
      setError('Could not attach the image. Check your project and retry.')
    } finally {
      request.current = null
      setBusy(false)
    }
  }
  const assets = [...store.getState().assets.values()].filter((a) => a.digest || a.id === current)
  return (
    <span className="quil-tools" style={{ gridColumn: '1/-1' }}>
      {!!assets.length && (
        <select
          aria-label="Project image"
          disabled={busy}
          value={current ?? ''}
          onChange={(e) => {
            const found = assets.find((a) => a.id === e.target.value)
            if (found) choose(found.id)
          }}
        >
          <option value="" disabled>
            Choose saved image
          </option>
          {assets.map((a) => (
            <option key={a.id} value={a.id}>
              {a.alt || a.id} · {a.width} × {a.height}
            </option>
          ))}
        </select>
      )}
      <label>
        {current ? 'Replace PNG' : 'Upload PNG'} · 4 MiB max
        <input
          type="file"
          accept="image/png"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void upload(file)
          }}
        />
      </label>
      {busy && <button onClick={() => request.current?.abort()}>Cancel upload</button>}
      {error && <small role="alert">{error}</small>}
    </span>
  )
}
