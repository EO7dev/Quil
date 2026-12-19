import { expect, it } from 'vitest'
import { canContinue, coverage, emptySlotValue } from '../../src/core/intake-schema'
import { exportReact } from '../../src/engine/export-react'
import { projectFont, fontFact } from '../../src/core/project-font'
import { createProjectState, applyCommand, renderBrief, type PageId } from '../../src/core'
import { buildProjectFromIntake } from '../../src/engine/usecases/create-project'
import { pageContext, pagePurpose } from '../../src/core/page-context'

it('retains page purposes after a rename without leaking object strings into a brief', () => {
  const initial = createProjectState('proj-start' as never, 'Start')
  const result = applyCommand(initial, { type:'set_intake_slot',commandId:'cmd-start',baseRev:0,scope:{kind:'project'},slot:'purpose',value:'Sell linen' })
  if (!result.ok) throw Error(result.error.message)
  const built = buildProjectFromIntake(result.state,[{name:'Shop',purpose:'Choose linen'}])
  if (!built.ok) throw Error(built.error.message)
  const pageId = 'page-shop-1' as PageId
  const renamed = applyCommand(built.state,{type:'rename_page',commandId:'cmd-rename',baseRev:built.state.rev,pageId,name:'Catalogue'})
  if(!renamed.ok) throw Error(renamed.error.message)
  const context = pageContext(renamed.state,pageId)
  expect(context.pageName).toBe('Catalogue')
  expect(context.answers['page.purpose']).toBe('Choose linen')
  expect(renderBrief({ slots:built.state.intake,pages:[] })).not.toContain('[object Object]')
})

it('uses only user-selected catalogue fonts across pages and React export', () => {
  let state = createProjectState('proj-font' as never, 'Linen')
  const send = (cmd: object) => {
    const result = applyCommand(state,{...cmd, commandId:'cmd-'+state.rev, baseRev:state.rev})
    if (result.ok) state = result.state
    return result.ok
  }
  const edit = { type:'edit_intake_fact', scope:{kind:'project'}, factId:fontFact }
  expect(send({...edit,answer:'Imaginary Sans'})).toBe(false)
  expect(send({...edit,answer:'Archivo'})).toBe(true)
  expect(projectFont(state)?.name).toBe('Archivo')
  expect(send({type:'add_page',pageId:'page-shop',name:'Shop'})).toBe(true)
  expect(send({type:'add_section',sectionId:'sec-shop',pageId:'page-shop',props:{}})).toBe(true)
  const output = exportReact(state)
  if (!output.ok) throw Error(output.error)
  expect(output.source).toContain('@fontsource/archivo/400.css')
  expect(output.source).toContain('"fontFamily":"Archivo"')
  expect(send({...edit,answer:null})).toBe(true)
  expect(projectFont(state)).toBeUndefined()
})

it('unlocks page suggestions without unlocking project confirmation', () => {
  const state = createProjectState('proj-discover' as never, 'Discover')
  const slots = new Map(['siteType','purpose','audience','primaryAction','tone'].map(key =>
    [key, { ...emptySlotValue(), basis:'stated' as const, value:'Known' }]))
  expect(coverage(slots).complete).toBe(true)
  expect(canContinue({ ...state, intake: slots }, {kind:'project'})).toBe(false)
})

it('rejects edits for a missing page and keeps answers separate across the sitemap', () => {
  const state = createProjectState('proj-intake' as never, 'Shop')
  const answer = (pageId: string, baseRev: number) => ({
    type: 'set_intake_slot', commandId: 'cmd-intent', baseRev,
    scope: { kind: 'page', pageId }, slot: 'visitorIntent', value: 'Compare fabrics',
  })
  const shop = 'page-shop' as PageId
  const home = 'page-home' as PageId
  expect(applyCommand(state, answer(shop, state.rev))).toMatchObject({ok:false, error:{code:'TARGET_MISSING'}})
  expect(state.pageIntake.size).toBe(0)
  let next = state
  for (const pageId of [shop, home]) {
    const added = applyCommand(next, { type: 'add_page', commandId: 'cmd-' + pageId, baseRev: next.rev, pageId, name: pageId })
    if (!added.ok) throw Error(added.error.message)
    next = added.state
  }
  const saved = applyCommand(next, answer(shop, next.rev))
  if (!saved.ok) throw Error(saved.error.message)
  expect(pageContext(saved.state, shop).answers['page.visitorIntent']).toBe('Compare fabrics')
  expect(pageContext(saved.state, home).answers['page.visitorIntent']).toBeUndefined()
})

it('uses the sitemap only when a page spec purpose is absent', () => {
  const state = createProjectState('proj-brief' as never, 'Linen')
  const pageId = 'page-shop-1' as PageId
  state.intake.set('pages', { ...emptySlotValue(), basis: 'stated', value: [{ name: 'Shop', purpose: 'Browse' }] })
  expect(pagePurpose(state, pageId)).toBe('Browse')
  state.pageSpecs.set(pageId, {
    pageId, name: 'Shop', purpose: '', version: 1, basedOnIntakeRev: 0, status: 'draft', sections: [],
  })
  expect(pagePurpose(state, pageId)).toBe('')
})
