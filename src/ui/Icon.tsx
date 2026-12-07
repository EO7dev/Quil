// src/ui/Icon.tsx
// Typed icon wrapper (FND-ICON, Phase 2). The ONLY way to render an icon in
// chrome: a typed map of the approved Lucide names (workspace brief icon
// table, 2026-12-05). Unknown names fail typecheck; banned "magic AI" glyphs
// (Sparkles, Wand, Wand2, Zap, Stars) are absent from the map entirely.
// Lucide React exclusively — never a hand-drawn SVG (FeatherPen.tsx is a
// decorative asset, reported in Phase 2, not used here).
//
// Sizing: 16px standard, 14px dense rows (--icon-size token, TOK-056).
// Stroke: 1.75 outline, 2 for selected/active states only.
// S6: an icon labels an action or marks a status — pass aria-hidden only for
// decorative repeats of visible text; the wrapper defaults to aria-hidden and
// callers add an accessible name at the control level.
import * as React from 'react'
import {
  FileText,
  Layers,
  ListChecks,
  LayoutGrid,
  MousePointer2,
  GitCompare,
  Eye,
  EyeOff,
  Undo2,
  Redo2,
  Check,
  LoaderCircle,
  CircleDot,
  CircleAlert,
  TriangleAlert,
  Plus,
  Trash2,
  MoreHorizontal,
  Search,
  ChevronRight,
  ChevronDown,
  GripVertical,
  Hand,
  ZoomIn,
  ZoomOut,
  Maximize2,
  X,
  RefreshCcw,
  Lock,
  Settings,
  ArrowRight,
  PanelLeft,
  PanelRight,
  Command,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

// Semantic name → Lucide component. These keys are the only legal `name`
// values; everything else is a compile-time error (tests/ui/icon-types.neg.tsx).
const APPROVED_ICONS = {
  pages: FileText,
  layers: Layers,
  rules: ListChecks,
  blueprint: LayoutGrid,
  design: MousePointer2,
  review: GitCompare,
  preview: Eye,
  previewOff: EyeOff,
  undo: Undo2,
  redo: Redo2,
  check: Check,
  loading: LoaderCircle,
  saved: Check,
  saving: LoaderCircle,
  unsaved: CircleDot,
  error: CircleAlert,
  warning: TriangleAlert,
  add: Plus,
  delete: Trash2,
  more: MoreHorizontal,
  search: Search,
  expand: ChevronDown,
  collapse: ChevronRight,
  drag: GripVertical,
  pan: Hand,
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
  fit: Maximize2,
  close: X,
  retry: RefreshCcw,
  lock: Lock,
  settings: Settings,
  next: ArrowRight,
  dockLeft: PanelLeft,
  dockRight: PanelRight,
  palette: Command,
} as const satisfies Record<string, LucideIcon>

export type IconName = keyof typeof APPROVED_ICONS

export const APPROVED_ICON_NAMES = Object.keys(APPROVED_ICONS) as IconName[]

// Names that must never enter the map (banned "magic AI" glyphs) — asserted at
// runtime by the state-matrix test so a future rename cannot reintroduce them.
const BANNED_LUCIDE_NAMES = ['Sparkles', 'Wand', 'Wand2', 'Zap', 'Stars']

export interface IconProps {
  name: IconName
  /** 14px dense-row size (default 16px) */
  dense?: boolean
  /** stroke 2 for selected/active states (default 1.75 outline) */
  selected?: boolean
  size?: number
  className?: string
  style?: React.CSSProperties
  'aria-hidden'?: boolean | 'true' | 'false'
  'data-testid'?: string
}

export function Icon({
  name,
  dense = false,
  selected = false,
  size,
  className,
  style,
  ...rest
}: IconProps): React.ReactElement {
  const Component = APPROVED_ICONS[name]
  return (
    <Component
      className={className}
      size={size ?? (dense ? 14 : 16)}
      strokeWidth={selected ? 2 : 1.75}
      aria-hidden={rest['aria-hidden'] ?? true}
      data-testid={rest['data-testid'] ?? `icon-${name}`}
      focusable="false"
      style={style}
    />
  )
}

// Exported for tests: the approved set and the banned-name guard.
export { APPROVED_ICONS, BANNED_LUCIDE_NAMES }
