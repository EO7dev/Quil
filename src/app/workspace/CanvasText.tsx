import * as React from 'react'
import { typography, newCommandId, type QuilStore } from '../../engine'
import type { DesignElement } from '../../core'
import { projectFont } from '../../core/project-font'
import { loadFont } from './font-files'

export function CanvasText({
  store,
  node,
  text,
  preview,
}: {
  store: QuilStore
  node: DesignElement
  text: string
  preview: boolean
}) {
  const state = store.getState()
  const runs = React.useMemo(() => {
    if (node.kind === 'button') return []
    try {
      return typography(store.getState(), node.id).runs
    } catch {
      return null
    }
  }, [state.decisions, state.facts, node, store])
  const fallback =
    preview && typeof runs?.[0]?.values.fontFamily === 'string'
      ? runs[0].values.fontFamily
      : projectFont(state)?.name
  const [failed, setFailed] = React.useState(false)
  React.useEffect(() => {
    let active = true
    const faces = runs?.map((r) => [r.values.fontFamily, r.values.fontWeight]) ?? []
    if (!faces.length) faces.push([fallback, node.props.fontWeight])
    void Promise.all(faces.map(([family, weight]) => loadFont(family, weight, node.kind))).then(
      () => {
        if (active) setFailed(false)
      },
      () => {
        if (active) setFailed(true)
      },
    )
    return () => {
      active = false
    }
  }, [runs, fallback, node])
  if (!runs || failed)
    return (
      <>
        {text}
        <small role="alert"> · Font unavailable</small>
      </>
    )
  if (!runs.length || preview)
    return fallback ? <span style={{ fontFamily: fallback }}>{text}</span> : <>{text}</>
  return (
    <>
      {runs.map(({ start, end, values: v }) => {
        const size = v.fontSize as { value: number; unit: string } | undefined
        if (runs.length === 1 && !v.fontFamily) return text
        return (
          <span
            key={start}
            style={{
              fontFamily: v.fontFamily as string | undefined,
              fontWeight: v.fontWeight as number | undefined,
              fontSize: runs.length > 1 && size ? size.value + size.unit : undefined,
              lineHeight: v.lineHeight as number | undefined,
            }}
          >
            {text.slice(start, end)}
          </span>
        )
      })}
    </>
  )
}

export function InlineEdit({
  store,
  node,
  initial,
  rev,
  close,
}: {
  store: QuilStore
  node: DesignElement
  initial: string
  rev: number
  close: () => void
}) {
  const [value, setValue] = React.useState(initial)
  const [error, setError] = React.useState('')
  const done = React.useRef(false)
  function finish(save: boolean) {
    if (done.current) return
    if (save && initial !== value) {
      const result = store.dispatch({
        type: 'set_property',
        commandId: newCommandId('inline'),
        baseRev: rev,
        targetId: node.id,
        property: node.kind === 'button' ? 'label' : 'text',
        value,
      })
      if (!result.ok) {
        setError(result.error.message)
        return
      }
    }
    done.current = true
    close()
  }
  return (
    <div
      className="quil-tools"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <textarea
        autoFocus
        aria-label="Edit text on canvas"
        rows={2}
        maxLength={10000}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return
          if (e.key === 'Escape') {
            e.preventDefault()
            finish(false)
          }
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault()
            finish(true)
          }
        }}
      />
      {error && (
        <small role="alert">
          {error} <button onClick={() => finish(false)}>Discard</button>
        </small>
      )}
    </div>
  )
}
