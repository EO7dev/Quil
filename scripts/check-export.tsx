import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { demoProject } from '../src/core'
import { exportReact } from '../src/engine/export-react'

const result = exportReact(demoProject())
if (!result.ok) throw Error(result.error)
const dir = mkdtempSync(resolve('.consumer-'))
try {
  writeFileSync(resolve(dir, 'Quil.tsx'), result.source)
  writeFileSync(resolve(dir, 'host.tsx'), [
    "import Quil, { manifest } from './Quil.js'",
    "import { renderToStaticMarkup } from 'react-dom/server'",
    "const html = renderToStaticMarkup(<Quil />)",
    "if (!html.includes('Publish') || !html.includes('#868076') || manifest.version !== 1) throw Error('Bad export')",
  ].join('\n'))
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--strict', '--skipLibCheck',
    '--module', 'NodeNext', '--target', 'ES2020', '--jsx', 'react-jsx', resolve(dir, 'host.tsx')], { stdio: 'inherit' })
  execFileSync(process.execPath, [resolve(dir, 'host.js')], { stdio: 'inherit' })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
