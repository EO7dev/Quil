// ENG-EXTRACT-001 Phase 4d — tests for proposeCandidates / approveCandidate.
import { restrictVariation } from '../../src/engine/usecases/variation'
import { describe, expect, it, vi } from 'vitest'
import { createProjectState } from '../../src/core'
import { QuilStore } from '../../src/engine/store'
import {
  approveCandidate,
  proposeCandidates,
  GENERATION_TIMEOUT_MS,
  type VariantCandidate,
} from '../../src/engine/usecases/variants'
import type { VariantProvider } from '../../src/modules/variants/provider'

function storeWithElement(): { store: QuilStore; elementRev: number } {
  const store = new QuilStore(createProjectState('proj-variants-fixture' as never, 'X'))
  const d = (cmd: Record<string, unknown>): void => {
    const r = store.dispatch(cmd as never)
    if (!r.ok) throw new Error(r.error.message)
  }
  d({ type: 'add_page', commandId: 'cmd-add-page', baseRev: store.getState().rev, pageId: 'page-home-1', name: 'Home' })
  d({ type: 'add_section', commandId: 'cmd-add-sec', baseRev: store.getState().rev, sectionId: 'sec-page-home-1-hero', pageId: 'page-home-1', props: { padding: { value: 24 } } })
  d({ type: 'add_element', commandId: 'cmd-add-el', baseRev: store.getState().rev, elementId: 'el-page-home-1-hero-title', parentId: 'sec-page-home-1-hero', kind: 'button', props: { label: 'Go', bgColor: '#1C1C1A', textColor: '#F5F3EC' } })
  const element = store.getState().nodes.get('el-page-home-1-hero-title' as never)
  if (!element) throw new Error('element missing')
  return { store, elementRev: element.rev }
}

function providerWith(candidates: Array<Record<string, unknown>> = [], impl?: Partial<VariantProvider>): VariantProvider {
  return {
    proposeVariants: vi.fn(async () => ({ candidates }) as never),
    ...impl,
  } satisfies VariantProvider
}

const TARGET = { id: 'el-page-home-1-hero-title' as never, targetType: 'button' as never, rev: 1 }

describe('proposeCandidates — failure paths first', () => {
  it('exposes the 30 s timeout constant (abort wiring moved with the logic)', () => {
    expect(GENERATION_TIMEOUT_MS).toBe(30000)
  })

  it('maps a caller abort to ABORTED without recording anything', async () => {
    const { store } = storeWithElement()
    const provider: VariantProvider = {
      proposeVariants: () =>
        new Promise((_resolve, reject) => {
          const domException = new DOMException('aborted', 'AbortError')
          reject(domException)
        }),
    }
    const controller = new AbortController()
    const result = await proposeCandidates({ store, target: TARGET, instruction: '', provider, signal: controller.signal })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toEqual({ code: 'ABORTED' })
    expect(store.getState().candidateTrail).toHaveLength(0)
  })

  it('returns a zero-candidates result as ok (empty, not an error)', async () => {
    const { store } = storeWithElement()
    const result = await proposeCandidates({ store, target: TARGET, instruction: '', provider: providerWith([]) })
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.candidates).toEqual([])
  })

  it('returns CONTEXT_INVALID with the builder message for a missing target', async () => {
    const { store } = storeWithElement()
    const result = await proposeCandidates({
      store,
      target: { id: 'el-missing' as never, targetType: 'button' as never, rev: 1 },
      instruction: '',
      provider: providerWith(),
    })
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.error).toEqual({ code: 'CONTEXT_INVALID', message: 'Target element el-missing not found' })
  })
})

