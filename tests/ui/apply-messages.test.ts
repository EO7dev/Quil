// Phase 4 — every ApplyResult code must have a visible, specific message with
// a remedy and a display location (contract §8.2; F-18). Red first.
// NOTE: the phase brief says "23 codes"; the source list (commands.ts
// commandErrorCodes) now holds 25 — READ_ONLY and BLOCKED are store-lifecycle
// codes added per WORKSPACE_STATE_CONTRACT §1.3. The table must cover ALL of
// them; the Record<> type below is exhaustive at compile time.
import { describe, expect, it } from 'vitest'
import { commandErrorCodes, type CommandErrorCode } from '../../src/core/commands'
import { APPLY_MESSAGES, describeApplyError, type ErrorSurface } from '../../src/app/workspace/apply-messages'

describe('ApplyResult code table (all codes have message + remedy + surface)', () => {
  it('has an entry for every code in the command bus', () => {
    // The table is Record<CommandErrorCode, …>: compile-time exhaustive.
    expect(Object.keys(APPLY_MESSAGES).sort()).toEqual([...commandErrorCodes].sort())
    expect(commandErrorCodes.length).toBeGreaterThanOrEqual(23) // brief's "23" is a floor, not the ceiling
  })

  it('every entry has a specific message, a remedy, and a real surface', () => {
    const surfaces: ErrorSurface[] = ['inline', 'activity-strip', 'banner']
    for (const code of commandErrorCodes) {
      const entry = APPLY_MESSAGES[code as CommandErrorCode]
      expect(entry.message.length, code).toBeGreaterThan(10)
      expect(entry.remedy.length, code).toBeGreaterThan(5)
      expect(surfaces, code).toContain(entry.where)
    }
  })

  it('messages are specific — no code shares another code’s message', () => {
    const messages = commandErrorCodes.map((c) => APPLY_MESSAGES[c as CommandErrorCode].message)
    expect(new Set(messages).size).toBe(messages.length)
  })

  it('store-lifecycle codes surface on the banner (single-writer / recovery)', () => {
    expect(APPLY_MESSAGES.READ_ONLY.where).toBe('banner')
    expect(APPLY_MESSAGES.BLOCKED.where).toBe('banner')
    expect(APPLY_MESSAGES.READ_ONLY.message).toMatch(/another tab|read-only/i)
  })

  it('staleness codes tell the user to re-apply, not to guess', () => {
    expect(APPLY_MESSAGES.STALE_BASE.remedy).toMatch(/re-?try|re-?apply|refresh/i)
    expect(APPLY_MESSAGES.STALE_SPEC.remedy).toMatch(/re-?try|re-?apply|reload|refresh/i)
    expect(APPLY_MESSAGES.CONFLICT_NEEDS_CONFIRMATION.message).toMatch(/orphan|confirm/i)
  })

  it('describeApplyError returns message + remedy for an unknown-safe input', () => {
    const described = describeApplyError({ code: 'STALE_BASE', rule: 'rev', target: 'cmd', message: 'internal detail' })
    expect(described).toContain('no longer current')
    // Falls back for a code not in the table (defensive; type system forbids it)
    expect(describeApplyError(undefined as never)).toMatch(/could not be applied/i)
  })
})
