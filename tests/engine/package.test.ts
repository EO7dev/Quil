import { expect, it } from 'vitest'
import { demoProject, referenceProject } from '../../src/core'
import { preparePackage, verifyPng } from '../../src/engine/package'
import { QuilStore } from '../../src/engine/store'

it('reports navigation and image failures together without releasing a partial package', async () => {
  const state = referenceProject()
  const result = await preparePackage(new QuilStore(state), async () => {
    throw Error('PRIVATE')
  })
  expect(result.findings.map((f) => f.kind)).toEqual(
    expect.arrayContaining(['destination', 'image-missing', 'button']),
  )
  expect(JSON.stringify(result)).not.toContain('PRIVATE')
  expect(result.files).toBeUndefined()
})
it('never sends private brief or unreferenced assets and reports static actions', async () => {
  const state = demoProject()
  state.brief = 'PRIVATE'
  const result = await preparePackage(new QuilStore(state), async () => {
    throw Error('unexpected')
  })
  expect(result.files?.has('Quil.tsx')).toBe(true)
  expect(result.findings.every((f) => f.kind === 'button' && f.severity === 'warning')).toBe(true)
  expect(JSON.stringify([...(result.files ?? [])])).not.toContain('PRIVATE')
})
it('stops before returning bytes on cancel, unsafe files or invalid image data', async () => {
  const signal = AbortSignal.abort()
  const result = await preparePackage(new QuilStore(demoProject()), async () => null, signal)
  expect(result.files).toBeUndefined()
  await expect(verifyPng(new Uint8Array([1, 2, 3]))).rejects.toThrow()
})
