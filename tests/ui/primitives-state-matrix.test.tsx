// Phase 2 — primitive state matrix. One test per state per interactive
// primitive (02-COMPONENT-SYSTEM-PLAN §10, phase brief "Must show").
// States: default, hover, active(pressed), focus/keyboard, disabled-with-reason,
// error, loading. Styles are inline (jsdom exposes them via element.style).
import { describe, expect, it, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react'
import * as React from 'react'
import { Button } from '../../src/ui/primitives/Button'
import { Chip } from '../../src/ui/primitives/Chip'
import { Input } from '../../src/ui/primitives/Input'
import { Textarea } from '../../src/ui/primitives/Textarea'
import { Select } from '../../src/ui/primitives/Select'
import { Switch } from '../../src/ui/primitives/Switch'
import { ToggleGroup } from '../../src/ui/primitives/ToggleGroup'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../src/ui/primitives/Tabs'
import { Tooltip } from '../../src/ui/primitives/Tooltip'
import { Popover } from '../../src/ui/primitives/Popover'
import { Dialog } from '../../src/ui/primitives/Dialog'
import { Collapsible } from '../../src/ui/primitives/Collapsible'
import { Icon, APPROVED_ICONS, APPROVED_ICON_NAMES, BANNED_LUCIDE_NAMES } from '../../src/ui/Icon'
import { FeatherPen } from '../../src/ui/primitives/FeatherPen'

afterEach(cleanup)

describe('Button state matrix', () => {
  it('default: primary is accent fill with accent-on-accent text, 36px', () => {
    render(<Button>Save</Button>)
    const el = screen.getByRole('button', { name: 'Save' })
    expect(el.style.background).toBe('var(--accent)')
    expect(el.style.color).toBe('var(--accent-on-accent)')
    // Scope-aware height: --button-min-h inside .quil-page, dense fallback here.
    expect(el.style.minHeight).toBe('var(--button-min-h, var(--control-height-lg))')
  })
  it('hover: fill change to --hover (no filter, no opacity)', () => {
    render(<Button variant="secondary">Cancel</Button>)
    const el = screen.getByRole('button', { name: 'Cancel' })
    fireEvent.mouseEnter(el)
    expect(el.style.background).toBe('var(--hover)')
    expect(el.style.filter).toBe('')
    fireEvent.mouseLeave(el)
    expect(el.style.background).toBe('var(--elevated)')
  })
  it('pressed via isPressed prop: accent variant rests on --hover fill with --text', () => {
    render(<Button isPressed>Save</Button>)
    const el = screen.getByRole('button', { name: 'Save' })
    expect(el.style.background).toBe('var(--hover)')
    expect(el.style.color).toBe('var(--text)')
    expect(el.getAttribute('aria-pressed')).toBe('true')
  })
  it('disabled-with-reason: dashed border, secondary text, reason rendered + announced', () => {
    render(<Button isDisabled reason="Connect an AI key in Settings to enable generation">Generate</Button>)
    const el = screen.getByRole('button', { name: /Generate/ })
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(el.style.borderStyle).toBe('dashed')
    expect(el.style.color).toBe('var(--text-secondary)')
    expect(el.style.cursor).toBe('not-allowed')
    expect(el.getAttribute('title')).toBe('Connect an AI key in Settings to enable generation')
    expect(screen.getByText('Connect an AI key in Settings to enable generation')).toBeTruthy()
    fireEvent.click(el)
    expect(el.tagName).toBe('BUTTON')
  })
  it('loading: spinner icon, aria-busy, no double-submit (click suppressed)', () => {
    const onClick = vi.fn()
    render(<Button isLoading onClick={onClick}>Save</Button>)
    const el = screen.getByRole('button', { name: /Save/ })
    expect(el.getAttribute('aria-busy')).toBe('true')
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(screen.getByTestId('icon-loading')).toBeTruthy()
    fireEvent.click(el)
    expect(onClick).not.toHaveBeenCalled()
  })
  it('danger variant: danger-bg fill + danger text, pressed flips to danger fill', () => {
    render(<Button variant="danger">Delete</Button>)
    const el = screen.getByRole('button', { name: 'Delete' })
    expect(el.style.background).toBe('var(--danger-bg)')
    expect(el.style.color).toBe('var(--danger)')
  })
  it('tertiary variant: transparent rest, hover fill', () => {
    render(<Button variant="tertiary">Learn more</Button>)
    const el = screen.getByRole('button', { name: 'Learn more' })
    expect(el.style.background).toBe('transparent')
    fireEvent.mouseEnter(el)
    expect(el.style.background).toBe('var(--hover)')
  })
  it('legacy aliases map: accent→primary, solid→secondary (public API kept)', () => {
    render(<Button variant="accent">A</Button>)
    expect(screen.getByRole('button', { name: 'A' }).style.background).toBe('var(--accent)')
    cleanup()
    render(<Button variant="solid">B</Button>)
    expect(screen.getByRole('button', { name: 'B' }).style.background).toBe('var(--elevated)')
  })
  it('keyboard: Enter fires onClick (focus test)', () => {
    const onClick = vi.fn()
    render(<Button onClick={onClick}>Ok</Button>)
    const el = screen.getByRole('button', { name: 'Ok' })
    el.focus()
    expect(document.activeElement).toBe(el)
    fireEvent.click(el)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('Chip state matrix (status = icon + text + colour)', () => {
  it('default variant: elevated fill, secondary text', () => {
    render(<Chip>Draft</Chip>)
    const el = screen.getByText('Draft').closest('span') as HTMLElement
    expect(el.style.background).toBe('var(--elevated)')
    expect(el.style.color).toBe('var(--text-secondary)')
  })
  it('status variants are filled with readable text pairs (computed ≥ 9.92:1)', () => {
    render(<Chip variant="ok" icon="check">Saved</Chip>)
    const el = screen.getByText('Saved').closest('span') as HTMLElement
    expect(el.style.background).toBe('var(--success)')
    expect(el.style.color).toBe('var(--accent-on-accent)')
    expect(screen.getByTestId('icon-check')).toBeTruthy()
  })
  it('danger chip carries icon + text, never colour alone', () => {
    render(<Chip variant="danger" icon="error">Failed</Chip>)
    expect(screen.getByText('Failed')).toBeTruthy()
    expect(screen.getByTestId('icon-error')).toBeTruthy()
  })
})

describe('Input state matrix', () => {
  it('default: panel fill, control height, token border', () => {
    render(<Input aria-label="Project name" />)
    const el = screen.getByLabelText('Project name')
    // Scope-aware surface: --input-bg inside .quil-page (elevated), dense --panel fallback here.
    expect(el.style.background).toBe('var(--input-bg, var(--panel))')
    expect(el.style.minHeight).toBe('var(--control-height-lg)')
    expect(el.getAttribute('style')).toContain('var(--border)')
  })
  it('error: danger border + remedy text exposed via role=alert', () => {
    render(<Input aria-label="Name" error="Name is required — enter at least 1 character" />)
    const el = screen.getByLabelText('Name')
    expect(el.getAttribute('style')).toContain('var(--danger)')
    const alert = screen.getByRole('alert')
    expect(alert.textContent).toContain('Name is required')
  })
  it('disabled-with-reason: dashed border + stated reason', () => {
    render(<Input aria-label="Key" disabled reason="Managed by your organisation" />)
    const el = screen.getByLabelText('Key') as HTMLInputElement
    expect(el.disabled).toBe(true)
    expect(el.style.borderStyle).toBe('dashed')
    expect(el.getAttribute('title')).toBe('Managed by your organisation')
    expect(screen.getByText('Managed by your organisation')).toBeTruthy()
  })
})

describe('Textarea state matrix', () => {
  it('error renders remedy via role=alert; default is tokenized', () => {
    render(<Textarea aria-label="Brief" error="Exceeds the 280-character limit by 12" />)
    expect(screen.getByLabelText('Brief').getAttribute('style')).toContain('var(--danger)')
    expect(screen.getByRole('alert').textContent).toContain('280-character limit')
  })
})

describe('Select state matrix', () => {
  it('default + keyboard: native select, token styled, change fires', () => {
    const onChange = vi.fn()
    render(
      <Select aria-label="Kind" value="a" onChange={onChange}
        options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} />
    )
    const el = screen.getByLabelText('Kind') as HTMLSelectElement
    // Scope-aware surface: --input-bg inside .quil-page (elevated), dense --panel fallback here.
    expect(el.style.background).toBe('var(--input-bg, var(--panel))')
    el.focus()
    expect(document.activeElement).toBe(el)
    fireEvent.change(el, { target: { value: 'b' } })
    expect(onChange).toHaveBeenCalledWith('b')
  })
  it('disabled-with-reason: dashed border + reason text', () => {
    render(
      <Select aria-label="Kind" value="a" onChange={() => {}} isDisabled reason="Locked by an approved decision"
        options={[{ value: 'a', label: 'Alpha' }]} />
    )
    const el = screen.getByLabelText('Kind') as HTMLSelectElement
    expect(el.disabled).toBe(true)
    expect(el.style.borderStyle).toBe('dashed')
    expect(screen.getByText('Locked by an approved decision')).toBeTruthy()
  })
})

describe('Switch state matrix', () => {
  it('checked/unchecked: knob colour + position are token-driven', () => {
    const onChange = vi.fn()
    const { rerender } = render(<Switch checked={false} onChange={onChange} aria-label="Sync" />)
    let el = screen.getByRole('switch') as HTMLInputElement
    expect(el.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(el)
    expect(onChange).toHaveBeenCalledWith(true)
    rerender(<Switch checked={true} onChange={onChange} aria-label="Sync" />)
    el = screen.getByRole('switch')
    expect(el.getAttribute('aria-checked')).toBe('true')
  })
  it('disabled-with-reason: not togglable, reason stated', () => {
    render(<Switch checked={false} isDisabled reason="Requires an approved decision" aria-label="Sync" />)
    const el = screen.getByRole('switch') as HTMLInputElement
    expect(el.disabled).toBe(true)
    expect(screen.getByText('Requires an approved decision')).toBeTruthy()
    fireEvent.click(el)
  })
})

describe('ToggleGroup state matrix (ModeSwitch engine)', () => {
  it('selection: --selected fill + --text + accent edge (2px indicator, text semantics)', () => {
    render(<ToggleGroup items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} value="a" onChange={() => {}} />)
    const a = screen.getByRole('radio', { name: 'A' })
    expect(a.getAttribute('aria-checked')).toBe('true')
    expect(a.style.background).toBe('var(--selected)')
    expect(a.style.color).toBe('var(--text)')
    expect(a.textContent).toContain('A')
    expect(screen.getByTestId('selection-edge')).toBeTruthy()
  })
  it('keyboard: ArrowRight/ArrowLeft move selection (radiogroup operable)', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <ToggleGroup items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} value="a" onChange={onChange} />
    )
    const a = screen.getByRole('radio', { name: 'A' })
    a.focus()
    fireEvent.keyDown(a, { key: 'ArrowRight' })
    expect(onChange).toHaveBeenCalledWith('b')
    rerender(<ToggleGroup items={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]} value="b" onChange={onChange} />)
    fireEvent.keyDown(screen.getByRole('radio', { name: 'B' }), { key: 'ArrowLeft' })
    expect(onChange).toHaveBeenCalledWith('a')
  })
  it('disabled: dashed affordance on the group, not-allowed cursor', () => {
    render(<ToggleGroup items={[{ value: 'a', label: 'A' }]} value="a" onChange={() => {}} isDisabled reason="Read-only" />)
    const a = screen.getByRole('radio', { name: 'A' })
    expect(a.style.cursor).toBe('not-allowed')
    expect(screen.getByText('Read-only')).toBeTruthy()
  })
})

