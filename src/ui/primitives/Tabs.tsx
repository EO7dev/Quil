// src/ui/primitives/Tabs.tsx
// Tab strip — active tab uses accent fill with accent-ink label; inactive
// uses text-2. Bottom 3px border indicates active state.
// Context-based, controlled by parent.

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

  return (
    <button
      onClick={() => context.onValueChange(value)}
      className={className}
      style={{
        padding: `var(--space-2) var(--space-3)`,
        background: isActive ? 'var(--accent)' : 'transparent',
        color: isActive ? 'var(--accent-on-accent)' : 'var(--text-secondary)',
        border: 'none',
        borderBottom: isActive ? 'var(--focus-width) solid var(--accent)' : 'none',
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
