import * as React from 'react'
import { getSyncStatus, recoverConflict, retryProjectSync, subscribeSyncStatus, type QuilStore } from '../../engine'

const labels = {
  paused: 'Cloud paused', pending: 'Cloud unconfirmed', syncing: 'Syncing…',
  synced: 'Cloud synced', error: 'Cloud sync failed', conflict: 'Cloud conflict',
}

type Props = { id: string; store?: QuilStore }

export function CloudStatus(props: Props): React.ReactElement {
  // A retry belongs to the project that started it, including its feedback.
  return <ProjectStatus key={props.id} {...props} />
}

function ProjectStatus({ id, store }: Props): React.ReactElement {
  const [snapshot, setSnapshot] = React.useState(() => getSyncStatus(id))
  const [busy, setBusy] = React.useState(false)
  const [message, setMessage] = React.useState('')
  const active = React.useRef(false)
  const local = React.useSyncExternalStore(
    callback => store?.onSaveStatus(callback) ?? (() => undefined),
    () => store?.getSaveStatus(),
  )
  React.useEffect(() => {
    active.current = true
    setSnapshot(getSyncStatus(id))
    const unsubscribe = subscribeSyncStatus(id, next => {
      setSnapshot(next)
      if (next.status === 'synced') setMessage('')
    })
    return () => { active.current = false; unsubscribe() }
  }, [id, store])
  const { status, conflict, pendingOps } = snapshot

  const isActive = () => active.current
  const retry = async () => {
    setBusy(true)
    setMessage('')
    try {
      if (conflict && store) {
        if (!window.confirm('Keep the local history as a new project and restore the cloud version here?')) return
        await store.drain()
        if (!isActive()) return
        const copy = await recoverConflict(id)
        if (!isActive()) return
        store.dispose()
        window.location.replace('/p/' + copy)
      } else {
        const result = await retryProjectSync(id)
        if (!result.ok) setMessage('Sync unconfirmed. Check connection and session.')
      }
    } catch {
      setMessage('Recovery stopped. Review the latest versions and retry.')
    } finally { setBusy(false) }
  }
  return <span aria-live="polite" data-testid="cloud-status">
    {status === 'synced' && local && local !== 'saved' ? 'Cloud waiting for local save' : labels[status]}{pendingOps > 0 ? ' · ' + pendingOps + ' pending' : ''}
    {conflict && <> · Remote revision {conflict.remoteRev ?? 'unknown'}
      {store && store.isLeader() && <button disabled={busy} onClick={() => { void retry() }}>Keep both</button>}
    </>}
    {(status === 'error' || status === 'pending') && <button disabled={busy} onClick={() => { void retry() }}>Retry sync</button>}
    {message && <span role="alert">{message}</span>}
  </span>
}
