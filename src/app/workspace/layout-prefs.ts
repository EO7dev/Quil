// src/app/workspace/layout-prefs.ts
// Workspace layout preferences (DEC-011, APPROVED 2026-12-04): panel widths
// persist in browser localStorage under the namespaced key `quil.layout`,
// kept separate from project data. The stored shape is exactly
// { left: number, right: number } — no secrets, no project state, nothing
// else ever lands here. Garbage falls back to the 1440×900 reference values.
export const LAYOUT_STORAGE_KEY = 'quil.layout'

export const LEFT_MIN = 240
export const LEFT_MAX = 360
export const RIGHT_MIN = 280
export const RIGHT_MAX = 400

/** Reference composition (WORKSPACE_SPEC §2): 272px left, 332px right. */
export const DEFAULT_LAYOUT = { left: 272, right: 332 } as const

const clamp = (v: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, v))

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v)
}

export interface WorkspaceLayout {
  left: number
  right: number
}

/** Read persisted widths; anything unexpected returns the reference defaults. */
export function loadLayout(): WorkspaceLayout {
  try {
    const raw = window.localStorage.getItem(LAYOUT_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_LAYOUT }
    const parsed: unknown = JSON.parse(raw)
    if (
      parsed !== null &&
      typeof parsed === 'object' &&
      Object.keys(parsed as Record<string, unknown>).every((k) => k === 'left' || k === 'right')
    ) {
      const obj = parsed as Record<string, unknown>
      if (isFiniteNumber(obj.left) && isFiniteNumber(obj.right)) {
        return {
          left: clamp(obj.left, LEFT_MIN, LEFT_MAX),
          right: clamp(obj.right, RIGHT_MIN, RIGHT_MAX),
        }
      }
    }
    return { ...DEFAULT_LAYOUT }
  } catch {
    return { ...DEFAULT_LAYOUT }
  }
}

/** Persist widths (debounced by the caller — resize streams call this often). */
export function saveLayout(layout: { left: number; right: number }): void {
  try {
    window.localStorage.setItem(
      LAYOUT_STORAGE_KEY,
      JSON.stringify({
        left: clamp(Math.round(layout.left), LEFT_MIN, LEFT_MAX),
        right: clamp(Math.round(layout.right), RIGHT_MIN, RIGHT_MAX),
      })
    )
  } catch {
    // localStorage unavailable (private mode, quota) — layout simply
    // does not persist; never throws onto the interaction path.
  }
}

/** Coalesce a stream of resize events into one storage write per burst. */
export function makeLayoutSaver(): (layout: { left: number; right: number }) => void {
  const DEBOUNCE_MS = 150 // below any human-perceivable save latency
  let timer: ReturnType<typeof setTimeout> | null = null
  let pending: { left: number; right: number } | null = null
  return (layout) => {
    pending = layout
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = null
      if (pending) saveLayout(pending)
      pending = null
    }, DEBOUNCE_MS)
  }
}
