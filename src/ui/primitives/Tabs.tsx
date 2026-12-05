// src/ui/primitives/Tabs.tsx (CMP-012 DockTabs engine)
// Context-based tab strip. Selected tab: --selected fill + --text + 2px
// --accent bottom edge + aria-selected (never colour alone). ArrowLeft/Right
// move between tabs (roving tabindex). Inactive labels are --text-secondary
// (7.83–9.80:1 on their fills — contrast-check verified).
import * as React from 'react'

interface TabsProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string
  onValueChange: (value: string) => void
  children: React.ReactNode
}

type TabsListProps = React.HTMLAttributes<HTMLDivElement>

interface TabsTriggerProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  value: string
  children: React.ReactNode
}

interface TabsContentProps extends React.HTMLAttributes<HTMLDivElement> {
  value: string
  children: React.ReactNode
}

const TabsContext = React.createContext<{
  value: string
  onValueChange: (value: string) => void
}>({
  value: '',
  onValueChange: () => {},
})

export function Tabs({
  value,
  onValueChange,
  children,
  className,
}: TabsProps): React.ReactElement {
  return (
    <TabsContext.Provider value={{ value, onValueChange }}>
      <div className={className}>{children}</div>
    </TabsContext.Provider>
  )
}

export function TabsList({ className, children }: TabsListProps): React.ReactElement {
  return (
    <div
      role="tablist"
      className={className}
      style={{
        display: 'flex',
        borderBottom: `1px solid var(--border)`,
        gap: 'var(--space-1)',
        paddingBottom: 'var(--space-1)',
      }}
    >
      {children}
    </div>
  )
}

export function TabsTrigger({
  value,
  children,
  className,
  ...props
}: TabsTriggerProps): React.ReactElement {
  const context = React.useContext(TabsContext)
  const isActive = value === context.value
  const listRef = React.useRef<HTMLButtonElement | null>(null)

  const move = (dir: 1 | -1) => {
    const list = listRef.current?.parentElement
    if (!list) return
    const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const idx = tabs.findIndex((t) => t === document.activeElement)
    const next = tabs[(idx + dir + tabs.length) % tabs.length]
    next?.focus()
  }

  return (
    <button
      ref={listRef}
      role="tab"
      aria-selected={isActive}
      tabIndex={isActive ? 0 : -1}
      onClick={() => context.onValueChange(value)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') { e.preventDefault(); move(1) }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1) }
      }}
      className={className}
      style={{
        padding: `var(--space-2) var(--space-3)`,
        background: isActive ? 'var(--selected)' : 'transparent',
        color: isActive ? 'var(--text)' : 'var(--text-secondary)',
        border: 'none',
        borderBottom: isActive
          ? 'var(--focus-width) solid var(--accent)'
          : 'var(--focus-width) solid transparent',
        fontFamily: 'var(--font-sans)',
        fontSize: 'var(--type-control)',
        fontWeight: 'var(--weight-control)',
        letterSpacing: 'var(--tracking-label)',
        textTransform: 'uppercase',
        cursor: 'pointer',
        ...props,
      }}
    >
      {children}
    </button>
  )
}

export function TabsContent({
  value,
  children,
  className,
  ...props
}: TabsContentProps): React.ReactElement {
  const context = React.useContext(TabsContext)
  return (
    <div
      role="tabpanel"
      className={className}
      style={{
        paddingTop: 'var(--space-3)',
        display: value === context.value ? 'block' : 'none',
        ...props,
      }}
    >
      {children}
    </div>
  )
}
