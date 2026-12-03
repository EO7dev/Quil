# Quil Raw Surface Report

Extracted from repository `.`. All source files under `src/` were read and verified against source. This report lists renderable/layout-affecting source structures only — no design semantics are assigned.

Deterministic IDs are prefixed per area so later stages can reference them:
- `PRM` = ui primitives
- `WSL` = workspace shell/layout
- `WSP` = workspace panels
- `INT` = intake-flow
- `PAG` = pages
- `CR` = app core (router/store/index)

Source read status: every file under `src/app/`, `src/pages/`, `src/ui/primitives/`, `src/router.tsx`, `src/app/index.tsx` was read in full. `src/core/` and `src/modules/` are non-UI (command bus, resolution, persistence) and are referenced only where they cross component boundaries (store subscriptions, commands dispatched, async providers).

---

## 0. TOKENS — src/ui/tokens.css

**File:** `src/ui/tokens.css`

No JSX. Defines CSS custom properties consumed by every component below.

Token categories present:
- Fonts: `--font-grotesk`, `--font-mono`
- Type scale: `--type-display` (2.5rem), `--type-display-lh` (2.75rem), `--type-title` (1.375rem), `--type-title-lh` (1.75rem), `--type-body` (0.9375rem), `--type-body-lh` (1.375rem), `--type-control` (0.8125rem), `--type-control-lh` (1.125rem), `--type-label` (0.6875rem), `--type-label-lh` (1rem), `--type-data` (0.75rem), `--type-data-lh` (1.125rem)
- Weights/tracking: `--weight-display` (600), `--weight-title` (600), `--weight-body` (450), `--weight-control` (600), `--weight-label` (500), `--tracking-label` (0.06em)
- Backgrounds: `--bg` (#010007), `--surface-1` (#010c0d), `--surface-2` (#021416), `--surface-3` (#0A0E12), `--canvas-bg` (#010007)
- Borders: `--line` (#1A1F28), `--wire` (#6B665C), `--border-1` (1px), `--border-3` (3px)
- Shadows: `--shadow-1` (0 1px 3px rgba(0,0,0,0.45)), `--shadow-2` (0 4px 16px rgba(0,0,0,0.55))
- Popover: `--popover-min` (160px)
- Text intensity: `--text` (#ECEBF3), `--text-2` (0.90), `--text-3` (0.70), `--text-4` (0.50) rgba over #010007
- Accent: `--accent` (#06282F), `--accent-hover` (#09343D), `--accent-text` (#ECEBF3), `--accent-subtle` (rgba(6,40,47,0.10))
- Status: `--ok` (#236C3F), `--warn` (#BF7822), `--danger` (#9A1616)
- Radii: `--radius-control` (4px), `--radius-panel` (6px), `--radius-lg` (10px)
- Spacing: `--space-1` (4px) .. `--space-6` (32px). No `--space-0-5`, no `--space-8`.
- Easing/duration: `--ease-out`, `--ease-in-out`, `--duration-fast` (120ms), `--duration-normal` (180ms), `--duration-slow` (220ms)
- Focus: `--focus-width` (2px), `--focus-offset` (2px)
- Targets: `--target-min` (44px), `--target-icon` (40px)
- Overlay: `--overlay` (rgba(0,0,0,0.85)), `--backdrop` (rgba(0,0,0,0.6))
- Top bar: `--topbar-height` (48px)
- Toast: `--toast-bg` (#010c0d)

Media queries in tokens.css:
- `@media (prefers-color-scheme: light)` — light-theme overrides
- `@media (prefers-reduced-motion: reduce)` — zeroes durations

**Token-contract violations observed (non-token hardcoded values used instead of vars):** catalogued per component below. Notably `--space-0-5` and `--accent-ink` are referenced in `ToggleGroup.tsx` but are NOT defined in tokens.css; `--space-8` referenced in `Landing.tsx` is not defined in tokens.css.

---

## AREA: UI PRIMITIVES (src/ui/primitives/)

### PRM-01 Button — src/ui/primitives/Button.tsx

**Export:** `Button` (default variant `accent`), `ButtonVariant` type.

**Prop signature:** `ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'accent'|'solid'|'quiet'|'ghost'; isDisabled?: boolean; isPressed?: boolean; className?: string; children?: React.ReactNode; style?: React.CSSProperties }` (note: no `style` field declared in interface but destructured and spread into inline style)

**Rendered tree:**
- `<button type="button" disabled={isDisabled} aria-disabled={isDisabled} className={className} style={...} {...props}>{children}</button>` (container, has children)

**Inline styles:** display inline-flex, alignItems center, justifyContent center, gap var(--space-2), minHeight/Width var(--target-min), padding `0 var(--space-3)`, background (variant: var(--accent)|var(--surface-2)|transparent), color (variant: var(--accent-text)|var(--text)|var(--text-2)), border (quiet/ghost: none; else `1px solid var(--line)`), borderRadius var(--radius-control), fontFamily var(--font-grotesk), fontSize var(--type-control), lineHeight var(--type-control-lh), fontWeight var(--weight-control), cursor (disabled: not-allowed; else pointer), outline none, transition `transform var(--duration-fast) var(--ease-out)`, ...style spread last.

**Hardcoded non-token values:** none (all colour/font/size via vars).

**Event handlers:** none internal (passes through `...props`).

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** none (aria-disabled only).

---

### PRM-02 Card — src/ui/primitives/Card.tsx

**Export:** `Card`.

**Prop signature:** `CardProps extends React.HTMLAttributes<HTMLDivElement> & { padded?: boolean; level?: 1|2|3 }`

**Rendered tree:**
- `<div className={className} style={...} {...props}>{children}</div>` (container)

**Inline styles:** display flex, flexDirection column, borderRadius var(--radius-panel), background (level 1: var(--surface-1); 2: var(--surface-2); 3: var(--surface-3)), border `var(--border-1) solid var(--line)`, padding (`var(--space-4)` if padded else undefined).

**Hardcoded non-token values:** none.

**Event handlers:** none.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-03 Chip — src/ui/primitives/Chip.tsx

**Export:** `Chip`.

**Prop signature:** `ChipProps extends React.HTMLAttributes<HTMLSpanElement> & { variant?: 'default'|'accent'|'ok'|'warn'|'danger'; className?: string; children?: React.ReactNode; style? }`

**Rendered tree:**
- `<span className={className} style={...} {...props}>{children}</span>` (container)

**Inline styles:** display inline-flex, alignItems center, padding `0 var(--space-2)`, minHeight var(--target-min), borderRadius var(--radius-control), background (variant: accent/ok/warn/danger/surface-2), color (accent variants: var(--accent-text); default: var(--text-2)), fontSize var(--type-label), fontFamily var(--font-grotesk), fontWeight var(--weight-label), letterSpacing var(--tracking-label), textTransform uppercase.

**Hardcoded non-token values:** none (all colours via vars).

**Event handlers:** none.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-04 ToggleGroup — src/ui/primitives/ToggleGroup.tsx

**Export:** `ToggleGroup`, `SegmentItem` type.

**Prop signature:** `ToggleGroupProps { items: SegmentItem[]; value: string; onChange: (value: string) => void; isDisabled?: boolean; className?: string }`

**Rendered tree:**
- `<div role="radiogroup" aria-label="Scope" className={className} style={...}>{items.map(...)}</div>` (container)
  - `<button key={item.value} role="radio" aria-checked={isActive} type="button" onClick={() => onChange(item.value)} disabled={isDisabled} style={...}>{item.label}</button>` × N (container, list-rendered)

**Inline styles (wrapper):** display inline-flex, border `1px solid var(--line)`, borderRadius var(--radius-control), background var(--surface-1), padding `var(--space-0-5)` — **--space-0-5 is NOT defined in tokens.css** (token contract violation: undefined token).

**Inline styles (button):** flex 1, padding `var(--space-1) var(--space-3)`, border none, borderRadius var(--radius-control), background (isActive ? var(--accent) : transparent), color (isActive ? var(--accent-ink) : var(--text-2)) — **--accent-ink is NOT defined in tokens.css** (violation), fontFamily var(--font-grotesk), fontSize var(--type-control), fontWeight var(--weight-control), cursor (disabled: not-allowed; else pointer).

**Hardcoded non-token values:** none (colours via vars; padding references undefined token).

**Event handlers:** `onClick={() => onChange(item.value)}` on each segment button.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** `items.map((item) => ... key={item.value})`.

**data-testid/ARIA:** role="radiogroup", aria-label="Scope", role="radio", aria-checked={isActive}.

---

### PRM-05 Select — src/ui/primitives/Select.tsx

**Export:** `Select<T>`.

**Prop signature:** `SelectProps<T = string> { value: T; onChange: (value: T) => void; options: Array<{value: T; label: string}>; isDisabled?: boolean; className?: string }`

**Rendered tree:**
- `<select className={className} value={value} onChange={(e) => onChange(e.target.value as T)} disabled={isDisabled} style={...}>{options.map(...)}</select>` (container)
  - `<option key={String(o.value)} value={String(o.value)}>{o.label}</option>` × N

**Inline styles:** minHeight var(--target-min), padding `0 var(--space-3)`, borderRadius var(--radius-control), border `1px solid var(--line)`, background var(--surface-1), color var(--text), fontFamily var(--font-grotesk), fontSize var(--type-control), outline none, cursor (disabled: not-allowed; else pointer).

**Hardcoded non-token values:** none.

**Event handlers:** `onChange` on `<select>`.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** `options.map((o) => ... key={String(o.value)})`.

**data-testid/ARIA:** none.

---

### PRM-06 Switch — src/ui/primitives/Switch.tsx

**Export:** `Switch`.

**Prop signature:** `SwitchProps { checked?: boolean; onChange?: (checked: boolean) => void; isDisabled?: boolean; className?: string }`

**Rendered tree:**
- `<label className={className} style={...} {...props}>` (container)
  - `<input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange?.(e.target.checked)} disabled={isDisabled} style={{width:0, height:0, appearance:'none', position:'absolute'}} />` (self-closing)
  - `<span style={...}>` (container, track)
    - `<span style={...} />` (self-closing, thumb)

**Inline styles (label):** display inline-flex, alignItems center, gap var(--space-2), cursor (disabled: not-allowed; else pointer), ...props spread.

**Inline styles (track):** width **36**, height **20**, background (checked ? var(--accent) : var(--line)), borderRadius **20**, transition background-color var(--duration-fast) var(--ease-out), position relative. All pixel values hardcoded, not from tokens.

**Inline styles (thumb):** position absolute, top **2**, left (checked ? **16** : **2**), width **16**, height **16**, background var(--text), borderRadius **50%**, transition transform/left var(--duration-fast) var(--ease-out). All pixel values hardcoded.

**Hardcoded non-token values:** 36, 20, 20, 2, 16, 16 — hardcoded pixel geometry not derived from tokens. Colours use vars (var(--accent), var(--line), var(--text)).

**Event handlers:** `onChange={(e) => onChange?.(e.target.checked)}` on `<input>`.

**Store subscriptions:** none.

**Conditional rendering:** none (ternary used inline for left/background).

**List rendering:** none.

**data-testid/ARIA:** role="switch".

---

### PRM-07 Tabs — src/ui/primitives/Tabs.tsx

**Export:** `Tabs`, `TabsList`, `TabsTrigger`, `TabsContent`.

**Prop signatures:**
- `TabsProps extends React.HTMLAttributes<HTMLDivElement> & { value: string; onValueChange: (value: string) => void; children: React.ReactNode }`
- `TabsListProps = React.HTMLAttributes<HTMLDivElement>`
- `TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> & { value: string; children: React.ReactNode }`
- `TabsContentProps extends React.HTMLAttributes<HTMLDivElement> & { value: string; children: React.ReactNode }`

**Rendered tree:**
- `<TabsContext.Provider value={{value, onValueChange}}><div className={className}>{children}</div></TabsContext.Provider>` (Tabs, container)
- `<div className={className} style={{display:flex, borderBottom:`1px solid var(--line)`, gap:var(--space-1), paddingBottom:var(--space-1)}}>{children}</div>` (TabsList, container)
- `<button onClick={() => context.onValueChange(value)} className={className} style={...}>{children}</button>` (TabsTrigger, container)
- `<div className={className} style={{paddingTop: var(--space-3), display: value === context.value ? 'block' : 'none'}}>{children}</div>` (TabsContent, container, conditional display via CSS)

**Inline styles (trigger):** padding `var(--space-2) var(--space-3)`, background (isActive ? var(--accent) : transparent), color (isActive ? var(--accent-text) : var(--text-2)), border none, borderBottom (isActive ? `var(--border-3) solid var(--accent)` : none), fontFamily var(--font-grotesk), fontSize var(--type-control), fontWeight var(--weight-control), letterSpacing var(--tracking-label), textTransform uppercase, cursor pointer, ...props spread last.

**Hardcoded non-token values:** none.

**Event handlers:** `onClick={() => context.onValueChange(value)}` on each trigger.

**Store subscriptions:** none (uses React context, not the Quil store).

**Conditional rendering:** `TabsContent` uses `display: value === context.value ? 'block' : 'none'`.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-08 Popover — src/ui/primitives/Popover.tsx

**Export:** `Popover`.

**Prop signature:** `PopoverProps { open: boolean; onOpenChange: (open: boolean) => void; children: React.ReactNode; content: React.ReactNode }`

**Rendered tree:**
- `<div ref={setTriggerRef} style={{position:'relative', display:'inline-block'}}>{children}{open && <div ref={setContentRef} style={{position:'absolute', ...}}>{content}</div>}</div>` (container; overlay conditionally rendered inline, NOT a portal)

**Inline styles (overlay):** position absolute, background var(--surface-1), border `1px solid var(--line)`, borderRadius var(--radius-panel), boxShadow var(--shadow-2), zIndex 50, minWidth var(--popover-min), padding var(--space-2).

**Positioning logic (useEffect):** computes x/y from triggerRect/viewport; `y = triggerRect.bottom + 6`; if no room below: `y = triggerRect.top - contentRect.height - 6`; clamp `x < 8` → `x = 8`; `x + width > viewportWidth` → `x = viewportWidth - width - 8`. Hardcoded offsets 6, 8. Uses `window.innerWidth`, `window.innerHeight`.

**Hardcoded non-token values:** 6, 8 (px offsets in positioning math); zIndex 50.

**Event handlers:** none (positioning via useEffect; no click-away close; Esc mentioned in comment but not implemented).

**Store subscriptions:** none.

**Conditional rendering:** `{open && <div ...>{content}</div>}`.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-09 Tooltip — src/ui/primitives/Tooltip.tsx

**Export:** `Tooltip`.

**Prop signature:** `TooltipProps { children: React.ReactNode; content: string; open?: boolean }`

**Rendered tree:**
- `<div ref={triggerRef} style={{display:'inline-flex', position:'relative'}} onMouseEnter={showTooltip} onMouseLeave={hideTooltip}>{children}{isOpen && show && <div ref={tooltipRef} style={{position:'absolute', left:x, top:y, ...}}>{content}</div>}</div>` (container; tooltip conditionally rendered inline, NOT a portal)

**Inline styles (tooltip):** position absolute, left x, top y, background var(--surface-3), color var(--text), border `1px solid var(--line)`, borderRadius var(--radius-control), padding `var(--space-1) var(--space-2)`, fontSize var(--type-data), fontFamily var(--font-grotesk), fontWeight var(--weight-control), whiteSpace nowrap, zIndex 50, pointerEvents none.

**Hardcoded non-token values:** setTimeout delay **150ms** (tokens define --duration-fast 120ms); positioning offsets 8 (viewport clamp); zIndex 50.

**Event handlers:** `onMouseEnter={showTooltip}`, `onMouseLeave={hideTooltip}` on wrapper div.

**Store subscriptions:** none (local useState/useRef/useEffect).

**Conditional rendering:** `{isOpen && show && <div ...>}`.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-10 Input — src/ui/primitives/Input.tsx

**Export:** `Input`.

**Prop signature:** `InputProps extends React.InputHTMLAttributes<HTMLInputElement> & { maxLength?: number; error?: string; className?: string }`

**Rendered tree:**
- `<div className={className} style={{display:flex, flexDirection:column, gap:var(--space-1)}}>` (container)
  - `<input type="text" maxLength={maxLength} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="none" style={...} {...props} />` (self-closing)
  - `{error && <span style={{fontSize: var(--type-data), color: var(--danger)}}>{error}</span>}` (conditional)

**Inline styles (input):** minHeight var(--target-min), padding `0 var(--space-3)`, borderRadius var(--radius-control), border `1px solid ${error ? var(--danger) : var(--line)}`, background var(--surface-1), color var(--text), fontFamily var(--font-grotesk), fontSize var(--type-base) (**--type-base is NOT in tokens.css; tokens define --type-body**), outline none.

**Hardcoded non-token values:** none (fontSize references undefined `--type-base` — token contract violation via undefined token).

**Event handlers:** none internal (spreads `...props`, so onChange etc. come from caller). maxLength default 256.

**Store subscriptions:** none.

**Conditional rendering:** `{error && <span>...</span>}`.

**List rendering:** none.

**data-testid/ARIA:** none (error span has no role).

---

### PRM-11 Textarea — src/ui/primitives/Textarea.tsx

**Export:** `Textarea`.

**Prop signature:** `TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> & { maxLength?: number; error?: string; rows?: number; className?: string }`

**Rendered tree:**
- `<div className={className} style={{display:flex, flexDirection:column, gap:var(--space-1)}}>` (container)
  - `<textarea maxLength={maxLength} rows={rows} autoComplete="off" autoCorrect="off" spellCheck={false} autoCapitalize="none" style={...} {...props} />` (self-closing)
  - `{error && <span style={{fontSize: var(--type-data), color: var(--danger)}}>{error}</span>}` (conditional)

**Inline styles:** minHeight var(--target-min), padding var(--space-3), borderRadius var(--radius-control), border `1px solid ${error ? var(--danger) : var(--line)}`, background var(--surface-1), color var(--text), fontFamily var(--font-grotesk), fontSize var(--type-body), resize vertical, outline none.

**Hardcoded non-token values:** none.

**Event handlers:** none internal (spreads `...props`). maxLength default 4096, rows default 4.

**Store subscriptions:** none.

**Conditional rendering:** `{error && <span>...</span>}`.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-12 ScrollArea — src/ui/primitives/ScrollArea.tsx

**Export:** `ScrollArea`.

**Prop signature:** `ScrollAreaProps = React.HTMLAttributes<HTMLDivElement>`

**Rendered tree:**
- `<div className={className} style={{overflowY:'auto', scrollbarWidth:'thin', scrollbarColor:'var(--line) var(--surface-1)', ...props}}>{children}</div>` (container)

**Inline styles:** overflowY auto, scrollbarWidth thin, scrollbarColor var(--line) var(--surface-1).

**Hardcoded non-token values:** none.

**Event handlers:** none.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-13 Separator — src/ui/primitives/Separator.tsx

**Export:** `Separator`.

**Prop signature:** `SeparatorProps extends React.HTMLAttributes<HTMLDivElement> & { orientation?: 'horizontal'|'vertical'; className?: string }`

**Rendered tree:**
- `<div className={className} style={...} {...props} />` (self-closing)

**Inline styles:** display (horizontal ? 'block' : 'inline-block'), width (horizontal ? '100%' : var(--border-1)), height (horizontal ? var(--border-1) : '100%'), background var(--line).

**Hardcoded non-token values:** none.

**Event handlers:** none.

**Store subscriptions:** none.

**Conditional rendering:** none (ternary used inline for orientation styles).

**List rendering:** none.

**data-testid/ARIA:** none.

---

### PRM-14 Collapsible — src/ui/primitives/Collapsible.tsx

**Export:** `Collapsible`.

**Prop signature:** `CollapsibleProps extends React.HTMLAttributes<HTMLDivElement> & { defaultOpen?: boolean; children: React.ReactNode; className?: string }`

**Rendered tree:**
- `<div className={className} style={{...props}}>` (container)
  - `<button onClick={() => setOpen((o) => !o)} aria-expanded={open} style={...}>{children}<span style={{fontSize: var(--type-data)}}>{open ? '▴' : '▾'}</span></button>` (container)
  - `{open && <div style={{marginTop: var(--space-2), borderTop: `var(--border-1) solid var(--line)`, paddingTop: var(--space-2)}}>{React.Children.toArray(children).slice(1)}</div>}` (conditional content)

**Inline styles (button):** display flex, alignItems center, gap var(--space-1), background transparent, border none, color var(--text-2), cursor pointer, fontFamily var(--font-grotesk), fontSize var(--type-control), fontWeight var(--weight-control), textTransform uppercase, letterSpacing var(--tracking-label), padding `var(--space-1) var(--space-3)`, borderRadius var(--radius-control).

**Hardcoded non-token values:** none (chevron uses unicode chars ▴/▾).

**Event handlers:** `onClick={() => setOpen((o) => !o)}` on header button.

**Store subscriptions:** none (local useState).

**Conditional rendering:** `{open && <div>...}</div>`, `{open ? '▴' : '▾'}`.

**List rendering:** none.

**data-testid/ARIA:** aria-expanded={open}.

---

### PRM-15 FeatherPen — src/ui/primitives/FeatherPen.tsx

**Export:** `FeatherPen`.

**Prop signature:** `FeatherPenProps { size?: number; className?: string; style?: React.CSSProperties }`

**Rendered tree:**
- `<svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} fill="none" xmlns="..." aria-hidden="true" data-testid="feather-pen" className={className} style={style}>` (container)
  - 6 `<path>` elements (feather body strokes, stroke var(--text), strokeWidth size*0.05 or size*0.04)
  - 1 `<path>` (nib, stroke var(--accent), strokeWidth size*0.06)
  - 1 `<circle cx={cx} cy={size*0.97} r={size*0.04} fill="var(--accent)" />` (nib dot)

**Inline styles:** none on SVG (size via width/height props); strokes use `var(--text)` and `var(--accent)`.

**Hardcoded non-token values:** none (colours via vars; geometry computed from size prop).

**Event handlers:** none.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** data-testid="feather-pen", aria-hidden="true".

---

### Primitives index — src/ui/primitives/index.ts

Re-exports Button, ButtonVariant, Card, Chip, Input, Textarea, ToggleGroup, Switch, Select, Tabs/TabsList/TabsTrigger/TabsContent, ScrollArea, Separator, Collapsible, Popover, Tooltip, FeatherPen.

---

## AREA: APP CORE (src/)

### CR-01 index.tsx — src/app/index.tsx

**Export:** none (entry point).

**Rendered tree:**
- `<React.StrictMode><Router /></React.StrictMode>` mounted into `#root` via `createRoot(rootEl).render(...)`.

**Imports:** fonts (@fontsource bricolage-grotesque 400-800, martian-mono 300-700), `../ui/tokens.css`, `../ui/base.css`, `../router`.

**Side effects:** imports tokens.css so `var(--*)` resolve before render.

**Store subscriptions:** none.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### CR-02 router.tsx — src/router.tsx

**Export:** `Router`.

**Prop signature:** none.

**Rendered tree:**
- `<BrowserRouter><Routes>` (container)
  - `<Route path="/" element={<Landing />} />`
  - `<Route path="/projects" element={<Projects />} />`
  - `<Route path="/p/:projectId" element={<Workspace />} />`
  - `<Route path="/settings" element={<Settings />} />`
  - `<Route path="/new" element={<IntakeFlow />} />`
  - `<Route path="*" element={<Navigate to="/" replace />} />`
- `</Routes></BrowserRouter>`

**Store subscriptions:** none.

**Conditional rendering:** none (route matching handled by react-router).

**List rendering:** none.

**data-testid/ARIA:** none.

---

### CR-03 store.ts — src/app/store.ts

**Export:** `QuilStore` class.

Not a component. Responsibilities:
- `init()` — async: `projectRepository.init()`, `ensureLeader(projectId)`, `load(projectId)` or `writeSnapshot(...)`.
- `getState()` / `getSnapshot()` — returns ProjectState.
- `subscribe(callback)` — listener set; returns unsubscribe.
- `dispatch(command)` — runs `applyCommand`, pushes to pendingOps, schedules flush (300ms debounce), mutates `this.state`, calls listeners. Returns ApplyResult.
- `isLeader()`, `getSaveStatus()`, `onSaveStatus(listener)`.
- `getElement(id)`.

**Async boundaries:** `init()` awaits repository calls; `flush()` awaits `appendOps` with try/catch (re-queues on failure).

**Store subscriptions:** none internal (it IS the store).

**Conditional rendering:** N/A.

**List rendering:** N/A.

**data-testid/ARIA:** N/A.

---

## AREA: WORKSPACE SHELL & LAYOUT (src/app/workspace/)

### WSL-01 Shell — src/app/workspace/Shell.tsx

**Export:** `Shell({ projectId }: { projectId: ProjectId })`.

**Prop signature:** `{ projectId: ProjectId }`

**Rendered tree:**
- `<div style={{display:flex, flexDirection:column, height:'100vh', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk), margin: 0}}>` (root container)
  - `<TopBar store={store} />` (component child)
  - `<Group orientation="horizontal" style={{height:'100%', overflow:'hidden', paddingTop: 48}}>` (react-resizable-panels Group)
    - `<Panel id="ai-panel" minSize={320} maxSize={360} defaultSize={340} style={{background: var(--surface-1), borderRight: var(--border-1) solid var(--line), display:flex, flexDirection:column, overflow:'hidden'}}>` (Panel B)
      - `<AIRail store={store} />`
    - `<Separator style={{width:4, cursor:'ew-resize', background:'transparent', position:'relative'}}>` (resizable splitter)
      - `<div style={{position:'absolute', left:'50%', top:0, bottom:0, width:1, transform:'translateX(-50%)', background: var(--line)}} />`
    - `<Panel id="canvas-panel" minSize={400} style={{display:flex, flexDirection:column, overflow:'hidden'}}>` (Panel E)
      - `<CanvasCol store={store} activePageId={activePageId} onScreenChange={setActivePageId} selectedId={selectedId} onSelect={setSelectedId} />`
    - `<Separator style={{width:4, cursor:'ew-resize', background:'transparent', position:'relative'}}>` (splitter)
      - `<div style={{position:'absolute', left:'50%', top:0, bottom:0, width:1, transform:'translateX(-50%)', background: var(--line)}} />`
    - `<Panel id="design-panel" minSize={300} defaultSize={320} style={{background: var(--surface-1), borderLeft: var(--border-1) solid var(--line), display:flex, flexDirection:column, overflow:'hidden'}}>` (Panel C)
      - `<DesignRail store={store} pageId={activePageId} selectedId={selectedId} onSelect={setSelectedId} />`

**Inline styles (root):** display flex, flexDirection column, height 100vh, background var(--bg), color var(--text), fontFamily var(--font-grotesk), margin 0.

**Hardcoded non-token values:** `paddingTop: 48` (matches --topbar-height 48px but written as raw number, not var); separator `width: 4`, inner div `width: 1`. Panel min/maxSize: 320/360/340/400/300/320 (raw px, passed to react-resizable-panels).

**Event handlers:** none direct (children receive callbacks).

**Store subscriptions:** none direct (creates `QuilStore` via `useState(() => new QuilStore(...))`; passes store down; calls `store.init()` in useEffect; `store.dispatch(...)` in keydown handler).

**Keyboard handler (useEffect, window 'keydown'):** ignores input/textarea targets; reads first page id from state; keys:
- `v`/`V` → `setSelectedId(null)`
- `h`/`H` → `setSelectedId(null)`
- `/` (if pageId) → `store.dispatch({type:'add_element', commandId, baseRev: state.rev, elementId, parentId: first sectionId, kind:'text', props:{text:'Text element'}})`
- `z` → `store.dispatch({type:'undo', commandId})`
- `shift+z` → `store.dispatch({type:'redo', commandId})`

**useEffect:** `void store.init()` on mount.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### WSL-02 CanvasCol — src/app/workspace/CanvasCol.tsx

**Export:** `CanvasCol`, `ScreenCoverage` type.

**Prop signature:** `{ store: QuilStore; activePageId: PageId | null; onScreenChange: (id: PageId | null) => void; selectedId: ElementId | null; onSelect: (id: ElementId | null) => void }`

**Rendered tree:**
- `<div style={{flex:1, minHeight:0, boxSizing:'border-box', display:flex, alignItems:center, flexDirection:column}}>` (container)
  - `<ScreenTabs screens={screens} activeScreenId={activePageId} onScreenChange={(id) => onScreenChange((id as PageId) ?? null)} />`
  - `<ZoomRow zoom={zoom} onZoomChange={setZoom} />`
  - `<CanvasCard store={store} pageId={activePageId} selectedId={selectedId} onSelect={onSelect} zoom={zoom} />`
  - `<ToolStrip store={store} pageId={activePageId} />`

**Store subscriptions:** `const state = useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**useEffect:** keeps activePageId valid: if current not in state.pages, set to first page key.

**Derived data:** `screens = [...state.pages.values()].map((page) => ({id, name, coverage: coverageOf(state, page.id)}))` — `.map` over pages.

**Local state:** `const [zoom, setZoom] = React.useState(100)`.

**Hardcoded non-token values:** none visible.

**Event handlers:** none direct.

**Conditional rendering:** none.

**List rendering:** `screens.map` (computed, passed to ScreenTabs).

**data-testid/ARIA:** none.

---

### WSL-03 CanvasCard — src/app/workspace/CanvasCard.tsx

**Export:** `CanvasCard`.

**Prop signature:** `{ store: QuilStore; pageId: PageId | null; selectedId: ElementId | null; onSelect: (id: ElementId | null) => void; zoom?: number; onGenerate?: () => void }`

**Rendered tree:**
- `<div data-testid="canvas-card" style={{flex:1, minHeight:0, maxWidth:1200, width:'100%', background: var(--canvas-bg), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), overflowY:'auto', margin:'0 auto', position:'relative'}} onClick={() => onSelect(null)}>` (artboard container)
  - **Branch A** `page === undefined`: `<div style={{padding: var(--space-6), display:flex, flexDirection:column, alignItems:center, gap:var(--space-4), minHeight:'100%', justifyContent:center}}><div style={{color: var(--text-3), fontSize: var(--type-body), fontFamily: var(--font-grotesk)}}>No active screen</div></div>`
  - **Branch B** `sections.length === 0`: empty-page skeleton `<div style={{padding: var(--space-6), ... justifyContent:center}}><div style={{width:'80%', minHeight:160, border: `var(--border-1) dashed var(--wire)`, borderRadius: var(--radius-panel), display:flex, flexDirection:column, alignItems:center, justifyContent:center, gap:var(--space-3), color: var(--text-3), fontSize: var(--type-body)}}><span>Empty page — nothing designed yet</span>{onGenerate && <Button variant="accent" onClick={onGenerate} data-testid="canvas-generate">Generate from blueprint</Button>}</div></div>`
  - **Branch C** sections present: `<div style={{transform: `scale(${zoom / 100})`, transformOrigin:'top center', padding: var(--space-6), display:flex, flexDirection:column, gap:var(--space-4)}}>{sections.map((sectionId) => { const section = state.nodes.get(sectionId); if (!section) return null; return <React.Fragment key={sectionId}>{renderElement(section, 0)}</React.Fragment> })}</div>`

**`renderElement(element, depth)` — recursive renderer, switch on element.kind:**

1. `case 'section'`: `<section key={element.id} {...clickProps} style={{...layoutStyle[props.layout ?? 'stack'], gap: spacingCss(props.gap) ?? 'var(--space-4)', padding: spacingCss(props.padding) ?? 'var(--space-6)', background: colourCss(props.bgColor) ?? 'var(--surface-1)', borderRadius: var(--radius-lg), minHeight: 80}}>{element.childIds.map(...renderElement...)}{element.childIds.length === 0 && <div style={{border: `var(--border-1) dashed var(--wire)`, borderRadius: var(--radius-panel), padding: var(--space-5), color: var(--text-3), fontSize: var(--type-body), textAlign:'center'}}>Empty section — add elements or generate from the blueprint</div>}</section>`
2. `case 'heading'`: dynamic tag `Tag = h${level}`; `<Tag key={element.id} {...clickProps} style={{...color: colourCss(props.color) ?? 'var(--text)', margin: 0, fontSize: 'var(--type-display)'}}>{props.text}</Tag>`
3. `case 'text'`: `<p key={element.id} {...clickProps} style={{...color: colourCss(props.color) ?? 'var(--text-2)', margin: 0, fontSize: var(--type-body), lineHeight: ..., textAlign: ...}}>{props.text}</p>`
4. `case 'button'`: `<div key={element.id} {...clickProps} style={{...display:'inline-flex', alignItems:'center', justifyContent:'center', minHeight: var(--target-min), padding: '0 var(--space-4)', background: colourCss(props.bgColor) ?? 'var(--surface-3)', color: colourCss(props.textColor) ?? 'var(--text)', borderRadius: typeof props.radius === 'number' ? props.radius : 'var(--radius-control)', fontSize: var(--type-control), fontWeight: ..., width: 'fit-content'}}>{props.label ?? 'Button'}</div>`
5. `case 'card'`: `<div key={element.id} {...clickProps} style={{...display:flex, flexDirection:'column', gap: ..., padding: ..., background: colourCss(props.bgColor) ?? 'var(--surface-2)', borderRadius: typeof props.radius === 'number' ? props.radius : 'var(--radius-panel)', border: `var(--border-1) solid var(--line)'}}>{element.childIds.map(...)}</div>`
6. `case 'navigation'`: `<nav key={element.id} {...clickProps} style={{...display:flex, gap: var(--space-4), padding: 'var(--space-2) var(--space-4)', background: ..., borderRadius: var(--radius-panel), alignItems:'center'}}>{props.items.map((item, i) => <span key={i} style={{fontSize: var(--type-control), color: var(--text-2)}}>{item.label ?? 'Item'}</span>)}</nav>`
7. `case 'form'`: `<div key={element.id} {...clickProps} style={{...display:flex, flexDirection:'column', gap: var(--space-2), padding: var(--space-4), background: ..., borderRadius: var(--radius-panel), border: `var(--border-1) solid var(--line)'}}>{props.fields.map((field, i) => <div key={i} style={{display:flex, flexDirection:'column', gap:var(--space-1)}}><span style={{fontSize: var(--type-data), color: var(--text-3)}}>{field.label ?? 'Field'}</span><div style={{minHeight: var(--target-icon), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control)}} /></div>)}<div style={{minHeight: var(--target-min), display:flex, alignItems:center, justifyContent:center, background: var(--surface-3), color: var(--text), borderRadius: var(--radius-control), fontSize: var(--type-control)}}>{props.submitLabel ?? 'Submit'}</div></div>`
8. `case 'image'`: `<div key={element.id} {...clickProps} style={{...display:flex, alignItems:center, justifyContent:center, minHeight: 120, background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-panel), color: var(--text-3), fontSize: var(--type-data)}}>{props.alt ?? 'Image'}</div>`
9. `default`: returns null.

**`layoutStyle` record:** stack, centered, split (`gap: var(--space-6)`), grid-2 (`repeat(2, 1fr)`, `gap: var(--space-4)`), grid-3 (`repeat(3, 1fr)`, `gap: var(--space-4)`), list (`gap: var(--space-2)`).

**`clickProps`:** `{onClick: (e) => {e.stopPropagation(); onSelect(element.id)}, style: {outline, cursor: 'pointer'}}` where `outline = selected ? 'var(--focus-width) solid var(--accent)' : 'none'`.

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`; `useMemo(() => createResolverMemo(), [])`; `useEffect(() => { memo.elementCache.clear() }, [state, memo])`.

**Hardcoded non-token values:** `minHeight: 80` (section), `minHeight: 120` (image), `width: '80%'` (empty page), `minHeight: 160` (empty page dash box), `maxWidth: 1200` (artboard), `transform: scale(${zoom / 100})`, `minHeight: var(--target-icon)` (form field placeholder uses token).

**Event handlers:** `onClick={() => onSelect(null)}` on artboard (deselect); `onClick` per element via clickProps (select).

**Conditional rendering:** ternary `page === undefined ? A : sections.length === 0 ? B : C`; `{onGenerate && <Button>}`; `{element.childIds.length === 0 && <div>Empty section</div>}`; switch default returns null; `{!isCollapsed && ...}` in Inspector groups.

**List rendering:** `element.childIds.map(... key={childId})` (section & card); `sections.map((sectionId) => ... key={sectionId})`; `props.items.map((item, i) => <span key={i}>)` (navigation); `props.fields.map((field, i) => <div key={i}>)` (form).

**data-testid/ARIA:** data-testid="canvas-card", data-testid="canvas-generate".

---

### WSL-04 DesignRail — src/app/workspace/DesignRail.tsx

**Export:** `DesignRail({ store, pageId, selectedId, onSelect })`.

**Prop signature:** `{ store: QuilStore; pageId: PageId | null; selectedId: ElementId | null; onSelect: (id: ElementId | null) => void }`

**Rendered tree:**
- `<aside style={{width: 300, minWidth: 300, background: var(--surface-1), borderLeft: `var(--border-1) solid var(--line)`, display:flex, flexDirection:column, overflow:'hidden', minHeight: 0}}>` (container)
  - `<header style={{display:flex, alignItems:center, justifyContent:'space-between', padding: `var(--space-3) var(--space-4)`, borderBottom: `var(--border-1) solid var(--line)`, background: var(--surface-2), minHeight: var(--target-min)}}>`
    - `<button onClick={() => {}} style={{display:flex, alignItems:center, gap: var(--space-1), background:transparent, border:none, color: var(--text), fontSize: var(--type-control), fontFamily: var(--font-grotesk), fontWeight: var(--weight-control), textTransform: uppercase, letterSpacing: var(--tracking-label), cursor: 'pointer'}}><span>Design tree</span></button>`
    - `{pageName && <span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}}>{pageName}</span>}`
  - `<div style={{flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column'}}>`
    - `<div style={{flex: '0 0 40%', minHeight: 0, overflowY: 'auto'}}><LayersPanel store={store} pageId={pageId} selectedId={selectedId} onSelect={onSelect} /></div>`
    - `<div style={{flex: 1, minHeight: 0, overflowY: 'auto'}}>{selectedId ? <Inspector store={store} elementId={selectedId} /> : <div style={{padding: var(--space-4), color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-grotesk), display:flex, flexDirection:column, gap: var(--space-1), height:'100%', minHeight: 0}}><span>No element selected</span><span>Screen: {pageName ?? '—'}</span><span>Click an element on canvas or in the tree</span></div>}</div>`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**Hardcoded non-token values:** `width: 300, minWidth: 300` (rail width, raw px); `flex: '0 0 40%'` (layers share); empty-handler `onClick={() => {}}` on Design tree button.

**Event handlers:** none direct (children receive callbacks).

**Conditional rendering:** `{pageName && <span>...}`; `{selectedId ? <Inspector ... /> : <div>No element selected</div>}`.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### WSL-05 AIRail — src/app/workspace/AIRail.tsx

**Export:** `AIRail({ store })`, `RailTab` type.

**Prop signature:** `{ store: QuilStore }`

**Rendered tree:**
- `<div style={{display:flex, flexDirection:column, height:'100%', minHeight: 0}}>` (container)
  - `<Tabs value={tab} onValueChange={(v) => setTab(v as RailTab)}>`
    - `<TabsList style={{flex: '0 0 auto'}}>`
      - `<TabsTrigger value="generate">Generate</TabsTrigger>`
      - `<TabsTrigger value="spec">Spec</TabsTrigger>`
      - `<TabsTrigger value="decisions">Decisions</TabsTrigger>`
    - `<TabsContent value="generate"><div style={{display:flex, flexDirection:column, height:'100%', minHeight: 0}}><GeneratePanel store={store} pageId={pageId} targetId={targetId} onTargetChange={setTargetId} /></div></TabsContent>`
    - `<TabsContent value="spec"><div style={{display:flex, flexDirection:column, height:'100%', minHeight: 0}}><SpecPanel store={store} pageId={pageId} onPageChange={setPageId} onApproved={() => setTab('generate')} /></div></TabsContent>`
    - `<TabsContent value="decisions"><div style={{display:flex, flexDirection:column, height:'100%', minHeight: 0}}><DecisionList store={store} onSelectElement={(id) => setTargetId(id)} onReviewSpec={() => setTab('spec')} /></div></TabsContent>`
  - `<footer style={{flex: '0 0 auto', display:flex, alignItems:center, gap: var(--space-2), padding: `var(--space-2) var(--space-3)`, borderTop: `var(--border-1) solid var(--line)`, fontSize: var(--type-data), fontFamily: var(--font-mono), color: var(--text-3)}}>`
    - `<span aria-hidden="true" style={{width: 8, height: 8, borderRadius: '50%', background: hasKey ? var(--ok) : var(--line), display: 'inline-block'}} />`
    - `<span>{hasKey ? 'AI key set' : 'No key — offline suggestions'}</span>`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**Local state:** `tab` (default 'spec'), `pageId`, `targetId`.

**useEffect:** keeps pageId valid (defaults to first page key).

**Hardcoded non-token values:** `width: 8, height: 8, borderRadius: '50%'` (key-status dot); `padding: var(--space-2) var(--space-3)` (footer).

**Event handlers:** none direct (tabs onValueChange handled by Tabs primitive; children receive callbacks).

**Conditional rendering:** tab content via Tabs/TabsContent (conditional display); footer dot colour `hasKey ? var(--ok) : var(--line)`.

**List rendering:** none.

**data-testid/ARIA:** aria-hidden="true" on dot; aria-live not present here (in children).

---

### WSL-06 ToolStrip — src/app/workspace/ToolStrip.tsx

**Export:** `ToolStrip({ store, pageId })`.

**Prop signature:** `{ store: QuilStore; pageId: PageId | null }`

**Rendered tree:**
- `<div style={{position: 'relative', width: '100%', display: 'flex', justifyContent: 'center', paddingTop: 5, minHeight: 0}}>` (container)
  - `<div style={{display:flex, gap: var(--space-1), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-panel), boxShadow: var(--shadow-1), padding: var(--space-1), alignItems: 'center'}}>`
    - `{TOOLS.map((tool) => (<button key={tool.id} onClick={() => setActiveTool(tool.id)} data-testid={`quick-tool-${tool.id}`} aria-pressed={active} title={`${tool.label} (${tool.shortcut})`} style={{...}}>{tool.icon}<span>{tool.label}</span></button>))}`
    - `{activeTool === 'insert' && <button type="button" title="Insert default element into this page" onClick={() => void insertElement('text')} style={{...}}><Plus size={14} strokeWidth={1.5} /><span>Insert</span></button>}`

**TOOLS array:** select (Crop), frame (Layout), text (Type), insert (Plus), hand (Hand) — each icon size 14, strokeWidth 1.5.

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**Local state:** `activeTool` (default 'select').

**`insertElement(kind)`:** validates kind against `insertableKinds`, gets `insertParent(state, null, pageId)`, `defaultPropsFor(elKind, state)`, then `store.dispatch({type:'add_element', commandId: newCommandId('add'), baseRev: state.rev, elementId: newId('el'), parentId, kind, props})`.

**Hardcoded non-token values:** `paddingTop: 5` (raw px); `Plus size={14} strokeWidth={1.5}` (icon size raw number); all TOOLS icons size 14 strokeWidth 1.5.

**Event handlers:** `onClick={() => setActiveTool(tool.id)}` per tool button; `onClick={() => void insertElement('text')}` on Insert button.

**Conditional rendering:** `{activeTool === 'insert' && <button>Insert</button>}`.

**List rendering:** `TOOLS.map((tool) => ... key={tool.id})`.

**data-testid/ARIA:** data-testid={`quick-tool-${tool.id}`}, aria-pressed={active}, title attribute.

---

### WSL-07 TopBar — src/app/workspace/TopBar.tsx

**Export:** `TopBar({ store })`.

**Prop signature:** `{ store: QuilStore }`

**Rendered tree:**
- `<header style={{position: 'fixed', top: 0, left: 0, right: 0, height: 48, background: var(--bg), borderBottom: `var(--border-1) solid var(--line)`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 var(--space-6)', zIndex: 100}}>` (container)
  - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-4)}}>`
    - `<span style={{fontSize: var(--type-title), fontFamily: var(--font-grotesk), fontWeight: var(--weight-title), color: var(--text), letterSpacing: '-0.02em'}}>Quil</span>`
    - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-2), cursor: 'pointer', padding: `var(--space-1) var(--space-3)`, borderRadius: var(--radius-panel), border: '1px solid var(--line)', background: 'transparent'}} title={projectName}><span style={{fontSize: var(--type-body), color: var(--text), fontFamily: var(--font-grotesk), fontWeight: var(--weight-body), maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{projectName}</span></div>`
  - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-2)}}>`
    - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-1), padding: `var(--space-1) var(--space-3)`, background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontSize: var(--type-data), fontFamily: var(--font-mono), color: var(--text-2)}}><span style={{width: 6, height: 20, borderRadius: '50%', background: statusIcon, display: 'inline-block'}} /><span>{statusText}</span></div>`
    - `<button onClick={handleUndo} title="Undo" style={{...minHeight: 36, minWidth: 44...}}><FeatherPen size={16} /></button>`
    - `<Button variant="quiet" onClick={handleRedo} title="Redo">↷</Button>`
    - `<Button variant="accent">Preview</Button>`
    - `<Button variant="quiet" title="Settings" style={{minWidth: 'var(--target-min)', padding: '0 var(--space-2)'}}><FeatherPen size={16} /></Button>`

**Store subscriptions:** `useState(projectName)` + `useState(saveStatus)` initialized from store; `useEffect` subscribes `store.subscribe(() => setProjectName(...))` and `store.onSaveStatus(setSaveStatus)`.

**Event handlers:** `handleUndo` → `store.dispatch({type:'undo', commandId: newCommandId('undo')})`; `handleRedo` → `store.dispatch({type:'redo', commandId: newCommandId('redo')})`.

**Hardcoded non-token values:** `height: 48` (raw px; --topbar-height is 48px); `minHeight: 36, minWidth: 44` on Undo button (target-min is 44px; 36 is non-token); `maxWidth: '160px'` on project name; `width: 6, height: 20` on status dot; `zIndex: 100`; `FeatherPen size={16}`.

**Conditional rendering:** `statusText`/`statusIcon` chosen by object lookup on saveStatus; none in JSX.

**List rendering:** none.

**data-testid/ARIA:** none (title attributes only).

---

### WSL-08 ZoomRow — src/app/workspace/ZoomRow.tsx

**Export:** `ZoomRow({ zoom, onZoomChange })`.

**Prop signature:** `{ zoom: number; onZoomChange: (z: number) => void }`

**Rendered tree:**
- `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-2), padding: `var(--space-2) var(--space-4)`, background: var(--surface-1), borderBottom: `var(--border-1) solid var(--line)}}>`
  - `<Button variant="quiet" onClick={() => onZoomChange(Math.max(25, zoom - 25))} title="Zoom out">−</Button>`
  - `<span style={{minWidth: '48px', textAlign: 'center', fontSize: var(--type-control), fontFamily: var(--font-mono), color: var(--text)}} aria-live="polite">{zoom}%</span>`
  - `<Button variant="quiet" onClick={() => onZoomChange(Math.min(200, zoom + 25))} title="Zoom in">+</Button>`
  - `<Button variant="quiet" onClick={() => onZoomChange(100)} title="Fit to screen">Fit</Button>`

**Store subscriptions:** none (zoom state owned by CanvasCol).

**Event handlers:** four `onClick` handlers adjusting zoom with clamps (max 25, min 200, reset 100).

**Hardcoded non-token values:** `minWidth: '48px'`; clamp constants 25, 200, 100.

**Conditional rendering:** none.

**List rendering:** none.

**data-testid/ARIA:** aria-live="polite" on zoom percentage span.

---

### WSL-09 Lock — src/app/workspace/Lock.tsx

**Export:** `Lock({ locked, onToggle })`.

**Prop signature:** `{ locked: boolean; onToggle: () => void }`

**Rendered tree:**
- `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-2)}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono), fontWeight: var(--weight-label)}}>Decision lock</div>`
  - `<Button variant="quiet" onClick={onToggle} disabled={false} style={{padding: '0 var(--space-2)'}}><span style={{width: 20, height: 20, borderRadius: var(--radius-control), background: locked ? var(--accent) : var(--surface-2), display: 'flex', alignItems: 'center', justifyContent: 'center', color: locked ? var(--accent-text) : var(--text-2), fontSize: var(--type-data), fontFamily: var(--font-mono)}}>{locked ? '🔒' : '🔓'}</span></Button>`
  - `<span style={{fontSize: var(--type-data), color: locked ? var(--accent) : var(--text-3)}}>{locked ? 'Locked' : 'Unlocked'}</span>`

**Store subscriptions:** none.

**Event handlers:** `onClick={onToggle}` on the lock button.

**Hardcoded non-token values:** `width: 20, height: 20` on lock toggle span.

**Conditional rendering:** `{locked ? '🔒' : '🔓'}`, `{locked ? 'Locked' : 'Unlocked'}`, background/color ternaries.

**List rendering:** none.

**data-testid/ARIA:** none.

---

### WSL-10 ScopePicker — src/app/workspace/ScopePicker.tsx

**Export:** `ScopePicker({ store, elementId, property })`.

**Prop signature (declared interface):** `ScopePickerProps { elementId: string; property: string }` — but function destructures `{ store, elementId, property }` (store is used in signature, missing from interface — a signature mismatch).

**Rendered tree:**
- `<div style={{padding: var(--space-4)}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-grotesk), marginBottom: var(--space-2)}}>Apply <b style={{color: var(--text)}}>{property}</b> to:</div>`
  - `<ToggleGroup items={[...]} value={scope} onChange={(v) => setScope(v as ...)} />`

**Local state:** `scope` (default 'instance').

**Store subscriptions:** none (store prop accepted but unused in render).

**Event handlers:** `onChange` on ToggleGroup.

**Hardcoded non-token values:** none.

**Conditional rendering:** none.

**List rendering:** none (items array passed to ToggleGroup which maps internally).

**data-testid/ARIA:** none.

---

### WSL-11 ScreenTabs — src/app/workspace/ScreenTabs.tsx

**Export:** `ScreenTabs({ screens, activeScreenId, onScreenChange })`, inner `ScreenTab`, `CoverageDot`.

**Prop signature:** `ScreenTabsProps { screens: Screen[]; activeScreenId: string | null; onScreenChange: (id: string | null) => void }` where `Screen { id: string; name: string; coverage: 'full'|'half'|'empty' }`

**Rendered tree:**
- `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-1), padding: `var(--space-2) var(--space-4)`, background: var(--surface-1), borderBottom: '1px solid var(--line)', overflowX: 'auto'}}>`
  - `{visibleScreens.map((screen) => <ScreenTab key={screen.id} screen={screen} active={activeScreenId === screen.id} onClick={() => onScreenChange(screen.id)} />)}`
  - `{visibleScreens.length < screens.length && <button onClick={() => setOverflowOpen(!overflowOpen)} style={{...}}>…</button>}`
  - `<button style={{...background: var(--accent)...}}>+</button>`
  - `{overflowOpen && <div style={{position: 'absolute', top: '100%', left: 0, right: 0, background: var(--surface-1), border: '1px solid var(--line)', boxShadow: var(--shadow-2), zIndex: 50, maxHeight: '200px', overflowY: 'auto', marginTop: var(--space-1)}}>{overflowScreens.map((screen) => <button key={screen.id} onClick={() => { setOverflowOpen(false); onScreenChange(screen.id) }} style={{...}}>{screen.name}</button>)}</div>}`

**`ScreenTab`:** `<button onClick={onClick} style={{...}}><CoverageDot status={screen.coverage} /><span>{screen.name}</span></button>`

**`CoverageDot`:** `<span style={{display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: color}} />` where color = full ? var(--ok) : half ? var(--accent) : var(--line).

**Store subscriptions:** none (screen data passed in).

**Local state:** `overflowOpen` (default false).

**Event handlers:** `onClick={() => onScreenChange(screen.id)}` per tab; overflow toggle button; overflow-list buttons.

**Hardcoded non-token values:** `width: 8, height: 8, borderRadius: '50%'` (coverage dot); `maxHeight: '200px'` (overflow list); `position: 'absolute', top: '100%'`, `zIndex: 50`; visible slice `screens.slice(0, 6)` / `slice(6)`.

**Conditional rendering:** `{visibleScreens.length < screens.length && <button>…</button>}`, `{overflowOpen && <div>overflow list</div>}`, active background/color ternaries.

**List rendering:** `visibleScreens.map((screen) => ... key={screen.id})`, `overflowScreens.map((screen) => ... key={screen.id})`.

**data-testid/ARIA:** none.

---

## AREA: WORKSPACE PANELS (src/app/workspace/)

### WSP-01 Inspector — src/app/workspace/Inspector.tsx

**Export:** `Inspector({ store, elementId })`.

**Prop signature:** `{ store: QuilStore; elementId: ElementId }`

**Rendered tree (when element exists):**
- `<div data-testid="inspector" style={{padding: var(--space-2), border: '1px solid var(--line)', background: var(--surface-1), borderRadius: var(--radius-panel), boxShadow: var(--shadow-2), overflowY: 'auto', height: '100%', minHeight: 0, display: 'flex', flexDirection: 'column'}}>`
  - `<header style={{display: 'flex', alignItems: 'center', gap: var(--space-2), paddingBottom: var(--space-2), borderBottom: '1px solid var(--line)', marginBottom: var(--space-2)}}>`
    - `<span style={{display: 'inline-flex', alignItems: 'center', gap: var(--space-1), padding: '0 var(--space-1)', background: 'var(--accent-subtle)', color: 'var(--accent-text)', borderRadius: var(--radius-control), fontSize: var(--type-data), fontFamily: var(--font-mono), fontWeight: var(--weight-label)}}>{kind}</span>`
    - `<span style={{fontSize: var(--type-body), color: var(--text), fontFamily: var(--font-grotesk), fontWeight: var(--weight-body), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0}}>{labelFor(element)}</span>`
    - `<span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-grotesk)}}>{originFor(kind)}</span>`
    - `{decisionsCount > 0 && <span style={{fontSize: var(--type-data), color: var(--accent), fontFamily: var(--font-mono), fontWeight: var(--weight-label), marginLeft: 'auto'}}>✦ {decisionsCount} decision{s}</span>}`
  - `{groups.map((group) => {...})}` — for each group ('content','colour','type','space'):
    - colour group (if hasColourProps): `<section key={group.id} data-testid={`inspector-group-${group.id}`} style={{marginTop: var(--space-2), borderTop: '1px solid var(--line)', paddingTop: var(--space-2)}}><button data-testid={`inspector-toggle-${group.id}`} aria-expanded={!isCollapsed} onClick={() => toggle(group.id)} style={{display: 'flex', width: '100%', justifyContent: 'space-between', minHeight: var(--target-min), background: 'transparent', border: 'none', color: var(--text), fontSize: var(--type-control), cursor: 'pointer'}}><span>{group.label}</span><span aria-hidden="true">{isCollapsed ? '+' : '−'}</span></button>{!isCollapsed && <div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>{colourTargets(kind).map((target) => <div key={target.property} style={{marginBottom: var(--space-1)}}><label data-testid={`field-label-${target.property}`} style={{fontSize: var(--type-data), color: var(--text-3), display: 'block', marginBottom: var(--space-1)}}>{target.label}</label><div style={{width: var(--target-min), height: var(--target-min), borderRadius: var(--radius-control), border: `1px solid var(--line)`, background: ((element.props)[target.property] as string) || 'transparent', cursor: 'pointer'}} title={target.label} /></div>)}</div>}</section>`
    - other groups: `<section key={group.id} data-testid={`inspector-group-${group.id}`} ...><button ...>{group.label}</button>{!isCollapsed && <div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>{props.map((property) => <label key={property} style={{display: 'flex', flexDirection: 'column', gap: 2}}><span data-testid={`field-label-${property}`} style={{fontSize: var(--type-data), color: var(--text-3)}}>{property}</span>{renderField(property)}</label>)}</div>}</section>`
  - `{decisionsCount > 0 && <section data-testid="inspector-decisions" style={{marginTop: var(--space-2), padding: var(--space-2), background: var(--accent-subtle), borderRadius: var(--radius-control), border: '1px solid var(--accent-subtle')}}><div style={{fontSize: var(--type-data), color: var(--text-3), marginBottom: var(--space-1)}}>Decisions applied to this element</div><div style={{fontSize: var(--type-body), color: var(--text), fontWeight: var(--weight-body)}}>{decisionsCount} scoped decision{s} govern this element's appearance</div></section>}`
  - `{error && <div data-testid="inline-error" role="alert" style={{color: var(--text-3), fontSize: var(--type-data), marginTop: var(--space-1)}}>{error}</div>}`
  - `<footer style={{marginTop: var(--space-2), paddingTop: var(--space-2), borderTop: '1px solid var(--line)', display: 'flex', gap: var(--space-1)}}>`
    - `<button data-testid="inspector-duplicate" onClick={() => store.dispatch({type:'batch', commandId, baseRev, commands: [{type:'add_element', ..., elementId: `dup-${elementId}`, parentId, kind, props}]})} style={{flex: 1, minHeight: var(--target-min), background: 'transparent', border: '1px solid var(--line)', borderRadius: var(--radius-control), color: var(--text), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: var(--space-1)}}><span>Duplicate</span></button>`
    - `<button data-testid="inspector-delete" onClick={() => store.dispatch({type:'remove_element', commandId, baseRev, elementId})} style={{minHeight: var(--target-min), minWidth: var(--target-min), background: 'transparent', border: '1px solid var(--line)', borderRadius: var(--radius-control), color: var(--danger), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>✕</button>`

