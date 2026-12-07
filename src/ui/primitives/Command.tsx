// src/ui/primitives/Command.tsx
// Command menu — a searchable, keyboard-navigable listbox (shadcn's Command
// pattern) built on cmdk, styled with the repo's CSS-var design tokens.
// Used for comboboxes (search-select with free-text fallback) and pickers.
//
// Keyboard: ArrowUp/ArrowDown move the highlight, Enter selects, Esc is
// handled by the surrounding Popover. cmdk owns the filtering logic.
import * as React from 'react'
import { Command as Cmdk } from 'cmdk'

const itemStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 'var(--space-2)',
  minHeight: 'var(--hit-area)',
  padding: '0 var(--space-2)',
  borderRadius: 'var(--radius-control)',
  fontSize: 'var(--type-body)',
  color: 'var(--text)',
  cursor: 'pointer',
}

const listStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 'var(--space-1)',
  overflowY: 'auto',
  maxHeight: 'var(--popover-list-max-h)',
}

export function Command({
  children,
  ...props
}: React.ComponentProps<typeof Cmdk>): React.ReactElement {
  return (
    <Cmdk
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-2)',
        minWidth: 'var(--popover-min)',
      }}
      {...props}
    >
      {children}
    </Cmdk>
  )
}

function CommandInput(props: React.ComponentProps<typeof Cmdk.Input>): React.ReactElement {
  return (
    <Cmdk.Input
      autoComplete="off"
      spellCheck={false}
      style={{
        minHeight: 'var(--control-height-lg)',
        padding: '0 var(--space-3)',
        borderRadius: 'var(--radius-control)',
        border: 'var(--border-width) solid var(--border)',
        background: 'var(--panel)',
        color: 'var(--text)',
        fontSize: 'var(--type-body)',
        width: '100%',
        boxSizing: 'border-box',
      }}
      {...props}
    />
  )
}

function CommandList(props: React.ComponentProps<typeof Cmdk.List>): React.ReactElement {
  return <Cmdk.List style={listStyle} {...props} />
}

function CommandEmpty(props: React.ComponentProps<typeof Cmdk.Empty>): React.ReactElement {
  return (
    <Cmdk.Empty
      style={{
        padding: 'var(--space-2)',
        fontSize: 'var(--type-data)',
        color: 'var(--text-secondary)',
      }}
      {...props}
    />
  )
}

function CommandGroup(props: React.ComponentProps<typeof Cmdk.Group>): React.ReactElement {
  return (
    <Cmdk.Group
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}
      {...props}
    />
  )
}

function CommandItem(props: React.ComponentProps<typeof Cmdk.Item>): React.ReactElement {
  // cmdk marks the highlighted item with data-selected/aria-selected on the
  // rendered element; a persistent "current value" highlight is caller-driven
  // via a style prop.
  return <Cmdk.Item style={{ ...itemStyle, ...props.style }} {...props} />
}

Command.Input = CommandInput
Command.List = CommandList
Command.Empty = CommandEmpty
Command.Group = CommandGroup
Command.Item = CommandItem
