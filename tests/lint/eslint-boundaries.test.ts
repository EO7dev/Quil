// ENG-EXTRACT-001 Phase 5 — prove the ESLint boundary rules work.
// One violating snippet per rule MUST be reported; one clean snippet per rule
// MUST NOT be. Uses the ESLint class with lintText({ filePath }) so the flat
// config's file-scoped rule blocks apply.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ESLint } from 'eslint'

const CONFIG_PATH = resolve(process.cwd(), 'eslint.config.js')

async function lint(code: string, filePath: string): Promise<ESLint.LintResult[]> {
  const eslint = new ESLint({ overrideConfigFile: CONFIG_PATH })
  return eslint.lintText(code, { filePath })
}

async function messagesFor(code: string, filePath: string): Promise<string[]> {
  const results = await lint(code, filePath)
  return results.flatMap((r) => r.messages.map((m) => m.message))
}

const BOUNDARY_RULE_MESSAGE_SNIPPETS = [
  'engine/ is framework-free',
  'UI uses the engine barrel',
  'UI must not import applyCommand',
  'src/ui imports only src/ui',
]

function assertHasBoundaryMessage(messages: string[]): void {
  const hit = messages.find((m) => BOUNDARY_RULE_MESSAGE_SNIPPETS.some((s) => m.includes(s)))
  expect(hit, `expected a boundary-rule message, got: ${JSON.stringify(messages)}`).toBeTruthy()
}

function assertClean(messages: string[]): void {
  const boundary = messages.filter((m) => BOUNDARY_RULE_MESSAGE_SNIPPETS.some((s) => m.includes(s)))
  expect(boundary, `expected no boundary-rule messages, got: ${JSON.stringify(boundary)}`).toEqual([])
}

describe('eslint boundaries — engine is framework-free', () => {
  it('reports react imports in engine', async () => {
    const messages = await messagesFor(
      "import { useState } from 'react'\nexport const x = useState\n",
      resolve(process.cwd(), 'src/engine/usecases/boundary-fixture.ts'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('reports UI imports in engine', async () => {
    const messages = await messagesFor(
      "import { Button } from '../ui/primitives/Button'\nexport const x = Button\n",
      resolve(process.cwd(), 'src/engine/usecases/boundary-fixture.ts'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('does not flag engine importing core, modules or persistence (clean)', async () => {
    const messages = await messagesFor(
      "import { applyCommand } from '../../core'\nimport { step } from '../../modules/intake'\nimport { projectRepository } from '../../persistence'\nexport const x = [applyCommand, step, projectRepository]\n",
      resolve(process.cwd(), 'src/engine/usecases/boundary-fixture.ts'),
    )
    assertClean(messages)
  })
})

describe('eslint boundaries — UI reaches only for the engine barrel', () => {
  it('reports modules imports in app', async () => {
    const messages = await messagesFor(
      "import { step } from '../../modules/intake'\nexport const x = step\n",
      resolve(process.cwd(), 'src/app/intake-flow/boundary-fixture.tsx'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('reports persistence imports in pages', async () => {
    const messages = await messagesFor(
      "import { projectRepository } from '../persistence'\nexport const x = projectRepository\n",
      resolve(process.cwd(), 'src/pages/boundary-fixture.tsx'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('reports deep engine imports in app (barrel only)', async () => {
    const messages = await messagesFor(
      "import { QuilStore } from '../../engine/store'\nexport const x = QuilStore\n",
      resolve(process.cwd(), 'src/app/workspace/boundary-fixture.tsx'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('reports applyCommand imports from core in app', async () => {
    const messages = await messagesFor(
      "import { applyCommand } from '../../core'\nexport const x = applyCommand\n",
      resolve(process.cwd(), 'src/app/intake-flow/boundary-fixture.tsx'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('reports dexie imports in ui', async () => {
    const messages = await messagesFor(
      "import Dexie from 'dexie'\nexport const x = Dexie\n",
      resolve(process.cwd(), 'src/ui/boundary-fixture.tsx'),
    )
    assertHasBoundaryMessage(messages)
  })

  it('does not flag legal UI imports (clean): core types, engine barrel, ui primitives', async () => {
    const messages = await messagesFor(
      "import { createProjectState } from '../../core'\nimport { newCommandId, QuilStore } from '../../engine'\nimport { Button } from '../../ui/primitives/Button'\nexport const x = [createProjectState, newCommandId, QuilStore, Button]\n",
      resolve(process.cwd(), 'src/app/workspace/boundary-fixture.tsx'),
    )
    assertClean(messages)
  })

  it('does not flag deep imports inside engine internals (siblings import directly, clean)', async () => {
    const messages = await messagesFor(
      "import { newCommandId } from '../command-id'\nimport { QuilStore } from '../store'\nexport const x = [newCommandId, QuilStore]\n",
      resolve(process.cwd(), 'src/engine/usecases/boundary-fixture.ts'),
    )
    assertClean(messages)
  })
})

describe('eslint config file', () => {
  it('defines the boundary rule blocks (config present and loadable)', () => {
    const config = readFileSync(CONFIG_PATH, 'utf8')
    for (const snippet of ["files: ['src/engine/**/*.ts']", "files: ['src/app/**/*.{ts,tsx}'", 'applyCommand']) {
      expect(config.includes(snippet), `config must contain ${snippet}`).toBe(true)
    }
  })
})