**When element missing:** `<div data-testid="inspector-empty" style={{padding: var(--space-4), color: var(--text-3)}}>No element selected</div>`

**`renderField(property)` — control-specific output:**
- readonly: `<div key={property} data-testid={`field-readonly-${property}`} style={{fontSize: var(--type-data), color: var(--text-3)}}>{count}</div>`
- segmented: `<div key={property} data-testid={`field-${property}`} style={{display: 'flex', gap: 2}}>{spec.options.map((option) => <button key={option} data-testid={`field-${property}-${option}`} aria-pressed={shown === option} onClick={() => commit(property, buildValue(property, option, 'px'))} style={{minHeight: var(--target-min), minWidth: var(--target-min), padding: `0 var(--space-1)`, background: shown === option ? var(--accent) : var(--surface-2), color: shown === option ? var(--accent-text) : var(--text), border: '1px solid var(--line)', borderRadius: var(--radius-control), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: 'pointer'}}>{option}</button>)}</div>`
- select: `<select key={property} data-testid={`field-${property}`} value={shown} onChange={(e) => commit(property, buildValue(property, e.currentTarget.value, 'px'))} style={{minHeight: var(--target-min), background: var(--surface-1), color: var(--text), border: '1px solid var(--line)', borderRadius: var(--radius-control)}}><option value="">—</option>{spec.options.map((option) => <option key={option} value={option}>{option}</option>)}</select>`
- colour: `<div key={property} style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}><label data-testid={`field-label-${property}`} style={{fontSize: var(--type-data), color: var(--text-3), display: 'flex', alignItems: 'center', gap: var(--space-1)}}>{property}{decisionsCount > 0 && <span style={{color: var(--text-3), fontSize: var(--type-data)}}>(from decisions)</span>}</label>{colourTargets(kind).map((target) => <div key={target.property} style={{marginBottom: var(--space-1)}}><div style={{width: var(--target-min), height: var(--target-min), borderRadius: var(--radius-control), border: `1px solid ${typeof value === 'string' && value === target.property ? 'var(--accent)' : 'var(--line)'}`, background: typeof value === 'string' && value === target.property ? 'var(--accent)' : 'var(--surface-1)', cursor: 'pointer'}} title={target.label} /></div>)}</div>`
- number/text: `<div key={`${property}-${shown}-${unit}`} style={{display: 'flex', gap: var(--space-1), alignItems: 'center'}}><input name={property} data-testid={`field-input-${property}`} defaultValue={shown} inputMode={...} onBlur={(e) => commit(property, buildValue(property, e.currentTarget.value, unit))} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} style={{minHeight: var(--target-min), width: '100%', background: var(--surface-1), color: var(--text), border: '1px solid var(--line)', borderRadius: var(--radius-control), padding: '0 var(--space-1)'}} />{spec.control === 'number' && spec.unit && <span style={{fontSize: var(--type-data), color: var(--text-3)}}>{unit}</span>}</div>`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb: () => void) => store.subscribe(cb), () => store.getSnapshot())`; `useState<string | null>(null)` (error); `useState<Record<string, boolean>>({})` (collapsed).

**Event handlers:** `commit(property, value)` → `store.dispatch({type:'set_property', commandId: newCommandId('inspector'), baseRev: state.rev, targetId: elementId, property, value: parsed.data})` after Zod `safeParse`. Footer: `store.dispatch({type:'batch', ...})` (duplicate) and `store.dispatch({type:'remove_element', ...})` (delete). Field controls: onClick (segmented), onChange (select), onBlur + onKeyDown (input).

**Hardcoded non-token values:** `opacity: dimmed ? 0.55 : 1` on decision rows (hardcoded opacity, not a token); `gap: 2` (raw number, segmented control); `minHeight: var(--target-min)` everywhere.

**Conditional rendering:** `{!element && <div data-testid="inspector-empty">}`; `{groups.map(...)}` with `if (group.id === 'colour') { if (!hasColourProps) return null }`; `{!isCollapsed && (...)}`; `{decisionsCount > 0 && <section>}`; `{error && <div role="alert">}`; `{decision.status === 'orphaned' && <span>orphaned</span>}` (in rows); `{!dimmed && <span>affects {affected}</span>}` / `{dimmed && <span>{decision.status}</span>}`.

**List rendering:** `groups.map((group) => ... key={group.id})`; `colourTargets(kind).map((target) => ... key={target.property})`; `props.map((property) => ... key={property})`; `spec.options.map((option) => ... key={option})`.

**data-testid/ARIA:** data-testid="inspector", data-testid="inspector-empty", data-testid={`field-readonly-${property}`}, data-testid={`field-${property}`}, data-testid={`field-${property}-${option}`}, data-testid={`field-label-${property}`}, data-testid={`field-input-${property}`}, data-testid={`inspector-group-${group.id}`}, data-testid={`inspector-toggle-${group.id}`}, data-testid="inspector-decisions", data-testid="inline-error", data-testid="inspector-duplicate", data-testid="inspector-delete"; aria-pressed (segmented), aria-expanded (toggles), role="alert" (error).

---

### WSP-02 LayersPanel — src/app/workspace/LayersPanel.tsx

**Export:** `LayersPanel({ store, pageId, selectedId, onSelect })`.

**Prop signature:** `{ store: QuilStore; pageId: PageId | null; selectedId: ElementId | null; onSelect: (id: ElementId) => void }`

**Rendered tree:**
- `<div data-testid="layers-panel" style={{marginBottom: var(--space-2), padding: var(--space-2), border: '1px solid var(--line)', borderRadius: var(--radius-control), background: var(--surface-1)}}>`
  - `<div style={{fontSize: var(--type-data), marginBottom: var(--space-1)}}>Layers</div>`
  - `{rows.length === 0 && <div style={{fontSize: var(--type-data), color: var(--text-3)}}>No elements on this page</div>}`
  - `{rows.map((row) => { const node = state.nodes.get(row.id); if (!node) return null; const selected = row.id === selectedId; return (<div key={String(row.id)} data-testid={`layer-row-${String(row.id)}`} style={{display: 'flex', alignItems: 'center', gap: var(--space-1), paddingLeft: row.depth * 12}}><button data-testid={`layer-select-${String(row.id)}`} aria-pressed={selected} onClick={() => onSelect(row.id)} style={{flex: 1, minHeight: var(--target-min), textAlign: 'left', padding: '0 var(--space-1)', background: selected ? var(--accent) : 'transparent', color: selected ? var(--accent-text) : var(--text), border: 'none', borderRadius: var(--radius-control), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: 'pointer'}}>{labelFor(node)}</button><button data-testid={`layer-up-${String(row.id)}`} aria-label={`Move ${node.kind} up`} onClick={() => move(row.id, -1)} style={{minHeight: var(--target-min), minWidth: var(--target-min), background: var(--surface-2), color: var(--text), border: '1px solid var(--line)', borderRadius: var(--radius-control), cursor: 'pointer'}}>↑</button><button data-testid={`layer-down-${String(row.id)}`} aria-label={`Move ${node.kind} down`} onClick={() => move(row.id, 1)} style={{minHeight: var(--target-min), minWidth: var(--target-min), background: var(--surface-2), color: var(--text), border: '1px solid var(--line)', borderRadius: var(--radius-control), cursor: 'pointer'}}>↓</button></div>)}`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb: () => void) => store.subscribe(cb), () => store.getSnapshot())`.

**`move(id, delta)`:** `store.dispatch({type:'move_element', commandId: newCommandId('move'), baseRev: state.rev, elementId: id, newParentId: node.parentId, index: target})`.

**Hardcoded non-token values:** `paddingLeft: row.depth * 12` (indent per depth, raw px).

**Event handlers:** `onClick={() => onSelect(row.id)}` (select), `onClick={() => move(row.id, -1)}` (up), `onClick={() => move(row.id, 1)}` (down).

**Conditional rendering:** `{rows.length === 0 && <div>No elements...</div>}`, `{node ? ... : null}` (skip missing nodes).

**List rendering:** `rows.map((row) => ... key={String(row.id)})`.

**data-testid/ARIA:** data-testid="layers-panel", data-testid={`layer-row-${id}`}, data-testid={`layer-select-${id}`}, data-testid={`layer-up-${id}`}, data-testid={`layer-down-${id}`}; aria-pressed={selected}; aria-label on up/down buttons.

---

### WSP-03 GeneratePanel — src/app/workspace/GeneratePanel.tsx

**Export:** `GeneratePanel({ store, pageId, targetId, onTargetChange })`.

**Prop signature:** `{ store: QuilStore; pageId: PageId | null; targetId: ElementId | null; onTargetChange: (id: ElementId | null) => void }`

**Rendered tree:**
- `<div data-testid="generate-panel" style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), padding: var(--space-3), overflowY: 'auto', minHeight: 0}}>`
  - `<header style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}><span style={{fontSize: var(--type-label), color: var(--text-3), textTransform: 'uppercase', letterSpacing: var(--tracking-label), fontFamily: var(--font-mono)}}>Generate</span><span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}} aria-live="polite">{candidates.length}/3</span></header>`
  - `<div style={{display: 'flex', gap: var(--space-1), flexWrap: 'wrap'}}>`
    - `{targets.length === 0 && <span style={{fontSize: var(--type-data), color: var(--text-3)}}>No frames or buttons on this screen yet. Approve a blueprint first.</span>}`
    - `{targets.map((id) => { const node = state.nodes.get(id); if (!node) return null; const selected = id === targetId; return (<button key={id} data-testid={`generate-target-${id}`} onClick={() => onTargetChange(id)} aria-pressed={selected} style={{minHeight: var(--target-min), padding: '0 var(--space-2)', background: selected ? var(--accent) : var(--surface-2), color: selected ? var(--accent-text) : var(--text), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-mono), fontSize: var(--type-data), cursor: 'pointer'}}>{node.kind} · {id.slice(-6)}</button>)}`
  - `</div>`
  - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>`
    - `<label htmlFor="generate-instruction" style={{fontSize: var(--type-label), color: var(--text-3), textTransform: 'uppercase', letterSpacing: var(--tracking-label)}}>Instruction (optional)</label>`
    - `<input id="generate-instruction" data-testid="generate-instruction" value={instruction} onChange={(e) => setInstruction(e.target.value.slice(0, MAX_INSTRUCTION_CHARS))} placeholder="e.g. quieter hero, shorter heading" style={{minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-2)', fontFamily: var(--font-grotesk), fontSize: var(--type-body)}} />`
  - `</div>`
  - `<div style={{display: 'flex', gap: var(--space-1), alignItems: 'center'}}>`
    - `<span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}}>Apply as</span>`
    - `{(['instance', 'screen', 'global'] as ScopeChoice[]).map((choice) => (<button key={choice} data-testid={`generate-scope-${choice}`} onClick={() => setScope(choice)} aria-pressed={scope === choice} style={{minHeight: var(--target-min), padding: '0 var(--space-2)', background: scope === choice ? var(--accent) : var(--surface-2), color: scope === choice ? var(--accent-text) : var(--text), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-mono), fontSize: var(--type-data), cursor: 'pointer'}}>{choice}</button>)}`
  - `</div>`
  - `<Button variant="accent" data-testid="generate-run" onClick={() => void generate()} disabled={busy || !target || !targetDef}>{busy ? 'Generating…' : candidates.length > 0 ? 'Regenerate' : 'Generate'}</Button>`
  - `{error && <div data-testid="generate-error" role="alert" style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), fontSize: var(--type-data), borderRadius: var(--radius-control)}}>{error}</div>}`
  - `{stale > 0 && <span style={{fontSize: var(--type-data), color: var(--warn)}}>{stale} candidate{s} predate the current document — regenerate to rebase.</span>}`
  - `<DecisionDock variants={...} activeVariantId={activeId} onPreview={(id) => setActiveId(id)} onApprove={(id) => void approve(id)} onReject={(id) => {...}} onRegenerate={() => void generate()} onRebase={() => void generate()} />`
  - `{state.candidateTrail.length > 0 && <section style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}><span style={{fontSize: var(--type-label), color: var(--text-3), textTransform: 'uppercase', letterSpacing: var(--tracking-label), fontFamily: var(--font-mono)}}>Trail · {state.candidateTrail.length}</span>{[...state.candidateTrail].reverse().slice(0, 8).map((entry) => <div key={entry.id} style={{display: 'flex', gap: var(--space-2), fontSize: var(--type-data), fontFamily: var(--font-mono), color: entry.outcome === 'approved' ? var(--ok) : var(--text-3)}}><span>{entry.outcome}</span><span style={{flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{entry.componentDefId}</span></div>)}</section>}`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**Local state:** `instruction`, `candidates`, `activeId`, `scope` (default 'instance'), `error`, `busy`.

**`generate()` async:** `buildVariantContext(...)`, `resolveVariantProvider().proposeVariants({context, instruction})`, maps candidates, `recordOutcome(candidate, 'proposed')` for each (`store.dispatch({type:'record_candidate', ...})`), `setFrameStatus(sectionKey, 'generating')` then `'needs-approval'` (`store.dispatch({type:'edit_page_spec', ...})`). try/catch/finally.

**`approve(candidateId)` async:** `store.dispatch({type:'apply_candidate', commandId, candidateId, componentDefId, baseRev, targetId, patches, scope})`, then `store.dispatch({type:'record_candidate', ..., outcome: 'approved'})`, `setFrameStatus(..., 'approved')`.

**`recordOutcome(candidate, outcome)`:** `store.dispatch({type:'record_candidate', ...})`.

**`setFrameStatus(sectionKey, status)`:** `store.dispatch({type:'edit_page_spec', commandId, baseRev, pageId, baseSpecVersion: spec.version, ops: [{op: 'update_section', key: sectionKey, patch: {status}}]})`.

**Hardcoded non-token values:** `MAX_INSTRUCTION_CHARS = 280` (input cap); `candidates.length}/3` (hard cap display).

**Event handlers:** `onChange` on instruction input (slices to 280 chars); `onClick` per target button; `onClick` per scope choice; `onClick={generate}` on Button; DecisionDock callbacks.

**Conditional rendering:** `{targets.length === 0 && <span>...}`; `{error && <div role="alert">}`; `{stale > 0 && <span>...}`; `{state.candidateTrail.length > 0 && <section>...}`; `{onGenerate && <Button>}` (in CanvasCard, referenced).

**List rendering:** `targets.map((id) => ... key={id})`; `(['instance','screen','global']).map((choice) => ... key={choice})`; `candidates.map(...)` (passed to DecisionDock); `[...state.candidateTrail].reverse().slice(0, 8).map((entry) => ... key={entry.id})`.

**data-testid/ARIA:** data-testid="generate-panel", data-testid={`generate-target-${id}`}, data-testid="generate-instruction", data-testid="generate-run", data-testid="generate-error", data-testid={`generate-scope-${choice}`}; aria-pressed={selected}, aria-pressed={scope === choice}, aria-live="polite"; role="alert" on error.

**Async boundaries:** `generate()` — `resolveVariantProvider().proposeVariants()`; `approve()` — `store.dispatch(apply_candidate)`.

---

### WSP-04 DecisionList — src/app/workspace/DecisionList.tsx

**Export:** `DecisionList({ store, onSelectElement, onReviewSpec? })`.

**Prop signature:** `{ store: QuilStore; onSelectElement: (id: ElementId) => void; onReviewSpec?: () => void }`

**Rendered tree:**
- `<div data-testid="decision-list" style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), padding: var(--space-3), overflowY: 'auto', minHeight: 0}}>`
  - `<header style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}><span style={{fontSize: var(--type-label), color: var(--text-3), textTransform: 'uppercase', letterSpacing: var(--tracking-label), fontFamily: var(--font-mono)}}>Decisions</span><span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}} aria-live="polite">{approvedCount} active</span></header>`
  - `{contradictions.length > 0 && <section style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}><span style={{fontSize: var(--type-label), color: var(--warn), textTransform: 'uppercase', letterSpacing: var(--tracking-label), fontFamily: var(--font-mono)}}>Needs attention · {contradictions.length}</span>{contradictions.map((c, i) => (<div key={`${c.code}-${i}`} data-testid={`contradiction-${c.code}`} style={{padding: `var(--space-2) var(--space-3)`, background: c.severity === 'warning' ? var(--surface-2) : var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), display: 'flex', flexDirection: 'column', gap: var(--space-1)}}><span style={{fontSize: var(--type-data), color: var(--text)}}><span aria-hidden="true" style={{color: c.severity === 'warning' ? var(--warn) : var(--text-3), marginRight: var(--space-1)}}>{c.severity === 'warning' ? '⚠' : '⌕'}</span>{c.message}</span><button data-testid={`contradiction-fix-${c.code}`} onClick={() => applyFix(c)} style={{alignSelf: 'flex-start', minHeight: var(--target-min), padding: '0 var(--space-3)', background: var(--surface-3), color: var(--text), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-grotesk), fontSize: var(--type-data), fontWeight: var(--weight-control), cursor: 'pointer'}}>{c.fix.label}</button></div>)}</section>}`
  - `{rows.length === 0 && <p style={{fontSize: var(--type-body), color: var(--text-3)}}>No rules yet. Approve a variant and it becomes a rule here.</p>}`
  - `{rows.map((decision) => { const dimmed = decision.status !== 'approved'; const affected = dimmed ? 0 : affectedCount(state, decision.scope); return (<button key={decision.id} data-testid={`decision-row-${decision.id}`} onClick={() => { if (decision.scope.kind === 'instance') onSelectElement(decision.scope.elementId) }} style={{display: 'flex', flexDirection: 'column', gap: var(--space-1), padding: `var(--space-2) var(--space-3)`, background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), textAlign: 'left', cursor: decision.scope.kind === 'instance' ? 'pointer' : 'default', opacity: dimmed ? 0.55 : 1, minHeight: var(--target-min)}}><span style={{display: 'flex', alignItems: 'center', gap: var(--space-2)}}><span style={{fontSize: var(--type-data), color: var(--text), fontFamily: var(--font-mono)}}>{decision.property}</span><span style={{fontSize: var(--type-data), color: var(--text-2), fontFamily: var(--font-grotesk), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>{formatValue(decision.value)}</span>{decision.status === 'orphaned' && <span style={{fontSize: var(--type-data), color: var(--warn), fontFamily: var(--font-mono)}}>orphaned</span>}</span><span style={{display: 'flex', alignItems: 'center', gap: var(--space-2), fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}}><span>{scopeChip(decision.scope)}</span>{!dimmed && <span aria-live="polite">affects {affected}</span>}{dimmed && <span>{decision.status}</span>}</span></button>)}`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`; `useMemo(() => detectContradictions(state), [state])`.

**`applyFix(contradiction)`:** dispatches one of:
- `{type:'supersede_decision', commandId, baseRev, decisionId}` (remove-rule)
- `{type:'set_property', commandId, baseRev, targetId: elementId, property, value: decision.value, scope: {kind:'instance', elementId}}` (make-exception)
- `{type:'set_property', ..., scope: undefined}` (adopt-rule)
- or calls `onReviewSpec?.()` (review)

**Hardcoded non-token values:** `opacity: dimmed ? 0.55 : 1` (hardcoded opacity).

**Event handlers:** `onClick={() => applyFix(c)}` on contradiction fix buttons; `onClick` on decision rows (→ onSelectElement if instance scope).

**Conditional rendering:** `{contradictions.length > 0 && <section>}`; `{rows.length === 0 && <p>...}`; `{decision.status === 'orphaned' && <span>orphaned</span>}`; `{!dimmed && <span>affects {affected}</span>}` / `{dimmed && <span>{decision.status}</span>}`; background/color ternaries on contradiction severity.

**List rendering:** `contradictions.map((c, i) => ... key={`${c.code}-${i}`})`; `rows.map((decision) => ... key={decision.id})`.

**data-testid/ARIA:** data-testid="decision-list", data-testid={`contradiction-${c.code}`}, data-testid={`contradiction-fix-${c.code}`}, data-testid={`decision-row-${decision.id}`}; aria-live="polite"; aria-hidden="true".

---

### WSP-05 DecisionDock — src/app/workspace/DecisionDock.tsx

**Export:** `DecisionDock({ variants, activeVariantId, onPreview, onApprove, onReject, onRegenerate, onRebase })`.

**Prop signature:** `DecisionDockProps { variants: VariantElement[]; activeVariantId: string | null; onPreview: (id: string) => void; onApprove: (id: string) => void; onReject: (id: string) => void; onRegenerate: (id: string) => void; onRebase: (id: string) => void }` where `VariantElement { id, name, preview, active, stale }`.

**Rendered tree:**
- `<div style={{padding: var(--space-4)}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), marginBottom: var(--space-2)}}>{variants.length} variant{s}</div>`
  - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}>{variants.map((variant) => (<div key={variant.id} style={{display: 'flex', alignItems: 'center', gap: var(--space-2), padding: var(--space-2), background: activeVariant?.id === variant.id ? 'var(--accent-subtle)' : 'var(--surface-1)', borderRadius: var(--radius-control), cursor: 'pointer'}}><span style={{fontSize: var(--type-data), color: active ? var(--accent-text) : var(--text-3)}}>{variant.id}</span><span style={{fontSize: var(--type-body), color: active ? var(--accent-text) : var(--text)}}>{variant.name}</span>{variant.stale && <span style={{fontSize: var(--type-data), color: var(--warn), marginLeft: var(--space-1)}}>STALE</span>}<div style={{display: 'flex', gap: var(--space-1), marginLeft: 'auto'}}><Button variant={active ? 'accent' : 'quiet'} onClick={() => onPreview(variant.id)} disabled={active}>Preview</Button>{active ? <Button variant="quiet" onClick={() => onApprove(variant.id)}>Approve</Button> : <Button variant="quiet" onClick={() => onApprove(variant.id)} disabled>Approve</Button>}<Button variant="quiet" onClick={() => onReject(variant.id)}>Reject</Button>{variant.stale ? <Button variant="quiet" onClick={() => onRebase(variant.id)}>Rebase</Button> : <Button variant="quiet" onClick={() => onRegenerate(variant.id)}>Regenerate</Button>}</div></div>)}</div>`

**Store subscriptions:** none (pure presentational, receives variants as props).

**Event handlers:** `onClick` on Preview/Approve/Reject/Rebase/Regenerate buttons (forwarded to props).

**Hardcoded non-token values:** none.

**Conditional rendering:** `{variant.stale && <span>STALE</span>}`; active ? Approve enabled : Approve disabled; stale ? Rebase : Regenerate.

**List rendering:** `variants.map((variant) => ... key={variant.id})`.

**data-testid/ARIA:** none.

---

### WSP-06 BlueprintEditor — src/app/workspace/BlueprintEditor.tsx

**Export:** `BlueprintEditor({ elements, onChange, onApprove })`, inner `BlueprintElementRow`.

**Prop signature:** `BlueprintEditorProps { elements: BlueprintElement[]; onChange: (elements: BlueprintElement[]) => void; onApprove: () => void }` where `BlueprintElement { id, kind, label }`.

**Rendered tree:**
- `<div style={{padding: var(--space-4)}}>`
  - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}>{elements.map(el => <BlueprintElementRow key={el.id} element={el} active={activeElementId === el.id} onSelect={(id) => setActiveElementId(id)} onChangeKind={handleChangeKind} onMoveUp={handleMoveUp} onMoveDown={handleMoveDown} onRemove={handleRemoveElement} />)}</div>`
  - `<div style={{marginTop: var(--space-4), display: 'flex', justifyContent: 'flex-end'}}><Button variant="accent" onClick={onApprove}>Approve blueprint</Button></div>`

**`BlueprintElementRow`:** `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-1), padding: `var(--space-1) var(--space-3)`, background: active ? var(--accent) : 'transparent', borderRadius: var(--radius-control), cursor: 'pointer', fontFamily: var(--font-grotesk), fontSize: var(--type-control), fontWeight: active ? var(--weight-control) : var(--weight-body), color: active ? var(--accent-text) : var(--text)}} onClick={() => onSelect(element.id)}><span style={{fontSize: var(--type-data), color: active ? var(--accent-text) : var(--text-3)}}>{element.kind}</span><span>{element.label}</span><div style={{display: 'flex', gap: var(--space-1), marginLeft: 'auto'}}><button onClick={() => onMoveUp(element.id)} style={{minHeight: var(--target-min), minWidth: var(--target-min), padding: '0 var(--space-1)', background: 'transparent', border: '1px solid var(--line)', borderRadius: var(--radius-control), color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: 'pointer'}}>↑</button><button onClick={() => onMoveDown(element.id)} ...>↓</button><select value={element.kind} onChange={(e) => onChangeKind(element.id, e.target.value as string)} style={{minHeight: var(--target-min), padding: '0 var(--space-2)', background: var(--surface-1), border: '1px solid var(--line)', borderRadius: var(--radius-control), color: var(--text), fontFamily: var(--font-grotesk), cursor: 'pointer'}}{KINDS.map(kind => <option key={kind} value={kind}>{kind}</option>)}</select><button onClick={() => onRemove(element.id)} style={{padding: var(--space-1), background: 'transparent', border: 'none', color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: 'pointer'}}>✕</button></div></div>`

**Local state:** `activeElementId` (default null).

**`KINDS`:** `['heading', 'text', 'button', 'card', 'navigation', 'form', 'image']`.

**Handlers:** `handleMoveUp/handleMoveDown` (swap array, call onChange); `handleChangeKind(id, kind)`; `handleRemoveElement(id)` (filter, call onChange).

**Store subscriptions:** none (pure, receives elements/onChange/onApprove as props).

**Event handlers:** `onClick={() => onSelect(element.id)}` on row; `onClick` on up/down/remove buttons; `onChange` on kind `<select>`; `onClick={onApprove}` on Button.

**Hardcoded non-token values:** none.

**Conditional rendering:** none.

**List rendering:** `elements.map(el => ... key={el.id})`; `KINDS.map(kind => ... key={kind})`.

**data-testid/ARIA:** none.

---

### WSP-07 SitemapBoard — src/app/workspace/SitemapBoard.tsx

**Export:** `SitemapBoard({ screens, onReorder, activeScreenId })`, inner `ScreenRow`.

**Prop signature:** `SitemapBoardProps { screens: ScreenItem[]; onReorder: (ids: string[]) => void; onSelect: (id: string) => void; activeScreenId: string | null }` — note `onSelect` declared but `ScreenRow` is called with `onSelect={() => {}}` (unused).

**Rendered tree:**
- `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}>{screens.map((screen) => <ScreenRow key={screen.id} screen={screen} active={activeScreenId === screen.id} onSelect={() => {}} onMoveUp={handleMoveUp} onMoveDown={handleMoveDown} />)}</div>`

**`ScreenRow`:** `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-1), padding: `var(--space-1) var(--space-3)`, background: active ? var(--accent) : 'transparent', borderRadius: var(--radius-control), cursor: 'pointer', fontFamily: var(--font-grotesk), fontSize: var(--type-control), fontWeight: active ? var(--weight-control) : var(--weight-body), color: active ? var(--accent-text) : var(--text)}} onClick={() => onSelect(screen.id)}><span style={{fontSize: var(--type-data), color: active ? var(--accent-text) : var(--text-3)}}>{screen.coverage[0]}</span><span>{screen.name}</span><button style={{marginLeft: 'auto', padding: var(--space-1), background: 'transparent', border: 'none', color: var(--text-3), cursor: 'pointer', fontSize: var(--type-data)}} onClick={() => onMoveUp(screen.id)}>↑</button><button style={{padding: var(--space-1), background: 'transparent', border: 'none', color: var(--text-3), cursor: 'pointer', fontSize: var(--type-data)}} onClick={() => onMoveDown(screen.id)}>↓</button></div>`

**Handlers:** `handleMoveUp/handleMoveDown` (swap, call onReorder with mapped ids).

**Store subscriptions:** none (pure).

**Event handlers:** `onClick={() => onSelect(screen.id)}` (currently no-op); `onClick` up/down buttons.

**Hardcoded non-token values:** none.

**Conditional rendering:** none.

**List rendering:** `screens.map((screen) => ... key={screen.id})`.

**data-testid/ARIA:** none.

---

### WSP-08 QuestionCard — src/app/workspace/QuestionCard.tsx

**Export:** `QuestionCard({ question, options, onAnswer, onSkip?, disabled? })`.

**Prop signature:** `QuestionCardProps { question: string; options: string[]; onAnswer: (answer: string) => void; onSkip?: () => void; disabled?: boolean }`

**Rendered tree:**
- `<div style={{padding: var(--space-4)}}>`
  - `<p style={{fontSize: var(--type-body), color: var(--text), marginBottom: var(--space-4)}}>{question}</p>`
  - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}>{options.map((option, i) => <button key={i} onClick={() => onAnswer(option)} disabled={disabled} style={{minHeight: var(--target-min), padding: `0 var(--space-3)`, background: var(--surface-2), color: var(--text), border: '1px solid var(--line)', borderRadius: var(--radius-control), fontFamily: var(--font-grotesk), fontSize: var(--type-control), fontWeight: var(--weight-control), cursor: disabled ? 'not-allowed' : 'pointer', textAlign: 'left'}}>{option}</button>)}</div>`
  - `{onSkip && <button onClick={onSkip} disabled={disabled} style={{marginTop: var(--space-2), background: 'transparent', border: 'none', color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: disabled ? 'not-allowed' : 'pointer'}}>Skip</button>}`

