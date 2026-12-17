// src/app/workspace/BlueprintEditor.tsx
// Step 3: Blueprint — BlueprintEditor
// Editable screen spec: add frames/elements, reorder, change kind, approve.

import * as React from 'react'
import { Button } from '../../ui/primitives/Button'

type BlueprintElement = {
  id: string
  kind: string
  label: string
}

interface BlueprintEditorProps {
  elements: BlueprintElement[]
  onChange: (elements: BlueprintElement[]) => void
  onApprove?: () => void
}

const KINDS = ['heading', 'text', 'button', 'card', 'navigation', 'form', 'image']

function BlueprintElementRow({ element, active, onSelect, onChangeKind, onMoveUp, onMoveDown, onRemove }: { element: BlueprintElement; active: boolean; onSelect: (id: string) => void; onChangeKind: (id: string, kind: string) => void; onMoveUp: (id: string) => void; onMoveDown: (id: string) => void; onRemove: (id: string) => void }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', padding: 'var(--space-1) var(--space-3)', background: active ? 'var(--accent)' : 'transparent', borderRadius: 'var(--radius-control)', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-control)', fontWeight: active ? 'var(--weight-control)' : 'var(--weight-body)', color: active ? 'var(--accent-on-accent)' : 'var(--text)' }} onClick={() => onSelect(element.id)}>
      <span className={active ? 'quil-accent-text' : undefined} style={{ fontSize: 'var(--type-data)', color: active ? 'var(--accent-on-accent)' : 'var(--text-muted)' }}>{element.kind}</span>
      <span className={active ? 'quil-accent-text' : undefined}>{element.label}</span>
      <div style={{ display: 'flex', gap: 'var(--space-1)', marginLeft: 'auto' }}>
        <button className={active ? 'quil-accent-text' : undefined} style={{ minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-1)', background: 'transparent', border: '1px solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text-muted)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', cursor: 'pointer' }} onClick={() => onMoveUp(element.id)}>↑</button>
        <button className={active ? 'quil-accent-text' : undefined} style={{ minHeight: 'var(--hit-area-standard)', minWidth: 'var(--hit-area-standard)', padding: '0 var(--space-1)', background: 'transparent', border: '1px solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text-muted)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', cursor: 'pointer' }} onClick={() => onMoveDown(element.id)}>↓</button>
        <select value={element.kind} onChange={(e) => onChangeKind(element.id, e.target.value as string)} style={{ minHeight: 'var(--hit-area-standard)', padding: '0 var(--space-2)', background: 'var(--panel)', border: '1px solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', cursor: 'pointer' }}>
          {KINDS.map(kind => (
            <option key={kind} value={kind}>{kind}</option>
          ))}
        </select>
        <button className={active ? 'quil-accent-text' : undefined} style={{ padding: 'var(--space-1)', background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', cursor: 'pointer' }} onClick={() => onRemove(element.id)}>✕</button>
      </div>
    </div>
  )
}

export function BlueprintEditor({ elements, onChange, onApprove }: BlueprintEditorProps): React.ReactElement {
  const [activeElementId, setActiveElementId] = React.useState<string | null>(null)

  const handleMoveUp = (id: string) => {
    const idx = elements.findIndex((e) => e.id === id)
    if (idx === undefined || idx <= 0) return
    const newElements = [...elements]
    ;[newElements[idx - 1]!, newElements[idx]!] = [newElements[idx]!, newElements[idx - 1]!]
    onChange(newElements)
  }

  const handleMoveDown = (id: string) => {
    const idx = elements.findIndex((e) => e.id === id)
    if (idx === undefined || idx < 0 || idx >= elements.length - 1) return
    const newElements = [...elements]
    ;[newElements[idx]!, newElements[idx + 1]!] = [newElements[idx + 1]!, newElements[idx]!]
    onChange(newElements)
  }

  const handleChangeKind = (id: string, kind: string) => {
    const newElements = elements.map(el => el.id === id ? { ...el, kind } : el)
    onChange(newElements)
  }

  const handleRemoveElement = (id: string) => {
    const newElements = elements.filter(e => e.id !== id)
    onChange(newElements)
  }

  return (
    <div style={{ padding: 'var(--space-4)' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {elements.map(el => (
          <BlueprintElementRow
            key={el.id}
            element={el}
            active={activeElementId === el.id}
            onSelect={(id) => setActiveElementId(id)}
            onChangeKind={handleChangeKind}
            onMoveUp={handleMoveUp}
            onMoveDown={handleMoveDown}
            onRemove={handleRemoveElement}
          />
        ))}
      </div>
      {onApprove && <div style={{ marginTop: 'var(--space-4)', display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="accent" onClick={onApprove}>Approve blueprint</Button>
      </div>}
    </div>
  )
}