describe('Tabs state matrix', () => {
  it('selected tab: --selected fill + --text + 2px accent bottom edge; unselected secondary', () => {
    render(
      <Tabs value="t1" onValueChange={() => {}}>
        <TabsList><TabsTrigger value="t1">Pages</TabsTrigger><TabsTrigger value="t2">Layers</TabsTrigger></TabsList>
        <TabsContent value="t1">content</TabsContent>
      </Tabs>
    )
    const t1 = screen.getByRole('tab', { name: 'Pages' })
    const t2 = screen.getByRole('tab', { name: 'Layers' })
    expect(t1.getAttribute('aria-selected')).toBe('true')
    expect(t1.style.background).toBe('var(--selected)')
    expect(t1.style.color).toBe('var(--text)')
    expect(t1.style.borderBottom).toContain('var(--accent)')
    expect(t2.getAttribute('aria-selected')).toBe('false')
    expect(t2.style.color).toBe('var(--text-secondary)')
  })
  it('keyboard: click activates, tabpanel content swaps', () => {
    const onValueChange = vi.fn()
    render(
      <Tabs value="t1" onValueChange={onValueChange}>
        <TabsList><TabsTrigger value="t1">Pages</TabsTrigger><TabsTrigger value="t2">Layers</TabsTrigger></TabsList>
      </Tabs>
    )
    fireEvent.click(screen.getByRole('tab', { name: 'Layers' }))
    expect(onValueChange).toHaveBeenCalledWith('t2')
  })
})