**Store subscriptions:** none (pure).

**Event handlers:** `onClick={() => onAnswer(option)}` per option; `onClick={onSkip}` on Skip.

**Hardcoded non-token values:** `key={i}` (array index used as key).

**Conditional rendering:** `{onSkip && <button>Skip</button>}`.

**List rendering:** `options.map((option, i) => ... key={i})`.

**data-testid/ARIA:** none.

---

## AREA: INTAKE-FLOW (src/app/intake-flow/)

### INT-01 IntakeFlow — src/app/intake-flow/IntakeFlow.tsx

**Export:** `IntakeFlow()` (route component, no props).

**Rendered tree:** root `<div data-testid="intake-flow">{content}</div>` where `content = stage === 'key' ? renderKeyGate() : stage === 'questions' ? renderQuestions() : stage === 'stack' ? renderStack() : renderDone()` (nested ternary).

**`renderKeyGate()`:**
- `<div style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk)}}>`
  - `<Card padded style={{maxWidth: 460, textAlign: 'center'}}>`
    - `<h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: '0 0 var(--space-2)'}}>Quil</h1>`
    - `<p style={{fontSize: var(--type-body), color: var(--text-3), marginBottom: var(--space-6)}}>Decide once. Quil remembers your decisions and applies them to every page.</p>`
    - `<p style={{fontSize: var(--type-data), color: var(--text-3), marginBottom: var(--space-6)}}>{getStoredProviderConfig() ? 'Your AI provider is configured...' : 'No AI provider configured yet...'}</p>`
    - `<div style={{display: 'flex', gap: var(--space-2), justifyContent: 'center'}}>`
      - `<Link to="/settings"><Button variant="quiet" data-testid="gate-settings">Open settings</Button></Link>`
      - `<Button variant="accent" onClick={handleStart}>Start designing</Button>`

