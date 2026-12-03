// src/core/contradictions.ts
// Pure contradiction detection over the project document.
//
// The engine resolves conflicts deterministically — instance > page > global,
// then newest seq, then id — but the loser is discarded silently. This module
// makes the discarded decisions visible to the application so the UI can
// surface them to the user. It never mutates state and never throws.
//
// Four kinds are detected:
//   shadowed-rule  a broader rule is overridden by a narrower one on an element
//   zero-match     an approved rule currently matches no element
//   spec-vs-rule   the page spec's plan disagrees with an approved rule
//   drift          a direct property edit is silently overridden by a rule
//
// Pure — no React, DOM, network or AI-provider imports. Runs in Node tests.

import type { DecisionId, ElementId, PageId } from './ids'
import type { DesignDecision, DecisionScope, DesignElement, ProjectState } from './state'
import type { NodeKind } from './elements'
import { decisionZeroMatchReport } from './decisions'

export type ContradictionCode =
  | 'shadowed-rule'
  | 'zero-match-rule'
  | 'spec-vs-rule'
  | 'drift'

/** Every contradiction is advisory. Nothing here blocks a command. */
export type ContradictionSeverity = 'warning' | 'info'

export type ContradictionFix =
  | { kind: 'adopt-rule'; label: string }
  | { kind: 'make-exception'; label: string }
  | { kind: 'remove-rule'; label: string }
  | { kind: 'review'; label: string }

export interface Contradiction {
  code: ContradictionCode
  severity: ContradictionSeverity
  /** Human-readable, one sentence, no jargon. */
  message: string
  /** The rule that is losing / inert / in conflict. */
  decisionId?: DecisionId
  /** The rule that wins, when one does. */
  winningDecisionId?: DecisionId
  elementId?: ElementId
  pageId?: PageId
  property?: string
  /** The concrete next step offered to the user. */
  fix: ContradictionFix
}

// ── Scope helpers ──────────────────────────────────────────────────────────

/** Scope precedence, matching the resolver exactly (higher wins). */
const SCOPE_RANK: Record<DecisionScope['kind'], number> = {
  instance: 3,
  page: 2,
  global: 1,
}

/** User-facing scope word. The core calls it `page`; the product says Screen. */
export function scopeLabel(scope: DecisionScope): string {
  if (scope.kind === 'instance') return 'Instance'
  if (scope.kind === 'page') return 'Screen'
  return 'Global'
}

/** Short target description for a scope, e.g. "all buttons". */
export function scopeTarget(scope: DecisionScope): string {
  if (scope.kind === 'instance') return 'this element'
  if (scope.kind === 'page') return 'this screen'
  return `every ${scope.targetType}`
}

/** Does this decision apply to this element? (Approved only.) */
function appliesTo(dec: DesignDecision, node: DesignElement): boolean {
  if (dec.status !== 'approved') return false
  if (dec.scope.kind === 'instance') return dec.scope.elementId === node.id
  if (dec.scope.kind === 'page') {
    return dec.scope.pageId === node.pageId && dec.scope.targetType === node.kind
  }
  return dec.scope.targetType === node.kind
}

/** The elements a scope covers, for counting and for drift checks. */
export function elementsForScope(
  state: ProjectState,
  scope: DecisionScope
): DesignElement[] {
  const out: DesignElement[] = []
  for (const node of state.nodes.values()) {
    if (scope.kind === 'instance') {
      if (node.id === scope.elementId) out.push(node)
    } else if (scope.kind === 'page') {
      if (node.pageId === scope.pageId && node.kind === scope.targetType) out.push(node)
    } else if (node.kind === scope.targetType) {
      out.push(node)
    }
  }
  return out
}

/**
 * How many elements a decision at this scope would affect.
 * Drives the "affects 9" count in the scope picker.
 */
export function affectedCount(state: ProjectState, scope: DecisionScope): number {
  if (scope.kind === 'instance') {
    return state.nodes.has(scope.elementId) ? 1 : 0
  }
  return elementsForScope(state, scope).length
}

// ── Detection ──────────────────────────────────────────────────────────────

/**
 * Find every contradiction in the document.
 *
 * Single indexed pass: decisions are grouped per element+property, so the
 * winner (highest scope, newest seq, lowest id) is found once per group and
 * the losers become shadowed-rule contradictions.
 */
