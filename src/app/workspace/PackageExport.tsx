import * as React from 'react'
import { exportPackage, type QuilStore } from '../../engine'
import { rememberImage } from './ImageTools'

// POSIX ustar, regular files only. Export names are fixed by the engine.
export function archive(files: ReadonlyMap<string, Uint8Array>) {
  const parts: BlobPart[] = []
  const encoder = new TextEncoder()
  for (const [name, bytes] of files) {
    if (
      !/^(?:Quil\.tsx|README\.md|manifest\.json|assets\/[a-f0-9]{64}\.png)$/.test(name) ||
      bytes.length > 0o77777777777
    )
      throw Error('Unexpected package entry')
    const header = new Uint8Array(512)
    const write = (offset: number, value: string) => header.set(encoder.encode(value), offset)
    const octal = (n: number, width: number) => n.toString(8).padStart(width - 1, '0') + '\0'
    write(0, name)
    write(100, octal(0o644, 8) + octal(0, 8) + octal(0, 8) + octal(bytes.length, 12) + octal(0, 12))
    header.fill(32, 148, 156)
    write(156, '0')
    write(257, 'ustar\0' + '00')
    write(
      148,
      octal(
        header.reduce((a, b) => a + b, 0),
        7,
      ) + ' ',
    )
    parts.push(header, bytes.slice(), new Uint8Array((512 - (bytes.length % 512)) % 512))
  }
  parts.push(new Uint8Array(1024))
  return new Blob(parts, { type: 'application/x-tar' })
}

export function PackageExport({ store }: { store: QuilStore }) {
  const [report, setReport] = React.useState<Awaited<ReturnType<typeof exportPackage>>>()
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const active = React.useRef<AbortController | null>(null)
  React.useLayoutEffect(() => () => active.current?.abort(), [store])
  async function prepare() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setReport(undefined)
    setError('')
    try {
      const result = await exportPackage(store, controller.signal)
      if (controller.signal.aborted || store.closedSignal.aborted) return
      if (result.revision !== store.getState().rev) {
        setError('Project changed. Check the package again.')
        return
      }
      for (const [name, bytes] of result.files ?? []) {
        const digest = /^assets\/([a-f0-9]{64})\.png$/.exec(name)?.[1]
        if (digest) rememberImage(store, digest, new Blob([bytes.slice()], { type: 'image/png' }))
      }
      setReport(result)
    } catch {
      setError('Could not prepare the package. Check your connection and try again.')
    } finally {
      active.current = null
      setBusy(false)
    }
  }
  function download() {
    if (!report?.files || report.revision !== store.getState().rev || store.closedSignal.aborted) {
      setError('Project changed. Check the package again.')
      return
    }
    try {
      const link = document.createElement('a')
      const url = URL.createObjectURL(archive(report.files))
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      link.href = url
      link.download = 'Quil.tar'
      link.click()
    } catch {
      setError('Could not download the package. Please retry.')
    }
  }
  return (
    <div className="quil-tools" style={{ maxWidth: '18rem', maxHeight: '50vh', overflowY: 'auto' }}>
      {busy ? (
        <button onClick={() => active.current?.abort()}>Cancel check</button>
      ) : (
        <button role="menuitem" onClick={prepare}>
          Check export with images
        </button>
      )}
      {report && <small role="status">{report.files ? 'Approved pages ready' : 'Export blocked'}</small>}
      {report?.files && <button onClick={download}>Download Quil.tar</button>}
      {report?.findings.map((f, i) => (
        <small key={i}>
          {f.page} {f.element} {f.reason} {f.remedy}
        </small>
      ))}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