**`renderQuestions()`:**
- `<div style={{minHeight: '100vh', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk), display: 'flex', flexDirection: 'column'}}>`
  - `<header style={{padding: `var(--space-4) var(--space-6)`, borderBottom: `var(--border-1) solid var(--line)`, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}><span style={{fontSize: var(--type-title), fontWeight: var(--weight-title)}}>Quil · Intake</span><span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}}>{session.turnIdCounter} turns</span></header>`
  - `<div style={{padding: var(--space-6), flex: 1, overflowY: 'auto'}}><div style={{maxWidth: 640, margin: '0 auto'}}>`
    - `<div style={{marginBottom: var(--space-6)}}><span style={{fontSize: var(--type-data), color: var(--text-3), letterSpacing: '0.05em'}}>Round 1 — what are you building?</span><h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: `var(--space-1) 0 var(--space-2)`, lineHeight: var(--type-title-lh)}}>{session.lastQuestion || 'Tell me about your project'}</h1></div>`
    - `{providerError && <div data-testid="intake-error" style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), borderRadius: var(--radius-control), fontSize: var(--type-data), marginBottom: var(--space-4)}}>{providerError}</div>}`
    - `{renderQuestion()}`
    - `<div style={{marginTop: var(--space-6), color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-mono)}}>{session.complete ? 'All required answers confirmed' : 'Answer to continue'}</div>`
  - `{session.complete && <footer style={{padding: var(--space-6), borderTop: `var(--border-1) solid var(--line)`, display: 'flex', justifyContent: 'flex-end'}}><Button variant="accent" onClick={handleApproveStack} disabled={saving || pages.length === 0}>{saving ? 'Creating project…' : 'Review page stack →'}</Button></footer>}`