export function detectContradictions(state: ProjectState): Contradiction[] {
  const out: Contradiction[] = []
  const approved = [...state.decisions.values()].filter((d) => d.status === 'approved')

  // Index elements by kind so global rules do not scan the whole document.
  const byKind = new Map<NodeKind, DesignElement[]>()
  for (const node of state.nodes.values()) {
    const list = byKind.get(node.kind)
    if (list) list.push(node)
    else byKind.set(node.kind, [node])
  }

  // group key: elementId + property -> decisions that apply
  const groups = new Map<string, { node: DesignElement; property: string; decisions: DesignDecision[] }>()

  for (const dec of approved) {
    let candidates: DesignElement[]
    if (dec.scope.kind === 'instance') {
      const node = state.nodes.get(dec.scope.elementId)
      candidates = node ? [node] : []
    } else if (dec.scope.kind === 'page') {
      // Hoisted: narrowing does not survive into a callback closure.
      const scopedPageId = dec.scope.pageId
      candidates = (byKind.get(dec.scope.targetType) ?? []).filter(
        (n) => n.pageId === scopedPageId
      )
    } else {
      candidates = byKind.get(dec.scope.targetType) ?? []
    }

    for (const node of candidates) {
      const key = `${node.id}|${dec.property}`
      const group = groups.get(key)
      if (group) group.decisions.push(dec)
      else groups.set(key, { node, property: dec.property, decisions: [dec] })
    }
  }

  // Shadowed rules + drift.
  for (const group of groups.values()) {
    if (group.decisions.length > 1) {
      const sorted = [...group.decisions].sort((a, b) => {
        const ra = SCOPE_RANK[a.scope.kind]
        const rb = SCOPE_RANK[b.scope.kind]
        if (rb !== ra) return rb - ra
        if (b.seq !== a.seq) return b.seq - a.seq
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
      })
      const winner = sorted[0]!
      for (const loser of sorted.slice(1)) {
        // Only report when the two rules actually disagree — two rules with the
        // same value are not a contradiction, just a duplicate.
        if (JSON.stringify(loser.value) === JSON.stringify(winner.value)) continue
        out.push({
          code: 'shadowed-rule',
          severity: 'warning',
          message: `${scopeLabel(loser.scope)} rule for ${group.property} is overridden here by the ${scopeLabel(winner.scope).toLowerCase()} rule.`,
          decisionId: loser.id,
          winningDecisionId: winner.id,
          elementId: group.node.id,
          pageId: group.node.pageId,
          property: group.property,
          fix: {
            kind: 'make-exception',
            label: `Keep the ${scopeLabel(loser.scope).toLowerCase()} rule`,
          },
        })
      }
    }

    // Drift: the element carries its own value for a property, but a rule
    // governs that property, so the element's own value never renders.
    const governing = group.decisions[0]!
    if (group.decisions.length > 0) {
      const own = group.node.props[group.property]
      if (own !== undefined && JSON.stringify(own) !== JSON.stringify(governing.value)) {
        out.push({
          code: 'drift',
          severity: 'info',
          message: `This element's ${group.property} is set to ${formatValue(own)}, but a ${scopeLabel(governing.scope).toLowerCase()} rule decides it.`,
          decisionId: governing.id,
          elementId: group.node.id,
          pageId: group.node.pageId,
          property: group.property,
          fix: {
            kind: 'adopt-rule',
            label: `Use the rule (${formatValue(governing.value)})`,
          },
        })
      }
    }
  }

  // Zero-match rules: approved, but nothing for them to apply to yet.
  const { zeroMatchIds } = decisionZeroMatchReport(state)
  for (const id of zeroMatchIds) {
    const dec = state.decisions.get(id)
    if (!dec) continue
    out.push({
      code: 'zero-match-rule',
      severity: 'info',
      message: `The ${scopeLabel(dec.scope).toLowerCase()} rule for ${dec.property} applies to nothing yet.`,
      decisionId: dec.id,
      pageId: dec.scope.kind === 'page' ? dec.scope.pageId : undefined,
      property: dec.property,
      fix: {
        kind: 'remove-rule',
        label: 'Remove this rule',
      },
    })
  }

  // Spec vs rule: the page spec plans a layout that an approved rule decides
  // differently.
  for (const [pageId, spec] of state.pageSpecs) {
    for (const section of spec.sections) {
      if (!section.layout) continue
      for (const dec of approved) {
        if (dec.property !== 'layout') continue
        if (dec.scope.kind === 'instance') continue
        if (dec.scope.kind === 'page' && dec.scope.pageId !== pageId) continue
        if (dec.scope.kind === 'page' && dec.scope.targetType !== 'section') continue
        if (dec.scope.kind === 'global' && dec.scope.targetType !== 'section') continue
        if (typeof dec.value !== 'string') continue
        if (dec.value === section.layout) continue
        out.push({
          code: 'spec-vs-rule',
          severity: 'warning',
          message: `The blueprint plans "${section.layout}" for ${section.key}, but a ${scopeLabel(dec.scope).toLowerCase()} rule sets it to "${dec.value}".`,
          decisionId: dec.id,
          pageId,
          property: 'layout',
          fix: {
            kind: 'review',
            label: 'Review the blueprint',
          },
        })
      }
    }
  }

  return out
}

/** Compact, safe rendering of a decision value. */
export function formatValue(value: unknown): string {
  if (value === null) return 'null'
  if (value === undefined) return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>
    if (typeof record.value === 'number' && typeof record.unit === 'string') {
      return `${record.value}${record.unit}`
    }
    try {
      return JSON.stringify(value)
    } catch {
      return '—'
    }
  }
  return '—'
}