describe('proposeCandidates — happy path', () => {
  it('maps provider output to candidates with ids, element baseRev and targetId', async () => {
    const { store, elementRev } = storeWithElement()
    const revBefore = store.getState().rev
    const result = await proposeCandidates({
      store,
      target: TARGET,
      instruction: 'make it bolder',
      provider: providerWith([
        { componentDefId: 'button', props: { label: 'Buy', bgColor: '#111111', textColor: '#ffffff' }, explanation: 'stronger CTA', uses: ['primary'], deviatesFrom: [] },
      ]),
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.candidates).toHaveLength(1)
    const c = result.candidates[0]!
    expect(c.id).toBe(`cand-${TARGET.id}-${revBefore}-0`)
    expect(c.baseRev).toBe(elementRev)
    expect(c.targetId).toBe(TARGET.id)
    expect(c.explanation).toBe('stronger CTA')
  })

  it('records each proposal in the trail as proposed', async () => {
    const { store } = storeWithElement()
    await proposeCandidates({
      store,
      target: TARGET,
      instruction: '',
      provider: providerWith([{ componentDefId: 'button', props: { bgColor: '#111111', textColor: '#ffffff' }, explanation: 'e', uses: [], deviatesFrom: [] }]),
    })
    const trail = store.getState().candidateTrail
    expect(trail).toHaveLength(1)
    expect(trail[0]!.outcome).toBe('proposed')
  })

  it('is idempotent by commandId when replayed (double propose records distinct proposals)', async () => {
    const { store } = storeWithElement()
    const provider = providerWith([{ componentDefId: 'button', props: { bgColor: '#111111', textColor: '#ffffff' }, explanation: 'e', uses: [], deviatesFrom: [] }])
    await proposeCandidates({ store, target: TARGET, instruction: '', provider })
    const first = store.getState().candidateTrail.length
    await proposeCandidates({ store, target: TARGET, instruction: '', provider })
    expect(store.getState().candidateTrail.length).toBe(first + 1)
  })
})

describe('approveCandidate', () => {
  function makeCandidate(store: QuilStore): VariantCandidate {
    return {
      id: 'cand-x-0' as never,
      componentDefId: 'button',
      props: { bgColor: '#202024', textColor: '#F5F3EC' },
      explanation: 'e',
      uses: [],
      deviatesFrom: [],
      baseRev: store.getState().nodes.get(TARGET.id as never)!.rev,
      targetId: TARGET.id,
    }
  }

  it('applies at instance scope and records the approval', async () => {
    const { store } = storeWithElement()
    const c = makeCandidate(store)
    const r = approveCandidate({ store, candidate: c, scope: 'instance', target: { id: TARGET.id, kind: 'heading', pageId: 'page-home-1' as never } })
    expect(r.ok).toBe(true)
    // An approval is a decision: applied at the chosen scope, resolved from
    // the registry — never written straight into node.props (AGENTS rule 5).
    expect(store.getState().decisions.size).toBe(2)
    const approved = store.getState().candidateTrail.filter((t) => t.outcome === 'approved')
    expect(approved).toHaveLength(1)
  })

  it('maps all three scopes without erroring on well-formed input', async () => {
    for (const scope of ['global', 'screen', 'instance'] as const) {
      const { store } = storeWithElement()
      const c = makeCandidate(store)
      const r = approveCandidate({ store, candidate: c, scope, target: { id: TARGET.id, kind: 'heading', pageId: 'page-home-1' as never } })
      expect(r.ok).toBe(true)
    }
  })

  it('rejects an unverifiable target revision without changes', async () => {
    const { store } = storeWithElement()
    const c = { ...makeCandidate(store), baseRev: 9999 }
    const r = approveCandidate({ store, candidate: c, scope: 'instance', target: { id: TARGET.id, kind: 'heading', pageId: 'page-home-1' as never } })
    expect(r).toMatchObject({ ok: false, error: { code: 'CANDIDATE_INVALID' } })
    expect(store.getState().decisions.size).toBe(0)
  })

  it('ignores a different selected element and uses the recorded target', () => {
    const { store } = storeWithElement()
    const c = makeCandidate(store)
    expect(approveCandidate({ store, candidate: c, scope: 'instance',
      target: { id: 'el-other' as never, kind: 'text', pageId: null } }).ok).toBe(true)
    for (const d of store.getState().decisions.values()) expect(d.scope).toEqual({ kind: 'instance', elementId: c.targetId })
  })
})

it('rejects resubmission of an approval without another history entry or decision', async () => {
  const { store } = storeWithElement()
  const provider = providerWith([{ componentDefId: 'button', props: { bgColor: '#202024', textColor: '#F5F3EC' },
    explanation: 'Test', uses: [], deviatesFrom: [] }])
  const result = await proposeCandidates({ store, target: TARGET, instruction: '', provider })
  if (!result.ok) throw Error('fixture proposal failed')
  const approve = () => approveCandidate({ store, candidate: result.candidates[0]!, scope: 'instance' })
  expect(approve().ok).toBe(true)
  const approved = store.getState()
  expect(approve()).toMatchObject({ ok: false, error: { code: 'CANDIDATE_INVALID' } })
  expect(store.getState()).toBe(approved)
  expect(approved.candidateTrail.map(entry => entry.outcome)).toEqual(['approved'])
  expect(approved.decisions.size).toBe(2)
})

describe('controlled variants', () => {
  const proposal = (componentDefId: string, props: Record<string, unknown>) =>
    ({ componentDefId, props, explanation: 'Compare tiers', uses: [], deviatesFrom: [] })
  const valid = proposal('button', { bgColor: '#111111', textColor: '#ffffff' })
  it.each([proposal('hero', { bgColor: '#111111' }), proposal('constructor', {}),
    proposal('button', { ...valid.props, radius: -1 }), valid])('rejects the whole mixed or duplicate set %j', async bad => {
    const { store } = storeWithElement()
    const before = store.getState()
    const result = await proposeCandidates({ store, target: TARGET, provider: providerWith([valid, bad]), instruction: '' })
    expect(result.ok).toBe(false)
    expect(store.getState()).toBe(before)
  })

  it('keeps the winning value and rule ID when the model attempts to override it', async () => {
    const { store } = storeWithElement()
    expect(store.dispatch({ type: 'set_property', commandId: 'cmd-lock', targetId: TARGET.id,
      baseRev: store.getState().rev, property: 'bgColor', value: '#121212',
      scope: { kind: 'global', targetType: 'button' } }).ok).toBe(true)
    const rule = [...store.getState().decisions.keys()][0]
    const target = { ...TARGET, rev: store.getState().nodes.get(TARGET.id)!.rev }
    const result = await proposeCandidates({ store, target, provider: providerWith([valid]), instruction: '' })
    if (!result.ok) throw Error(result.error.code)
    const candidate = result.candidates[0]!
    expect(candidate.props).toEqual({ textColor: '#ffffff' })
    expect(approveCandidate({ store, candidate, scope: 'instance' }).ok).toBe(true)
    expect([...store.getState().decisions.values()].filter(d => d.property === 'bgColor').map(d => d.id)).toEqual([rule])
  })
})

it('discards proposals when a page answer changed during generation', async () => {
  const { store } = storeWithElement()
  const provider: VariantProvider = { async proposeVariants() {
    const edit = store.dispatch({type:'set_intake_slot',commandId:'cmd-answer',baseRev:store.getState().rev,
      scope:{kind:'page',pageId:'page-home-1'},slot:'visitorIntent',value:'Compare materials'} as never)
    expect(edit.ok).toBe(true)
    return { candidates: [] }
  } }
  expect(await proposeCandidates({store,target:TARGET,provider,instruction:''})).toMatchObject({ok:false,error:{code:'CONTEXT_INVALID'}})
  expect(store.getState().candidateTrail).toHaveLength(0)
})

it('keeps a words-only comparison from changing colours, even in one member of a batch', async () => {
  const { store } = storeWithElement()
  const provider = providerWith(['Buy', 'Shop'].map((label, i) => ({
    componentDefId:'button', props:i ? {label, bgColor:'#111111'} : {label},
    explanation:'Clear action',uses:[],deviatesFrom:[],
  })))
  const result = await proposeCandidates({store,target:TARGET,instruction:'',provider:restrictVariation(provider,['label'])})
  expect(result).toMatchObject({ok:false,error:{code:'PROVIDER_ERROR'}})
  expect(vi.mocked(provider.proposeVariants).mock.calls[0]?.[0].context.allowedProperties).toEqual(['label'])
  expect(store.getState().candidateTrail).toHaveLength(0)
})

it('blocks a provider from rewriting the target through the supplied context', async () => {
  const {store} = storeWithElement()
  const before = store.getState()
  const provider: VariantProvider = { async proposeVariants({context}) {
    context.target.props.label = 'untrusted'
    context.houseRules.push({ id:'bad', property:'label', value:'x', scope:{} })
    return { candidates: [] }
  }}
  await proposeCandidates({store, target:TARGET, instruction:'', provider})
  expect(store.getState()).toBe(before)
  expect(store.getState().nodes.get(TARGET.id)?.props.label).toBe('Go')
})

it('stops when an unrelated edit changes the surrounding design during a request', async () => {
  const {store} = storeWithElement()
  const provider: VariantProvider = { async proposeVariants() {
    const result = store.dispatch({type:'rename_page',pageId:'page-home-1',name:'Renamed',commandId:'cmd-change',baseRev:store.getState().rev})
    if (!result.ok) throw Error(result.error.message)
    return { candidates: [] }
  }}
  expect(await proposeCandidates({store,target:TARGET,instruction:'',provider})).toMatchObject({ok:false,error:{code:'CONTEXT_INVALID'}})
  expect(store.getState().candidateTrail).toHaveLength(0)
})

it('refuses an oversized instruction before contacting a model', async () => {
  const {store} = storeWithElement()
  const provider = providerWith([])
  expect(await proposeCandidates({store,target:TARGET,instruction:'🙂'.repeat(30000),provider})).toMatchObject({ok:false})
  expect(provider.proposeVariants).not.toHaveBeenCalled()
})

it('sends only resolved visual hints for neighbours and isolates a constrained batch',async()=>{
  const {store}=storeWithElement()
  const send=(command:object)=>{
    const result=store.dispatch({...command,commandId:'cmd-'+store.getState().rev,baseRev:store.getState().rev})
    if (!result.ok) throw Error(result.error.message)
  }
  send({type:'add_element',elementId:'el-private',parentId:'sec-page-home-1-hero',kind:'text',props:{text:'PRIVATE',color:'#112233'}})
  const provider=providerWith([])
  await proposeCandidates({store,target:TARGET,instruction:'',provider})
  const context=vi.mocked(provider.proposeVariants).mock.calls[0]?.[0].context
  expect(context).toMatchObject({nearby:[{relation:'next',kind:'text',style:{color:'#112233'}}]})
  expect(JSON.stringify(context)).not.toContain('PRIVATE')
})

it('retries a bounded, scoped request once and drops private inputs on workspace change',async()=>{
  const {store}=storeWithElement()
  const {runGeneration,retryGeneration}=await import('../../src/engine/usecases/recovery')
  const initial=await runGeneration(store,{kind:'variants',target:TARGET,instruction:'Keep this private',variation:'Words'},null)
  expect(initial).toMatchObject({ok:false,error:{code:'CONFIGURATION'}})
  expect(JSON.stringify(initial)).not.toContain('Keep this private')
  const provider=providerWith([{componentDefId:'button',props:{label:'Buy'},explanation:'Action',uses:[],deviatesFrom:[]}])
  const a=retryGeneration(store,provider)
  const b=retryGeneration(store,provider)
  expect(await a).toMatchObject({ok:true})
  expect(await b).toMatchObject({ok:true})
  expect(provider.proposeVariants).toHaveBeenCalledTimes(1)
  expect(provider.proposeVariants).toHaveBeenCalledWith(expect.objectContaining({instruction:'Keep this private',context:expect.objectContaining({allowedProperties:['label']})}))
  await runGeneration(store,{kind:'variants',target:TARGET,instruction:'PRIVATE'},null)
  store.dispose()
  expect(await retryGeneration(store,provider)).toMatchObject({ok:false,error:{code:'STALE'}})
})
it('enforces the chosen mode across every returned candidate',async()=>{
  const {store}=storeWithElement()
  const provider=providerWith(['A','B'].map((label,i)=>({componentDefId:'button',props:i?{label,radius:4}:{label},explanation:'Action',uses:[],deviatesFrom:[]})))
  expect(await proposeCandidates({store,provider,target:TARGET,instruction:'',variation:'Words'})).toMatchObject({ok:false})
  expect(store.getState().candidateTrail).toHaveLength(0)
})