**`renderQuestion()`:**
- `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-3)}}>`
  - `{currentQuestion?.why && <p style={{fontSize: var(--type-data), color: var(--text-3), margin: 0}}>{currentQuestion.why}</p>}`
  - `{options.length > 0 && <div style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}>{options.map((option) => <button key={option} data-testid={`intake-option-${option}`} onClick={() => void handleUserTurn(option)} disabled={saving} style={{minHeight: var(--target-min), padding: '0 var(--space-3)', background: var(--surface-2), color: var(--text), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-grotesk), fontSize: var(--type-control), fontWeight: var(--weight-control), cursor: saving ? 'not-allowed' : 'pointer', textAlign: 'left'}}>{option}</button>)}</div>}`
  - `<form onSubmit={(e) => { e.preventDefault(); if (!answerInput.trim()) return; void handleUserTurn(answerInput); setAnswerInput('') }} style={{display: 'flex', gap: var(--space-2)}}>`
    - `<input data-testid="intake-input" value={answerInput} onChange={(e) => setAnswerInput(e.target.value)} placeholder="Type your answer…" style={{flex: 1, minHeight: var(--target-min), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-3)', fontFamily: var(--font-grotesk), fontSize: var(--type-body)}} />`
    - `<Button variant="accent" type="submit" disabled={saving || !answerInput.trim()}>{saving ? 'Submitting…' : 'Submit'}</Button>`
  - `<button onClick={handleSkipQuestion} disabled={saving} style={{alignSelf: 'flex-start', background: 'transparent', border: 'none', color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-grotesk), cursor: saving ? 'not-allowed' : 'pointer'}}>Skip</button>`

