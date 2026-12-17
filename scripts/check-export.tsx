import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { demoProject } from '../src/core'
import { exportReact } from '../src/engine/export-react'

const fixture = demoProject()
const button = fixture.nodes.get('el-demo-btn-1' as never)
if (!button) throw Error('Missing demo button')
button.props.label = 'Publish <unsafe>'
const result = exportReact(fixture)
if (!result.ok) throw Error(result.error)
const root = process.cwd()
const dir = mkdtempSync(resolve('.consumer-'))
try {
  process.chdir(dir)
  writeFileSync('Quil.tsx', result.source, { flag: 'wx' })
  writeFileSync('host.tsx', [
    "import Quil, { manifest } from './Quil.js'",
    "import { renderToStaticMarkup } from 'react-dom/server'",
    "const html = renderToStaticMarkup(<Quil />)",
    "if (!html.includes('Publish &lt;unsafe&gt;') || !html.includes('#868076') || manifest.version !== 1) throw Error('Bad export')",
  ].join('\n'), { flag: 'wx' })
  process.chdir(root)
  execFileSync(process.execPath, ['node_modules/typescript/bin/tsc', '--strict', '--skipLibCheck',
    '--module', 'NodeNext', '--target', 'ES2020', '--jsx', 'react-jsx', resolve(dir, 'host.tsx')], { stdio: 'inherit' })
  execFileSync(process.execPath, [resolve(dir, 'host.js')], { stdio: 'inherit' })
} finally {
  process.chdir(root)
  rmSync(dir, { recursive: true, force: true })
}