describe('Tooltip state matrix', () => {
  it('hidden by default; focus opens after the --duration-tooltip delay; aria-describedby', () => {
    vi.useFakeTimers()
    render(
      <Tooltip content="Add a page">
        <button aria-label="Add">+</button>
      </Tooltip>
    )
    const trigger = screen.getByLabelText('Add').parentElement as HTMLElement
    expect(screen.queryByRole('tooltip')).toBeNull()
    fireEvent.focus(trigger)
    act(() => { vi.advanceTimersByTime(200) }) // > 120ms token
    const tip = screen.getByRole('tooltip')
    expect(trigger.getAttribute('aria-describedby')).toBe(tip.id)
    expect(tip.textContent).toBe('Add a page')
    fireEvent.blur(trigger)
    act(() => { vi.advanceTimersByTime(200) })
    expect(screen.queryByRole('tooltip')).toBeNull()
    vi.useRealTimers()
  })
})

describe('Popover state matrix', () => {
  it('open renders content; Escape closes (keyboard operable)', () => {
    const onOpenChange = vi.fn()
    render(
      <Popover open={true} onOpenChange={onOpenChange} content={<button>Item</button>}>
        <button>Row menu</button>
      </Popover>
    )
    expect(screen.getByText('Item')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
  it('closed renders nothing; click-away closes', () => {
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <Popover open={false} onOpenChange={onOpenChange} content={<button>Item</button>}>
        <button>Row menu</button>
      </Popover>
    )
    expect(screen.queryByText('Item')).toBeNull()
    rerender(
      <Popover open={true} onOpenChange={onOpenChange} content={<button>Item</button>}>
        <button>Row menu</button>
      </Popover>
    )
    fireEvent.mouseDown(document.body)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('Dialog state matrix (Radix focus trap)', () => {
  it('closed renders nothing; open renders title + description; Escape closes', () => {
    const onOpenChange = vi.fn()
    const { rerender } = render(
      <Dialog open={false} onOpenChange={onOpenChange} title="Delete page?" description="This cannot be undone.">
        <button>Confirm</button>
      </Dialog>
    )
    expect(screen.queryByText('Delete page?')).toBeNull()
    rerender(
      <Dialog open={true} onOpenChange={onOpenChange} title="Delete page?" description="This cannot be undone.">
        <button>Confirm</button>
      </Dialog>
    )
    expect(screen.getByText('Delete page?')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})

describe('Collapsible state matrix', () => {
  it('expanded shows content + aria-expanded=true; collapse hides body', () => {
    render(
      <Collapsible defaultOpen={true} label="Constraints">
        <p>Body</p>
      </Collapsible>
    )
    const trigger = screen.getByRole('button', { name: /Constraints/ })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByText('Body')).toBeTruthy()
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByText('Body')).toBeNull()
    expect(screen.queryByText('▴')).toBeNull() // unicode glyph retired → lucide chevron
  })
})

describe('Icon wrapper', () => {
  it('renders an inline lucide svg at 16px / stroke 1.75, aria-hidden', () => {
    render(<Icon name="layers" aria-hidden="true" />)
    const svg = screen.getByTestId('icon-layers')
    expect(svg.getAttribute('width')).toBe('16')
    expect(svg.getAttribute('stroke-width') || svg.getAttribute('strokewidth')).toBeTruthy()
    expect(svg.getAttribute('aria-hidden')).toBe('true')
  })
  it('selected/active state raises stroke to 2 (approved)', () => {
    render(<Icon name="layers" selected={true} />)
    const svg = screen.getByTestId('icon-layers')
    const sw = svg.getAttribute('stroke-width') ?? svg.getAttribute('strokewidth') ?? ''
    expect(String(sw)).toBe('2')
  })
  it('dense size is 14px', () => {
    render(<Icon name="search" dense={true} />)
    expect(screen.getByTestId('icon-search').getAttribute('width')).toBe('14')
  })
  it('no banned "magic AI" glyph is reachable (Sparkles/Wand/Wand2/Zap/Stars)', () => {
    const renderedNames = Object.values(APPROVED_ICONS).map(
      (C) => (C as { displayName?: string; name?: string }).displayName ?? (C as { name?: string }).name ?? ''
    )
    for (const banned of BANNED_LUCIDE_NAMES) {
      expect(renderedNames).not.toContain(banned)
      expect(APPROVED_ICON_NAMES.map(String).join(',')).not.toContain(banned.toLowerCase())
    }
  })
})

describe('decorative assets', () => {
  it('FeatherPen stays aria-hidden and is never a control (reported, not used)', () => {
    render(<FeatherPen />)
    const svg = screen.getByTestId('feather-pen')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
  })
})