**`renderStack()`:**
- `<div style={{minHeight: '100vh', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk), display: 'flex', flexDirection: 'column'}}>`
  - `<header style={{padding: `var(--space-4) var(--space-6)`, borderBottom: `var(--border-1) solid var(--line)`, display: 'flex', alignItems: 'center', justifyContent: 'space-between'}}><span style={{fontSize: var(--type-title), fontWeight: var(--weight-title)}}>Quil · Pages</span><Button variant="quiet" onClick={() => setStage('questions')}>Back</Button></header>`
  - `{providerError && <div data-testid="stack-error" role="alert" style={{margin: `var(--space-4) var(--space-6) 0`, padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), borderRadius: var(--radius-control), fontSize: var(--type-data)}}>{providerError}</div>}`
  - `<div style={{padding: var(--space-6), flex: 1, overflowY: 'auto'}}><div style={{maxWidth: 640, margin: '0 auto'}}>`
    - `<div style={{marginBottom: var(--space-6)}}><span style={{fontSize: var(--type-data), color: var(--text-3), letterSpacing: '0.05em'}}>Page stack</span><h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: `var(--space-1) 0 var(--space-2)`, lineHeight: var(--type-title-lh)}}>Review your pages</h1><p style={{fontSize: var(--type-body), color: var(--text-3)}}>Quil suggests pages...</p></div>`
    - `{pages.map((page, index) => (<Card padded key={page.name} style={{marginBottom: var(--space-3), border: `var(--border-1) solid var(--line)'}}><div style={{display: 'flex', alignItems: 'center', gap: var(--space-3)}}><span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono), width: 20}}>{index + 1}</span><div style={{flex: 1}}><span style={{fontSize: var(--type-body), fontWeight: var(--weight-body), color: var(--text)}}>{page.name}</span>{page.purpose && <span style={{fontSize: var(--type-data), color: var(--text-3), marginLeft: var(--space-2)}}>{page.purpose}</span>}</div><div style={{display: 'flex', gap: var(--space-1), marginLeft: 'auto'}}><button onClick={() => handleReorderUp(index)} disabled={index === 0} style={{minHeight: var(--target-icon), minWidth: var(--target-icon), background: 'transparent', border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: index === 0 ? var(--text-3) : var(--text), cursor: index === 0 ? 'not-allowed' : 'pointer', fontSize: var(--type-data), fontFamily: var(--font-grotesk), padding: '0 var(--space-1)'}}>↑</button><button onClick={() => handleReorderDown(index)} disabled={index === pages.length - 1} ...>↓</button><button onClick={() => handleEditPage(index)} style={{...color: var(--text)...}}>✎</button><button onClick={() => handleRemovePage(index)} style={{...color: var(--danger)...}}>✕</button></div></div></Card>)}`
    - `{pages.length === 0 && <div style={{color: var(--text-3), fontSize: var(--type-data), padding: var(--space-4)}}>No pages yet — create some in intake first.</div>}`
    - `<div style={{display: 'flex', gap: var(--space-2), marginBottom: var(--space-6)}}><input value={editingName} onChange={(e) => setEditingName(e.target.value)} placeholder="Page name" style={{flex: 1, minHeight: var(--target-min), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-3)', fontFamily: var(--font-grotesk), fontSize: var(--type-body)}} /><input value={editingPurpose} onChange={(e) => setEditingPurpose(e.target.value)} placeholder="Purpose (optional)" style={{flex: 1, minHeight: var(--target-min), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-3)', fontFamily: var(--font-grotesk), fontSize: var(--type-body)}} /><Button variant="accent" onClick={handleAddPage} disabled={!editingName.trim()}>Add</Button></div>`
    - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-2)}}><Chip variant={editIndex !== null ? 'accent' : 'default'}>{editIndex !== null ? 'Editing…' : 'Draft'}</Chip><span style={{fontSize: var(--type-data), color: var(--text-3)}}>New pages can be added later at any time.</span></div>`
  - `<footer style={{padding: var(--space-6), borderTop: `var(--border-1) solid var(--line)`, display: 'flex', justifyContent: 'flex-end'}}><Button variant="accent" onClick={handleApproveStack} disabled={saving || pages.length === 0}>{saving ? 'Creating project…' : 'Approve stack →'}</Button></footer>`

**`renderDone()`:**
- `<div style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk)}}>`
  - `<Card padded style={{maxWidth: 420, textAlign: 'center'}}>`
    - `<h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: '0 0 var(--space-2)'}}>Project ready</h1>`
    - `<p style={{fontSize: var(--type-body), color: var(--text-3), marginBottom: var(--space-6)}}>Your page stack is approved. Opening the workspace…</p>`
    - `<Button variant="accent" onClick={() => setStage('key')}>Start over</Button>`

**Store subscriptions:** none (creates its own `QuilStore` via `useMemo(() => new QuilStore(createProjectState('proj-intake' as never, 'Intake')), [])`; dispatches commands via `store.dispatch`).

**Local state:** `stage` (FlowStage), `session`, `providerError`, `saving`, `pages`, `editingName`, `editingPurpose`, `editIndex`, `currentQuestion`, `answerInput`.

**`provider`:** `React.useMemo(resolveIntakeProvider, [])`.

**`handleUserTurn(userTurn)` async:** `result = await step(session, userTurn, provider, store.getState().rev)`; `setSession(result.session)`; `setCurrentQuestion(result.question ?? null)`; if `result.command`, `store.dispatch(result.command)`; if `result.done`, `setStage('stack')` and `provider.suggestPages(...)`.

**`handleApproveStack()` async:** `applyCommand(state, cmd)` for `set_intake_slot`, then `add_page` × N, then `confirm_intake`; `await projectRepository.init()`; `await projectRepository.writeSnapshot(state.projectId, state)`; `navigate(`/p/${state.projectId}`)`. try/catch/finally.

**Hardcoded non-token values:** `maxWidth: 460`, `maxWidth: 420`, `maxWidth: 640` (card widths); `width: 20` (page number span); `slice(0, 12)` (suggested pages cap); `newId('proj')`.

**Event handlers:** `onClick` (Start designing, Open settings via Link, option buttons, Skip, reorder up/down, edit, remove, Add, approve stack); `onChange` (editingName, editingPurpose, answer input); `onSubmit` (answer form).

**Conditional rendering:** nested ternary for stage; `{currentQuestion?.why && <p>}`; `{options.length > 0 && <div>}`; `{providerError && <div>}`; `{session.complete && <footer>}`; `{pages.length === 0 ? ... : ...}`; `{page.purpose && <span>}`; `{editIndex !== null ? 'Editing…' : 'Draft'}`.

**List rendering:** `options.map((option) => ... key={option})`; `pages.map((page, index) => ... key={page.name})`.

**data-testid/ARIA:** data-testid="intake-flow", data-testid={`intake-option-${option}`}, data-testid="intake-input", data-testid="gate-settings", data-testid="intake-error", data-testid="stack-error"; role="alert" on stack-error.

**Async boundaries:** `handleUserTurn` (await step + suggestPages); `handleApproveStack` (applyCommand × N, projectRepository.init/writeSnapshot, navigate).

---

### INT-02 SpecFlow — src/app/intake-flow/SpecFlow.tsx

**Export:** `SpecFlow({ store })`, `SpecStage` type, `BlueprintEl` type.

**Prop signature:** `{ store: QuilStore }`

**Rendered tree** — multiple conditional returns by `stage`:

**stage === 'pick-page':**
- `<Card padded style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), height: '100%'}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), letterSpacing: '0.05em'}}>AI rail · Design</div>`
  - `<h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: 0}}>{pages.length} page{s}</h1>`
  - `<p style={{fontSize: var(--type-body), color: var(--text-3), margin: '0 0 var(--space-4)'}}>Pick a page to design...</p>`
  - `{pages.map((page) => <button key={page.id} onClick={() => handlePickPage(page.id)} style={{display: 'flex', alignItems: 'center', gap: var(--space-2), padding: `var(--space-2) var(--space-3)`, background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), fontSize: var(--type-body), fontFamily: var(--font-grotesk), cursor: 'pointer', textAlign: 'left'}}>{page.name}</button>)}`
  - `{pages.length === 0 && <div style={{color: var(--text-3), fontSize: var(--type-data), padding: var(--space-4)}}>No pages yet — create some in intake first.</div>}`

**stage === 'questions':**
- `<Card padded style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), height: '100%'}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), letterSpacing: '0.05em'}}>AI rail · {page?.name ?? 'Page'}</div>`
  - `<h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: 0}}>{question || 'What is this page for?'}</h1>`
  - `{providerError && <div data-testid="spec-error" style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), borderRadius: var(--radius-control), fontSize: var(--type-data), marginBottom: var(--space-4)}}>{providerError}</div>}`
  - `<div style={{flex: 1, minHeight: 0}}>{pageComplete ? <div style={{color: var(--ok), fontSize: var(--type-data), marginBottom: var(--space-4)}}>✓ Page answers confirmed</div> : null}</div>`
  - `<form onSubmit={handleSubmit} style={{display: 'flex', gap: var(--space-2), marginBottom: var(--space-4)}}>`
    - `<input value={pageAnswerInput} onChange={(e) => setPageAnswerInput(e.target.value)} placeholder="Type your answer…" style={{flex: 1, minHeight: var(--target-min), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-3)', fontFamily: var(--font-grotesk), fontSize: var(--type-body)}} />`
    - `<Button variant="accent" type="submit" disabled={saving || !pageAnswerInput.trim() || pageComplete}>{saving ? 'Submitting…' : 'Submit'}</Button>`
  - `<div style={{marginTop: 'auto', color: var(--text-3), fontSize: var(--type-data), fontFamily: var(--font-mono)}}>Answer to continue · nothing is asked twice</div>`

**stage === 'spec':**
- `<Card padded style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), height: '100%', overflow: 'hidden'}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), letterSpacing: '0.05em'}}>AI rail · Page spec</div>`
  - `<h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: 0}}>Blueprint</h1>`
  - `<p style={{fontSize: var(--type-body), color: var(--text-3), margin: '0 0 var(--space-4)'}}>Edit the suggested skeleton...</p>`
  - `<div style={{flex: 1, minHeight: 0, overflowY: 'auto'}}><BlueprintEditor elements={specDraftForEditor} onChange={(elements) => handleSpecChange(elements as BlueprintEl[])} onApprove={handleApproveSpec} /></div>`
  - `{providerError && <div data-testid="spec-error" style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), borderRadius: var(--radius-control), fontSize: var(--type-data)}}>{providerError}</div>}`

**stage === 'variants':**
- `<Card padded style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), height: '100%'}}>`
  - `<div style={{fontSize: var(--type-data), color: var(--text-3), letterSpacing: '0.05em'}}>AI rail · Generate</div>`
  - `<h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: 0}}>{variants.length} variant{s}</h1>`
  - `<p style={{fontSize: var(--type-body), color: var(--text-3), margin: '0 0 var(--space-4)'}}>Up to 3 alternatives. Approve one to apply it as a decision.</p>`
  - `<Button variant="accent" data-testid="generate-variants" onClick={() => void handleGenerate()} disabled={saving} style={{alignSelf: 'flex-start'}}>{saving ? 'Generating…' : variants.length > 0 ? 'Regenerate' : 'Generate variants'}</Button>`
  - `<DecisionDock variants={variants.map((v) => ({ id: v.id, name: v.name, preview: v.explanation, active: activeVariant === v.id, stale: false }))} activeVariantId={activeVariant} onPreview={() => {}} onApprove={handleApproveVariant} onReject={() => {}} onRegenerate={handleGenerate} onRebase={() => {}} />`
  - `{providerError && <div data-testid="spec-error" style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), borderRadius: var(--radius-control), fontSize: var(--type-data)}}>{providerError}</div>}`

**stage === 'done':**
- `<Card padded style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), height: '100%', alignItems: 'center', justifyContent: 'center'}}>`
  - `<span style={{color: var(--ok), fontSize: var(--type-data), fontWeight: var(--weight-control)}}>✓ Design complete</span>`
  - `<Button variant="accent" onClick={() => setStage('pick-page')}>Design another page</Button>`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**Local state:** `stage` (SpecStage), `selectedPageId`, `pageAnswers` (Map), `pageQuestions`, `pageComplete`, `providerError`, `suggestedSpec`, `specDraft`, `variants`, `activeVariant`, `saving`, `pageIntakeSession`, `pageAnswerInput`, `generationTarget`.

**`intakeProvider`:** `React.useMemo(resolveIntakeProvider, [])`; `variantProvider`: `React.useMemo<VariantProvider>(resolveVariantProvider, [])`.

**`pages`:** `React.useMemo(() => [...state.pages.values()], [state])`.

**`handlePickPage(pageId)`:** sets selectedPageId; if existing spec approved + skeleton exists → `setSuggestedSpec(existingSpec); setStage('variants')`; else `setStage('questions')`, `setPageIntakeSession(createIntakeSession())`.

**`handlePageTurn(userTurn)` async:** `result = await step(pageIntakeSession, userTurn, intakeProvider, store.getState().rev)`; `setPageIntakeSession(result.session)`; `setPageAnswers(result.session.slots)`; `setPageComplete(result.session.complete)`; if `result.command`, `store.dispatch({...result.command, scope: {kind:'page', pageId}})`; if `result.done`, `setStage('spec')`, `await suggestSpec()`.

**`suggestSpec()` async:** `intakeProvider.generatePageSpec({brief, answers, pageName})`; builds `spec` object; `validatePageSpec(spec)`; `setSuggestedSpec(spec)`; `setSpecDraft(...)`.

**`handleApproveSpec()` async:** `store.dispatch({type:'set_page_spec', ...})`; `store.dispatch({type:'approve_page_spec', ...})`; `store.dispatch({type:'instantiate_spec_skeleton', ...})`; `setStage('variants')`.

**`handleGenerate()` async:** determines targetId/componentDefId from spec; `buildVariantContext(...)`; `variantProvider.proposeVariants({context, instruction: null})`; `setVariants(candidates)`; `setActiveVariant(...)`; `setGenerationTarget({elementId, componentDefId})`.

**`handleApproveVariant(variantId)` async:** builds `patches` from variant.props; `store.dispatch({type:'apply_candidate', commandId, candidateId, componentDefId, baseRev, targetId, patches, scope: {kind:'instance', elementId}})`; `setVariants([])`; `setStage('done')`.

**Hardcoded non-token values:** none (all colours/spacing via vars); variant id prefix `var-${i+1}`; candidate id prefix `cand-${variantId}`.

**Event handlers:** `onClick` on page buttons; `onChange` on page answer input; `onSubmit` on form; `onClick` on Generate/Approve variant buttons (via DecisionDock).

**Conditional rendering:** stage-based conditional returns (5 branches); `{providerError && <div data-testid="spec-error">}`; `{pageComplete ? <div>... : null}`; `{pages.length === 0 && <div>...}`.

**List rendering:** `pages.map((page) => ... key={page.id})`.

**data-testid/ARIA:** data-testid="spec-error", data-testid="generate-variants".

**Async boundaries:** `handlePageTurn` (step, generatePageSpec); `suggestSpec` (generatePageSpec); `handleApproveSpec` (3 store.dispatch sync); `handleGenerate` (buildVariantContext, proposeVariants); `handleApproveVariant` (store.dispatch apply_candidate).

---

### INT-03 SpecPanel — src/app/intake-flow/SpecPanel.tsx

**Export:** `SpecPanel({ store, pageId, onPageChange, onApproved })`, inner `FrameRow`, `MiniButton`, `AddFrame`, `AddElement`.

**Prop signature:** `{ store: QuilStore; pageId: PageId | null; onPageChange: (id: PageId) => void; onApproved: () => void }`

**Rendered tree:**
- `<div data-testid="spec-panel" style={{display: 'flex', flexDirection: 'column', gap: var(--space-3), padding: var(--space-3), overflowY: 'auto', minHeight: 0}}>`
  - `<div style={{display: 'flex', gap: var(--space-1), flexWrap: 'wrap'}}>{pages.map((page) => <button key={page.id} data-testid={`spec-screen-${page.id}`} onClick={() => onPageChange(page.id)} aria-pressed={page.id === pageId} style={{minHeight: var(--target-min), padding: '0 var(--space-2)', background: page.id === pageId ? var(--accent) : var(--surface-2), color: page.id === pageId ? var(--accent-text) : var(--text), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-grotesk), fontSize: var(--type-data), cursor: 'pointer'}}>{page.name}</button>)}</div>`
  - `<header style={{display: 'flex', alignItems: 'baseline', justifyContent: 'space-between'}}><span style={{fontSize: var(--type-label), color: var(--text-3), textTransform: 'uppercase', letterSpacing: var(--tracking-label), fontFamily: var(--font-mono)}}>Blueprint</span>{coverage && <span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}} aria-live="polite">{coverage}</span>}</header>`
  - `{error && <div data-testid="spec-panel-error" role="alert" style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), fontSize: var(--type-data), borderRadius: var(--radius-control)}}>{error}</div>}`
  - `{!spec && <p style={{fontSize: var(--type-body), color: var(--text-3)}}>No blueprint for this screen yet...</p>}`
  - `{spec && (<>...})`
    - `<div style={{display: 'flex', gap: var(--space-2)}}>`
      - `<Button variant={editing ? 'accent' : 'quiet'} data-testid="spec-edit-toggle" onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit spec'}</Button>`
      - `<Button variant="accent" data-testid="spec-approve" onClick={approve}>Approve blueprint</Button>`
    - `</div>`
    - `{quality.length > 0 && <div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>{quality.map((issue) => <span key={`${issue.rule}-${issue.target}`} style={{fontSize: var(--type-data), color: var(--warn)}}>⚠ {issue.message}</span>)}</div>}`
    - `{spec.sections.map((section, index) => <FrameRow key={section.key} section={section} editing={editing} index={index} total={spec.sections.length} onEdit={(ops) => dispatchOps(ops)} />)}`
    - `{editing && <AddFrame onAdd={(key, role, purpose) => dispatchOps([{op: 'add_section', afterKey: ..., section: {key, role, purpose, goal: purpose, layout: 'stack', emphasis: 'primary', elements: [{key: `${key}-title`, kind: 'heading', purpose, required: true}]}}])} />}`

**`FrameRow({ section, editing, index, total, onEdit })`:**
- `<div data-testid={`spec-frame-${section.key}`} style={{border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), background: var(--surface-1), padding: `var(--space-2) var(--space-3)`, display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>`
  - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-2)}}><span style={{fontSize: var(--type-body), color: var(--text), fontWeight: var(--weight-body)}}>{label}</span><span style={{fontSize: var(--type-data), color: var(--text-3), fontFamily: var(--font-mono)}}>{section.elements.length} · {kindSummary}</span><span style={{marginLeft: 'auto', fontSize: var(--type-data), fontFamily: var(--font-mono), color: STATUS_COLOR[section.status] ?? 'var(--text-3)'}}>{STATUS_LABEL[section.status] ?? section.status}</span></div>`
  - `{!editing && <span style={{fontSize: var(--type-data), color: var(--text-3)}}>{section.purpose}</span>}`
  - `{editing && (<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-2)}}>`
    - `<div style={{display: 'flex', gap: var(--space-1)}}>`
      - `<input value={purpose} onChange={(e) => setPurpose(e.target.value)} onBlur={() => { if (purpose !== section.purpose) onEdit([{op: 'update_section', key: section.key, patch: {purpose}}]) }} aria-label={`Purpose of ${label}`} style={{flex: 1, minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-2)', fontFamily: var(--font-grotesk), fontSize: var(--type-data)}} />`
      - `<select value={section.layout ?? ''} onChange={(e) => onEdit([{op: 'update_section', key: section.key, patch: {layout: e.target.value}}])} aria-label={`Layout of ${label}`} style={{minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), fontFamily: var(--font-grotesk), fontSize: var(--type-data)}}><option value="">no layout</option>{layoutArchetypes.map((layout) => <option key={layout} value={layout}>{layout}</option>)}</select>`
      - `<select value={section.emphasis ?? ''} onChange={(e) => onEdit([{op: 'update_section', key: section.key, patch: {emphasis: e.target.value}}])} aria-label={`Emphasis of ${label}`} style={{minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), fontFamily: var(--font-grotesk), fontSize: var(--type-data)}}><option value="">no emphasis</option>{emphasisLevels.map((emphasis) => <option key={emphasis} value={emphasis}>{emphasis}</option>)}</select>`
    - `</div>`
    - `<div style={{display: 'flex', gap: var(--space-1), flexWrap: 'wrap'}}>`
      - `<MiniButton label="↑" disabled={index === 0} onClick={() => onEdit([{op: 'move_section', key: section.key, afterKey: null}])} testId={`spec-move-top-${section.key}`} />`
      - `<MiniButton label="↓" disabled={index === total - 1} onClick={() => onEdit([{op: 'move_section', key: section.key, afterKey: section.key}])} testId={`spec-move-down-${section.key}`} />`
      - `<MiniButton label="Elements" onClick={() => setOpen(!open)} testId={`spec-elements-${section.key}`} />`
      - `<MiniButton label="✕" onClick={() => onEdit([{op: 'remove_section', key: section.key}])} testId={`spec-remove-${section.key}`} />`
    - `</div>`
    - `{open && (<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>{section.elements.map((element) => (<div key={element.key} style={{display: 'flex', alignItems: 'center', gap: var(--space-2)}}><span style={{fontSize: var(--type-data), color: var(--text), fontFamily: var(--font-mono)}}>{element.kind}</span><span style={{fontSize: var(--type-data), color: var(--text-3), flex: 1}}>{element.purpose}</span><MiniButton label={element.required ? 'required' : 'optional'} onClick={() => onEdit([{op: 'update_element', sectionKey: section.key, key: element.key, patch: {required: !element.required}}])} testId={`spec-required-${section.key}-${element.key}`} /><MiniButton label="✕" onClick={() => onEdit([{op: 'remove_element', sectionKey: section.key, key: element.key}])} testId={`spec-remove-el-${section.key}-${element.key}`} /></div>))}<AddElement sectionKey={section.key} onAdd={(element) => onEdit([{op: 'add_element', sectionKey: section.key, afterKey: null, element}])} /></div>)}`

**`MiniButton({ label, onClick, disabled, testId })`:** `<button data-testid={testId} onClick={onClick} disabled={disabled} style={{minHeight: var(--target-min), padding: '0 var(--space-2)', background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: disabled ? var(--text-3) : var(--text), fontFamily: var(--font-mono), fontSize: var(--type-data), cursor: disabled ? 'not-allowed' : 'pointer'}}>{label}</button>`

**`AddFrame({ onAdd })`:** `<div style={{display: 'flex', gap: var(--space-1), flexWrap: 'wrap'}}><input value={key} onChange={(e) => setKey(e.target.value)} placeholder="frame-key" aria-label="New frame key" style={{width: 120, minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-2)', fontFamily: var(--font-mono), fontSize: var(--type-data)}} /><select value={role} onChange={(e) => setRole(e.target.value)} aria-label="New frame role" style={{minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), fontFamily: var(--font-grotesk), fontSize: var(--type-data)}}>{sectionRoles.map((r) => <option key={r} value={r}>{r}</option>)}</select><input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="What is this frame for?" aria-label="New frame purpose" style={{flex: 1, minWidth: 140, minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-2)', fontFamily: var(--font-grotesk), fontSize: var(--type-data)}} /><MiniButton label="Add frame" disabled={!valid} onClick={() => { onAdd(key.trim(), role, purpose.trim()); setKey(''); setPurpose('') }} testId="spec-add-frame" /></div>`

**`AddElement({ sectionKey, onAdd })`:** `<div style={{display: 'flex', gap: var(--space-1)}}><input value={key} onChange={(e) => setKey(e.target.value)} placeholder="element-key" aria-label={`New element key in ${sectionKey}`} style={{width: 120, minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-2)', fontFamily: var(--font-mono), fontSize: var(--type-data)}} /><input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder="What is it for?" aria-label={`New element purpose in ${sectionKey}`} style={{flex: 1, minHeight: var(--target-min), background: var(--surface-2), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-2)', fontFamily: var(--font-grotesk), fontSize: var(--type-data)}} /><MiniButton label="Add element" disabled={!valid} onClick={() => { onAdd({key: key.trim(), kind: 'text', purpose: purpose.trim(), required: false}); setKey(''); setPurpose('') }} testId={`spec-add-element-${sectionKey}`} /></div>`

**Store subscriptions:** `useSyncExternalStore<ProjectState>((cb) => store.subscribe(cb), () => store.getSnapshot())`.

**Local state:** `editing` (default false), `error` (default null).

**`dispatchOps(ops)`:** `store.dispatch({type:'edit_page_spec', commandId: newCommandId('edit-spec'), baseRev: state.rev, pageId, baseSpecVersion: spec.version, ops})`.

**`approve()`:** `store.dispatch({type:'approve_page_spec', commandId: newCommandId('approve-spec'), baseRev: state.rev, pageId, baseSpecVersion: spec.version})`; `onApproved()`.

**Hardcoded non-token values:** `width: 120`, `minWidth: 140` on AddFrame/AddElement inputs; `key={page.name}` (uses name as key, not id); `valid` regex `/^[a-z][a-z0-9-]{0,31}$/`.

**Event handlers:** `onClick` on screen buttons; `onClick={setEditing(!editing)}`; `onClick={approve}`; `onBlur` on purpose input (→ onEdit); `onChange` on layout/emphasis selects; `onClick` on MiniButtons (move, elements toggle, remove section, required toggle, remove element, add frame, add element); `onChange` on key/purpose inputs in AddFrame/AddElement.

**Conditional rendering:** `{error && <div role="alert">}`; `{!spec && <p>}`; `{spec && (<>...})`; `{quality.length > 0 && <div>}`; `{editing && <AddFrame>}`; `{!editing && <span>purpose</span>}`; `{editing && <div>editor</div>}`; `{open && <div>elements list</div>}`; `{element.required ? 'required' : 'optional'}`.

**List rendering:** `pages.map((page) => ... key={page.id})`; `quality.map((issue) => ... key={`${issue.rule}-${issue.target}`})`; `spec.sections.map((section, index) => ... key={section.key})`; `section.elements.map((element) => ... key={element.key})`; `layoutArchetypes.map(...)`, `emphasisLevels.map(...)`, `sectionRoles.map(...)`.

**data-testid/ARIA:** data-testid="spec-panel", data-testid={`spec-screen-${page.id}`}, data-testid="spec-panel-error", data-testid="spec-edit-toggle", data-testid="spec-approve", data-testid={`spec-frame-${section.key}`}, data-testid={`spec-move-top-${section.key}`}, data-testid={`spec-move-down-${section.key}`}, data-testid={`spec-elements-${section.key}`}, data-testid={`spec-remove-${section.key}`}, data-testid={`spec-required-${section.key}-${element.key}`}, data-testid={`spec-remove-el-${section.key}-${element.key}`}, data-testid="spec-add-frame", data-testid={`spec-add-element-${sectionKey}`}; aria-pressed={page.id === pageId}; aria-label on inputs/selects; role="alert" on error.

---

## AREA: PAGES (src/pages/)

### PAG-01 Landing — src/pages/Landing.tsx (default export)

**Export:** `Landing` (default).

**Rendered tree:**
- `<div style={{minHeight: '100vh', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk), lineHeight: var(--type-body-lh), display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'}}>`
  - `<div style={{textAlign: 'center', padding: `var(--space-8) var(--space-4)'}}>`
    - `<div style={{display: 'inline-flex', alignItems: 'center', gap: var(--space-2), marginBottom: var(--space-6)}}><FeatherPen size={40} /><span style={{fontSize: var(--type-title), fontFamily: var(--font-grotesk), fontWeight: var(--weight-title), color: var(--text)}}>Quil</span></div>`
    - `<h1 style={{fontSize: var(--type-display), fontFamily: var(--font-grotesk), fontWeight: var(--weight-title), margin: '0 0 var(--space-6)', lineHeight: var(--type-display-lh), maxWidth: 640, marginLeft: 'auto', marginRight: 'auto'}}>Decide once. Quil remembers.</h1>`
    - `<p style={{fontSize: var(--type-body), color: var(--text-2), maxWidth: 640, margin: '0 auto var(--space-6)'}}>Every approved design decision is remembered...</p>`
    - `<div style={{display: 'flex', gap: var(--space-3), justifyContent: 'center', flexWrap: 'wrap'}}>{NAV_ACTIONS.map((action) => <Link key={action.label} to={action.href}><Button variant={action.href === '/new' ? 'accent' : 'quiet'}>{action.label}</Button></Link>)}</div>`

**Store subscriptions:** none.

**Event handlers:** none (Link handles navigation).

**Hardcoded non-token values:** `maxWidth: 640` (two places); `padding: var(--space-8) var(--space-4)` (--space-8 not defined in tokens; --space-6 max is 32px — undefined token usage); `FeatherPen size={40}`.

**Conditional rendering:** none.

**List rendering:** `NAV_ACTIONS.map((action) => ... key={action.label})`.

**data-testid/ARIA:** none.

---

### PAG-02 Projects — src/pages/Projects.tsx (default export)

**Export:** `Projects` (default).

**Rendered tree:**
- `<div style={{minHeight: '100vh', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk)}}>`
  - `<header style={{padding: `var(--space-4) var(--space-8)`, display: 'flex', alignItems: 'center', gap: var(--space-3), borderBottom: `var(--border-1) solid var(--line)'}}>`
    - `<div style={{display: 'inline-flex', alignItems: 'center', gap: var(--space-2)}}><FeatherPen size={24} /><span style={{fontSize: var(--type-title), fontFamily: var(--font-grotesk), fontWeight: var(--weight-title)}}>Quil</span></div>`
    - `<span style={{flex: 1}} />`
  - `<div style={{padding: var(--space-8')}}>`
    - `<div style={{display: 'flex', alignItems: 'center', gap: var(--space-3), marginBottom: var(--space-6)}}><h1 style={{fontSize: var(--type-display), fontFamily: var(--font-grotesk), fontWeight: var(--weight-title)}}>Projects</h1><Button variant="accent" onClick={handleNewProject}>New project</Button></div>`
    - `{error && <div style={{padding: `var(--space-2) var(--space-3)`, background: var(--surface-2), border: `var(--border-1) solid var(--danger)`, color: var(--text), fontSize: var(--type-body), marginBottom: var(--space-6), borderRadius: var(--radius-panel)}}>{error}</div>}`
    - `{projects.length === 0 ? <Card padded style={{maxWidth: 500, textAlign: 'center'}}><span style={{color: var(--text-3), fontSize: var(--type-body)}}>No projects yet. Create your first one.</span></Card> : <div style={{maxWidth: 700}}><table style={{width: '100%', borderCollapse: 'collapse'}}><thead><tr style={{textAlign: 'left', borderBottom: 'var(--border-1) solid var(--line)', marginBottom: var(--space-2)}}><th style={{padding: 'var(--space-2) 0', fontSize: var(--type-label), color: var(--text-3), fontWeight: var(--weight-label)}}>Project</th><th style={{padding: 'var(--space-2) 0', fontSize: var(--type-label), color: var(--text-3), fontWeight: var(--weight-label)}}>&nbsp;</th></tr></thead><tbody>{projects.map((project: ProjectSummary) => <tr key={project.id} style={{borderBottom: 'var(--border-1) solid var(--surface-3)'}}><td style={{padding: 'var(--space-3) 0', fontSize: var(--type-body), color: var(--text)}}>{project.name}</td><td style={{padding: 'var(--space-3) 0'}}><button onClick={() => handleOpen(project.id)} style={{background: 'transparent', border: 'none', color: var(--accent), fontSize: var(--type-body), fontFamily: var(--font-grotesk), fontWeight: var(--weight-body), cursor: 'pointer', padding: `0 var(--space-2)'}}>Open</button></td></tr>)}</tbody></table></div>}`

**Store subscriptions:** none (uses `projectRepository.listProjects()` directly in useEffect, not the QuilStore).

**`useEffect` (mount):** `projectRepository.listProjects().then((list) => { if (mounted) setProjects(list) }, (err) => { if (mounted) setError(...) })`; cleanup sets `mounted = false`.

**Event handlers:** `handleNewProject` → `navigate('/new')`; `handleOpen(id)` → `navigate(\`/p/${id}\`)`; `onClick` on Open buttons.

**Hardcoded non-token values:** `maxWidth: 500`, `maxWidth: 700`; `borderCollapse: 'collapse'`; `&nbsp;` entity in th.

**Conditional rendering:** `{error && <div>}`; `{projects.length === 0 ? <Card>... : <div>table...</div>}`.

**List rendering:** `projects.map((project) => ... key={project.id})`.

**data-testid/ARIA:** none.

**Async boundaries:** mount — `projectRepository.listProjects()`.

---

### PAG-03 Settings — src/pages/Settings.tsx (default export)

**Export:** `Settings` (default).

**Rendered tree:**
- `<div style={{minHeight: '100vh', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk)}}>`
  - `<header style={{padding: `var(--space-4) var(--space-8)`, display: 'flex', alignItems: 'center', gap: var(--space-3), borderBottom: 'var(--border-1) solid var(--line)'}}><span style={{fontSize: var(--type-title), fontWeight: var(--weight-title)}}>Quil</span><span style={{flex: 1}} /></header>`
  - `<div style={{padding: var(--space-8), maxWidth: 640}}>`
    - `<h1 style={{fontSize: var(--type-display), fontFamily: var(--font-grotesk), fontWeight: var(--weight-title), margin: '0 0 var(--space-2)'}}>Settings</h1>`
    - `<p style={{fontSize: var(--type-body), color: var(--text-3), margin: '0 0 var(--space-8)'}}>Bring your own provider...</p>`
    - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-4)}}>`
      - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>`
        - `<label htmlFor="byok-key" style={{fontSize: var(--type-label), color: var(--text-2), textTransform: 'uppercase', letterSpacing: var(--tracking-label)}}>API key</label>`
        - `<input id="byok-key" data-testid="settings-key" type="password" autoComplete="off" value={apiKey} onChange={(e) => { setApiKey(e.target.value); setSaved(false) }} placeholder="sk-…" style={{minHeight: var(--target-min), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-3)', fontFamily: var(--font-mono), fontSize: var(--type-body)}} />`
      - `<div style={{display: 'flex', flexDirection: 'column', gap: var(--space-1)}}>`
        - `<label htmlFor="byok-url" ...>Provider endpoint</label>`
        - `<input id="byok-url" data-testid="settings-endpoint" value={baseUrl} onChange={(e) => { setBaseUrl(e.target.value); setSaved(false) }} placeholder="https://your-provider.example.com" style={{minHeight: var(--target-min), background: var(--surface-1), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), color: var(--text), padding: '0 var(--space-3)', fontFamily: var(--font-mono), fontSize: var(--type-body)}} />`
        - `<span style={{fontSize: var(--type-data), color: var(--text-3)}}>{trimmedUrl.length > 0 && !urlValid ? 'Must be an absolute http(s) URL.' : 'A full URL, e.g. https://… — no path needed.'}</span>`
      - `<div style={{display: 'flex', gap: var(--space-2), alignItems: 'center'}}>`
        - `<button data-testid="settings-save" onClick={handleSave} disabled={!canSave} style={{minHeight: var(--target-min), padding: '0 var(--space-4)', background: canSave ? var(--accent) : var(--surface-2), color: canSave ? var(--accent-text) : var(--text-3), border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-grotesk), fontSize: var(--type-control), fontWeight: var(--weight-control), cursor: canSave ? 'pointer' : 'not-allowed'}}>Save</button>`
        - `<button data-testid="settings-clear" onClick={handleClear} style={{minHeight: var(--target-min), padding: '0 var(--space-3)', background: 'transparent', border: `var(--border-1) solid var(--line)`, borderRadius: var(--radius-control), fontFamily: var(--font-grotesk), fontSize: var(--type-control), color: var(--danger), cursor: 'pointer'}}>Clear</button>`
        - `<span aria-live="polite" data-testid="settings-status" style={{fontSize: var(--type-data), color: saved ? var(--ok) : var(--text-3)}}>{saved ? 'Provider configured' : 'Not configured — using the mock provider'}</span>`

