// CONTRACT-EXTRACT-001 — checker CLI (npm run contract:check).
// Recomputes mechanical facts, validates the committed artifacts
// (S1 is enforced by CI git-diff, S2–S7 here), and fails non-zero on any
// issue. Bootstrap note: coverage / closed-world checks activate once the
// respective artifact has content (Phase 2+); structural checks always run.

import * as fs from 'node:fs';
import { execSync } from 'node:child_process';
import { ROOT, checkAll, type MechanicalFacts } from './check';
import { extractFunctionalityFacts } from './extract-facts';
import { extractUiFacts } from './extract-ui';
import { loadAnnotations } from './annotations';

async function main(): Promise<number> {
  // Generated artifacts are committed after the source change. Track the
  // latest commit that can change extracted facts, excluding generated output.
  const sourceCommit = execSync(
    'git log -1 --format=%H -- src scripts/contract docs/contract/annotations',
    { cwd: ROOT, encoding: 'utf8' },
  ).trim();
  const facts = await extractFunctionalityFacts();
  const uiFacts = extractUiFacts();
  const mechanical: MechanicalFacts = {
    commandTypes: facts.commands.map((c) => c.type),
    errorCodes: facts.errorCodes,
    stateFields: facts.stateFields.map((f) => f.name),
    engineExports: facts.engineExports.map((e) => e.name),
    uiIds: uiFacts.components.map((c) => ({ id: c.id, file: c.file, symbol: c.symbol })),
    commandRequiredKeys: Object.fromEntries(facts.commands.map((c) => [c.type, c.requiredKeys])),
    engineApiHash: facts.engineApiHash,
    sourceCommit,
  };
  const read = (f: string): unknown => JSON.parse(fs.readFileSync(`${ROOT}/docs/contract/${f}`, 'utf8'));
  const artifacts = {
    functionality: read('QUIL_FUNCTIONALITY.json') as Parameters<typeof checkAll>[1]['functionality'],
    ui: read('QUIL_UI_PROPS.json') as Parameters<typeof checkAll>[1]['ui'],
    unresolved: read('QUIL_UNRESOLVED.json') as Parameters<typeof checkAll>[1]['unresolved'],
    resolved: read('QUIL_RESOLVED.json') as Parameters<typeof checkAll>[1]['resolved'],
  };
  const annotations = loadAnnotations();
  const issues = checkAll(mechanical, artifacts, {
    functionality: annotations.functionality as Record<string, Record<string, unknown>>,
    ui: annotations.ui as Record<string, Record<string, unknown>>,
    reconciliation: annotations.reconciliation as Record<string, Record<string, unknown>>,
  });
  if (issues.length === 0) {
    console.log('contract:check OK — artifacts are fresh, covered, closed-world and actionable');
    return 0;
  }
  const byCode = new Map<string, number>();
  for (const i of issues) byCode.set(i.code, (byCode.get(i.code) ?? 0) + 1);
  console.log(`contract:check FAILED — ${issues.length} issue(s):`);
  for (const [code, n] of [...byCode.entries()].sort()) console.log(`  ${code}: ${n}`);
  for (const i of issues.slice(0, 40)) console.log(`  [${i.code}] ${i.message}`);
  if (issues.length > 40) console.log(`  … ${issues.length - 40} more`);
  return 1;
}

void main().then((code) => process.exit(code)).catch((e) => {
  console.error('contract:check CRASHED:', e);
  process.exit(2);
});
