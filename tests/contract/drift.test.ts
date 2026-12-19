// CONTRACT-EXTRACT-001 — drift test (S4 wired into `npm test`).
// Regenerates all eight artifacts in memory and compares them byte-for-byte
// with the committed files under docs/contract/, with one documented
// exception: `sourceCommit` / `raisedAt` / header provenance hashes track
// HEAD at generation time and are therefore normalized on both sides before
// comparing. Those fields are validated against HEAD separately by
// contract:check (HEADER_COMMIT). Everything else must be byte-identical —
// any code change that alters the engine API, command schemas, UI surfaces
// or annotations without a `npm run contract:generate` commit fails here.

import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { buildAll } from '../../scripts/contract/generate';

const ARTIFACTS = [
  'QUIL_FUNCTIONALITY.json',
  'QUIL_UI_PROPS.json',
  'QUIL_UNRESOLVED.json',
  'QUIL_RESOLVED.json',
  'QUIL_FUNCTIONALITY.md',
  'QUIL_UI_PROPS.md',
  'QUIL_UNRESOLVED.md',
  'QUIL_RESOLVED.md',
];

/** Commit-hash fields move with HEAD; normalize them (see file header). */
function normalize(s: string): string {
  return s
    .replace(/"(?:sourceCommit|raisedAt|resolvedAt)": "[0-9a-f]{7,40}"/g, '"_": "sha"')
    .replace(/`sourceCommit` [0-9a-f]{7,40}/g, '`sourceCommit` sha');
}

describe('contract artifact drift (S4)', () => {
  it('committed artifacts match a fresh regeneration (modulo provenance hashes)', { timeout: 30_000 }, async () => {
    const contents = await buildAll(false);
    for (const name of ARTIFACTS) {
      const file = path.resolve(process.cwd(), 'docs/contract', name);
      expect(fs.existsSync(file), `${name} missing — run npm run contract:generate`).toBe(true);
      const committed = fs.readFileSync(file, 'utf8');
      expect(normalize(committed), `${name} is stale — run npm run contract:generate and commit`).toBe(normalize(contents[name] + '\n'));
    }
  });
});
