import { describe, expect, it } from 'vitest'
import { applyCommand, createProjectState } from '../src/core'
import type { PageId, ProjectId } from '../src/core'
import { newCommandId } from '../src/engine/command-id'

describe('add_section (Spec tab frame creation)', () => {
  it('creates a frame with a pending status and its first element', () => {
    let s = createProjectState('proj-t' as ProjectId, 'T')
    const pageId = 'page-home' as PageId
    const p = applyCommand(s, { type: 'add_page', commandId: newCommandId('p') as never, baseRev: s.rev, pageId, name: 'Home' })
    if (!p.ok) throw new Error('page failed')
    s = p.state
    const spec = applyCommand(s, { type: 'set_page_spec', commandId: newCommandId('spec') as never, baseRev: s.rev, pageId,
      spec: { pageId, name: 'Home', purpose: 'p', version: 1, sections: [{
        key: 'hero', role: 'hero', purpose: 'Welcome', goal: 'g', status: 'approved',
        elements: [{ key: 't', kind: 'heading', purpose: 'h', required: true }] }] } })
    if (!spec.ok) throw new Error('spec failed: ' + spec.error.message)
    s = spec.state

    const res = applyCommand(s, {
      type: 'edit_page_spec', commandId: newCommandId('edit') as never, baseRev: s.rev, pageId, baseSpecVersion: 1,
      ops: [{ op: 'add_section', afterKey: 'hero', section: {
        key: 'pricing', role: 'pricing', purpose: 'Plans', goal: 'g', layout: 'stack', emphasis: 'primary',
        elements: [{ key: 'pricing-title', kind: 'heading', purpose: 'Plans', required: true }] } }]
    })
    console.log('RESULT:', res.ok ? 'ACCEPTED' : `REJECTED ${res.error.code}: ${res.error.message}`)
    expect(res.ok).toBe(true)
    if (!res.ok) return
    const after = res.state.pageSpecs.get(pageId)
    expect(after?.sections.map((x) => x.key)).toEqual(['hero', 'pricing'])
    expect(after?.sections[1]?.status).toBe('pending')
  })
})
