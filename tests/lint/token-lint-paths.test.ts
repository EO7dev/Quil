// ENG-EXTRACT-001: token-lint hard-coded paths must stay real.
// A stale path in HEX_EXEMPT (or any hard-coded scan target) would silently
// stop the anti-slop scan from covering a file. Every exemption must exist
// on disk and be under a scanned root.
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

// Import the .mjs script's exports (token-lint.mjs exports what its tests use).
import { HEX_EXEMPT, SCAN_ROOTS } from '../../scripts/token-lint.mjs'

describe('token-lint hard-coded paths', () => {
  it('every hex-exempt file exists and is under a scanned root', () => {
    for (const p of HEX_EXEMPT) {
      expect(existsSync(resolve(process.cwd(), p)), `${p} must exist`).toBe(true)
      expect(
        SCAN_ROOTS.some((root) => p.startsWith(root)),
        `${p} must be under a scanned root`,
      ).toBe(true)
    }
  })

  it('does not exempt moved engine files (element-ops moved to src/engine in ENG-EXTRACT-001)', () => {
    expect([...HEX_EXEMPT].some((p) => p.includes('element-ops'))).toBe(false)
  })
})