**Store subscriptions:** none (uses `getStoredProviderConfig`/`setStoredProviderConfig` from `../app/byok` — localStorage-based, not QuilStore).

**Local state:** `apiKey`, `baseUrl`, `saved` (initialized `stored !== null`).

**`handleSave()`:** `setStoredProviderConfig({apiKey: trimmedKey, baseUrl: trimmedUrl})`; `setSaved(true)` (guarded by `canSave`).

**`handleClear()`:** `setStoredProviderConfig(null)`; `setApiKey('')`; `setBaseUrl('')`; `setSaved(false)`.

**Hardcoded non-token values:** `maxWidth: 640`; `urlValid = /^https?:\/\/[^\s]+$/` regex; `type="password"`; `autoComplete="off"`.

**Event handlers:** `onChange` on both inputs; `onClick={handleSave}` on Save; `onClick={handleClear}` on Clear.

**Conditional rendering:** `{trimmedUrl.length > 0 && !urlValid ? 'Must be...' : 'A full URL...'}`; `{saved ? 'Provider configured' : 'Not configured...'}`; `disabled={!canSave}`; background/color ternaries on Save button.

**List rendering:** none.

**data-testid/ARIA:** data-testid="settings-key", data-testid="settings-endpoint", data-testid="settings-save", data-testid="settings-clear", data-testid="settings-status"; aria-live="polite" on status span; htmlFor on labels.

