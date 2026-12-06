// src/app/keymap.ts
// Single source of truth for every keyboard binding (IMP-023). The committed
// table in docs/KEYMAP.md is generated from this list and a test fails the
// build if the two drift or if two entries share a key (conflict gate).
//
// Data only — no store or React imports here. Shortcut display strings use
// the Mac-style glyphs per platform convention; matching is by e.key.

export interface KeymapEntry {
  /** Stable id, referenced by tests and the palette. */
  id: string
  /** Display keys, e.g. '⌘K' or 'Shift+Z'. */
  keys: string
  /** e.key value matched against (lowercased for letters). */
  key: string
  /** Modifier requirements. */
  meta?: boolean
  shift?: boolean
  /** Where the binding applies; editable fields are always exempt. */
  context: 'global' | 'canvas'
  /** What the binding runs — a real command or navigation (S4/DEC-005). */
  runs: string
}

export const KEYMAP: KeymapEntry[] = [
  { id: 'palette', keys: '⌘K', key: 'k', meta: true, context: 'global', runs: 'Command palette (open/close)' },
  { id: 'select-tool', keys: 'V', key: 'v', context: 'global', runs: 'Select tool (clears ephemeral state)' },
  { id: 'hand-tool', keys: 'H', key: 'h', context: 'global', runs: 'Hand tool' },
  { id: 'insert-text', keys: '/', key: '/', context: 'global', runs: 'Insert text element' },
  { id: 'undo', keys: 'Z', key: 'z', context: 'global', runs: 'Undo (one step)' },
  { id: 'redo', keys: 'Shift+Z', key: 'z', shift: true, context: 'global', runs: 'Redo (one step)' },
  { id: 'pan-hold', keys: 'Space (hold)', key: ' ', context: 'canvas', runs: 'Temporary pan while held' },
  { id: 'escape', keys: 'Esc', key: 'Escape', context: 'global', runs: 'Cancel ephemeral state → deselect → close overlay' },
  { id: 'delete', keys: 'Delete', key: 'Delete', context: 'canvas', runs: 'Delete selected element (confirm when it has children or approved rules)' },
]

/** Match a keyboard event against the keymap. */
export function matchKeymap(e: { key: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean }): KeymapEntry | null {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key
  for (const entry of KEYMAP) {
    if (entry.key !== key) continue
    if (entry.meta && !(e.metaKey || e.ctrlKey)) continue
    if (!entry.meta && (e.metaKey || e.ctrlKey)) continue
    if (entry.shift && !e.shiftKey) continue
    if (entry.key === 'z' && !entry.shift && e.shiftKey) continue
    return entry
  }
  return null
}