---

### PAG-04 Workspace — src/pages/Workspace.tsx

**Export:** `Workspace` (route component).

**Rendered tree:**
- **Invalid id branch:** `<div role="alert" data-testid="workspace-invalid-id" style={{minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: var(--bg), color: var(--text), fontFamily: var(--font-grotesk)}}><Card padded style={{maxWidth: 480}}><h1 style={{fontSize: var(--type-title), fontWeight: var(--weight-title), margin: '0 0 var(--space-2)'}}>Invalid project link</h1><p style={{fontSize: var(--type-body), color: var(--text-3), margin: '0 0 var(--space-4)'}}>The project id in the URL does not match the expected format...</p><Link to="/projects"><Button variant="accent">Back to projects</Button></Link></Card></div>`
- **Valid:** `<Shell key={projectId} projectId={projectId} />`

**Store subscriptions:** none (Shell creates its own store).

**Event handlers:** none (Link handles navigation).

**Hardcoded non-token values:** `maxWidth: 480` on Card.

**Conditional rendering:** `if (!parsed.success) return <invalid id screen>` else `<Shell>`.

**List rendering:** none.

**data-testid/ARIA:** data-testid="workspace-invalid-id"; role="alert".

---

## SUMMARY OF NON-TOKEN HARDCODINGS (token-contract watchlist)

| File | Value | Location |
|------|-------|----------|
| `ToggleGroup.tsx` | `padding: 'var(--space-0-5)'` | wrapper style — `--space-0-5` not in tokens.css |
| `ToggleGroup.tsx` | `color: isActive ? 'var(--accent-ink)' : ...` | `--accent-ink` not in tokens.css |
| `Input.tsx` | `fontSize: 'var(--type-base)'` | `--type-base` not in tokens.css (tokens define `--type-body`) |
| `Switch.tsx` | `width: 36, height: 20, borderRadius: 20` | track geometry |
| `Switch.tsx` | `top: 2, left: 16|2, width: 16, height: 16, borderRadius: '50%'` | thumb geometry |
| `Popover.tsx` | `+6, -8, <8, -8` offsets | positioning math in useEffect |
| `Tooltip.tsx` | `setTimeout(..., 150)` | 150ms vs --duration-fast 120ms |
| `Tooltip.tsx` | `+8/-8` offsets | positioning math |
| `CanvasCard.tsx` | `minHeight: 80`, `minHeight: 120`, `width: '80%'`, `minHeight: 160`, `maxWidth: 1200`, `scale(${zoom/100})` | raw px |
| `Shell.tsx` | `paddingTop: 48` | raw number (--topbar-height is 48px) |
| `Shell.tsx` | separator `width: 4`, inner `width: 1` | raw px |
| `TopBar.tsx` | `height: 48` | raw number |
| `TopBar.tsx` | `minHeight: 36, minWidth: 44` | 36 not a token |
| `TopBar.tsx` | `maxWidth: '160px'`, `zIndex: 100`, `width: 6, height: 20` | raw px/zIndex |
| `ZoomRow.tsx` | `minWidth: '48px'`, clamp 25/200/100 | raw |
| `Lock.tsx` | `width: 20, height: 20` | raw px |
| `ScreenTabs.tsx` | `width: 8, height: 8`, `maxHeight: '200px'`, `zIndex: 50`, `top: '100%'` | raw |
| `LayersPanel.tsx` | `paddingLeft: row.depth * 12` | raw px per depth |
| `Inspector.tsx` | `opacity: dimmed ? 0.55 : 1`, `gap: 2` | raw opacity/number |
| `GeneratePanel.tsx` | `MAX_INSTRUCTION_CHARS = 280` | raw cap |
| `SpecPanel.tsx` | `width: 120`, `minWidth: 140` | raw px |
| `Projects.tsx` | `maxWidth: 500`, `maxWidth: 700` | raw px |
| `Settings.tsx` | `maxWidth: 640` | raw px |
| `Workspace.tsx` | `maxWidth: 480` | raw px |
| `Landing.tsx` | `padding: 'var(--space-8) var(--space-4)'` | `--space-8` not in tokens.css |

**No `dangerouslySetInnerHTML`, no `eval`/`Function`, no string-built CSS/HTML, no hex colour literals in components** (all colours reference `var(--*)`). All untrusted text renders as text nodes. No `React.createPortal` portals found — overlays (Popover, Tooltip, ScreenTabs overflow) use absolute positioning with `zIndex: 50`.

---

## DATA-TESTID / ARIA INVENTORY (concise)

data-testid values: `feather-pen` (FeatherPen), `canvas-card`/`canvas-generate` (CanvasCard), `quick-tool-${id}` (ToolStrip), `inspector` + `inspector-empty` + `field-*` + `inspector-group-*` + `inspector-toggle-*` + `inspector-decisions` + `inline-error` + `inspector-duplicate` + `inspector-delete` (Inspector), `layers-panel` + `layer-row-*` + `layer-select-*` + `layer-up-*` + `layer-down-*` (LayersPanel), `generate-panel` + `generate-target-*` + `generate-instruction` + `generate-run` + `generate-error` + `generate-scope-*` (GeneratePanel), `decision-list` + `contradiction-*` + `contradiction-fix-*` + `decision-row-*` (DecisionList), `spec-panel` + `spec-screen-*` + `spec-panel-error` + `spec-edit-toggle` + `spec-approve` + `spec-frame-*` + `spec-move-top-*` + `spec-move-down-*` + `spec-elements-*` + `spec-remove-*` + `spec-required-*` + `spec-remove-el-*` + `spec-add-frame` + `spec-add-element-*` (SpecPanel), `spec-error` + `generate-variants` (SpecFlow), `intake-flow` + `intake-option-*` + `intake-input` + `gate-settings` + `intake-error` + `stack-error` (IntakeFlow), `settings-key` + `settings-endpoint` + `settings-save` + `settings-clear` + `settings-status` (Settings), `workspace-invalid-id` (Workspace).

ARIA attributes: `role="radiogroup"`, `aria-label="Scope"`, `role="radio"`, `aria-checked` (ToggleGroup); `role="switch"` (Switch); `aria-expanded` (Collapsible, Inspector toggles); `aria-pressed` (ToolStrip, ScreenTab/layers/Inspector segmented); `aria-label` (many inputs/selects/buttons); `aria-hidden="true"` (FeatherPen, AIRail dot, Inspector chevrons, contradiction icons); `aria-live="polite"` (ZoomRow, GeneratePanel counter, AIRail footer, DecisionList affected count, Settings status); `role="alert"` (Inspector error, SpecPanel error, IntakeFlow stack-error, Workspace invalid-id).

---

## STORE SUBSCRIPTION SUMMARY (useSyncExternalStore)

Components subscribing to `QuilStore`: `CanvasCol`, `CanvasCard`, `DesignRail`, `AIRail`, `ToolStrip`, `Inspector`, `LayersPanel`, `GeneratePanel`, `DecisionList`, `SpecFlow`, `SpecPanel`, `TopBar` (via useState+subscribe hybrid). All use `(cb) => store.subscribe(cb)` + `() => store.getSnapshot()`.

---

## ASYNC BOUNDARIES SUMMARY

- `QuilStore.init()` — IndexedDB via `projectRepository` (init/ensureLeader/load/writeSnapshot), 300ms debounced flush.
- `GeneratePanel.generate()` — `resolveVariantProvider().proposeVariants()`.
- `SpecFlow.handlePageTurn()` — `step()`, `intakeProvider.generatePageSpec()`.
- `SpecFlow.handleApproveSpec()` — 3 sequential `store.dispatch` (set_page_spec, approve_page_spec, instantiate_spec_skeleton).
- `SpecFlow.handleGenerate()` — `buildVariantContext()`, `variantProvider.proposeVariants()`.
- `SpecFlow.handleApproveVariant()` — `store.dispatch(apply_candidate)`.
- `IntakeFlow.handleUserTurn()` — `step()`, `provider.suggestPages()`.
- `IntakeFlow.handleApproveStack()` — `applyCommand` × (1 + N + 1), `projectRepository.init()`, `writeSnapshot`, `navigate`.
- `Projects` mount — `projectRepository.listProjects()`.
- `TopBar` — `store.init()` (via Shell), `store.subscribe`/`onSaveStatus`.

---

## PORTAL/OVERLAY SUMMARY

No `React.createPortal` calls exist. Overlays are absolutely-positioned `<div>`s rendered inline:
- `Popover` — `position: 'absolute'`, `zIndex: 50`, gated by `{open && ...}`, positioned via `getBoundingClientRect` in `useEffect`.
- `Tooltip` — `position: 'absolute'`, `zIndex: 50`, gated by `{isOpen && show && ...}`, 150ms show delay, positioned via `useEffect`.
- `ScreenTabs` overflow list — `position: 'absolute', top: '100%', zIndex: 50`, gated by `{overflowOpen && ...}`.
- `TopBar` — `position: 'fixed', zIndex: 100` (chrome, not an overlay).

No modals, no dialogs, no focus-trap components found.

---

## RESPONSIVE BEHAVIOR SUMMARY

- `tokens.css`: `@media (prefers-color-scheme: light)` and `@media (prefers-reduced-motion: reduce)` only.
- Components use fixed shell layout (2fr/1fr-ish via resizable panels, desktop-first per UI contract). No viewport-based `@media` queries or `window.innerWidth` className conditionals in components (Popover/Tooltip use `window.innerWidth` for clamping, not for responsive layout).
- `Landing` uses `minHeight: '100vh'`, centered flex, `flexWrap: 'wrap'`, `maxWidth: 640` — fluid but no explicit breakpoints.
- Landing/Sign-in responsive-to-360px claim in UI contract is not implemented via media queries in source.
