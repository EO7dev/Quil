// CONTRACT-EXTRACT-001 — generator orchestrator.
// Extracts mechanical facts, merges curated annotations, writes the four
// artifacts (JSON + Markdown twins) deterministically. Regenerate after any
// change to engine/index.ts, core schemas, or UI surfaces — contract:check
// fails on stale output. Never hand-edit the generated files.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { execSync } from 'node:child_process';
import { ROOT } from './check';
import { extractFunctionalityFacts } from './extract-facts';
import { extractUiFacts } from './extract-ui';
import { buildFunctionality } from './build-functionality';
import { buildUi } from './build-ui';
import { buildReconciliation } from './build-reconcile';
import { loadAnnotations } from './annotations';
import { CONTRACT_VERSION, GENERATOR_VERSION } from './types';
import { writeDeterministic, renderFunctionalityMd, renderUiPropsMd, renderUnresolvedMd, renderResolvedMd } from './write';

export async function generate(skeleton = false): Promise<{ written: string[] }> {
  const sourceCommit = execSync('git rev-parse HEAD', { cwd: ROOT, encoding: 'utf8' }).trim();
  const facts0 = await extractFunctionalityFacts();
  if (skeleton) {
    // Phase 1 bootstrap: header-only artifacts; coverage checks stay gated
    // until the builders land (Phase 2+).
    const header = {
      contractVersion: CONTRACT_VERSION,
      sourceCommit,
      engineApiHash: facts0.engineApiHash,
      generator: GENERATOR_VERSION,
    };
    const outDir = `${ROOT}/docs/contract`;
    const functionality = { ...header, entries: [] };
    const ui = { ...header, entries: [], appendix: { primitives: [] } };
    const unresolved = { ...header, issues: [] };
    const resolved = { ...header, entries: [] };
    const files: [string, string][] = [
      ['QUIL_FUNCTIONALITY.json', JSON.stringify(functionality, null, 2)],
      ['QUIL_UI_PROPS.json', JSON.stringify(ui, null, 2)],
      ['QUIL_UNRESOLVED.json', JSON.stringify(unresolved, null, 2)],
      ['QUIL_RESOLVED.json', JSON.stringify(resolved, null, 2)],
      ['QUIL_FUNCTIONALITY.md', renderFunctionalityMd(functionality, [])],
      ['QUIL_UI_PROPS.md', renderUiPropsMd(ui, [])],
      ['QUIL_UNRESOLVED.md', renderUnresolvedMd(unresolved)],
      ['QUIL_RESOLVED.md', renderResolvedMd(resolved)],
    ];
    const written0: string[] = [];
    for (const [name, content] of files) {
      writeDeterministic(`${outDir}/${name}`, content + '\n');
      written0.push(name);
    }
    return { written: written0 };
  }
  const [facts, uiFacts] = [facts0, extractUiFacts()];
  const annotations = loadAnnotations();

  const header = {
    contractVersion: CONTRACT_VERSION,
    sourceCommit,
    engineApiHash: facts.engineApiHash,
    generator: GENERATOR_VERSION,
  };

  const functionality = buildFunctionality(facts, annotations.functionality, header);
  const ui = buildUi(uiFacts, facts, annotations.ui, header);
  const recon = buildReconciliation(facts, uiFacts, functionality, ui, annotations.reconciliation, header);

  const outDir = path.join(ROOT, 'docs/contract');
  const files: [string, string][] = [
    ['QUIL_FUNCTIONALITY.json', JSON.stringify(functionality, null, 2)],
    ['QUIL_UI_PROPS.json', JSON.stringify(ui, null, 2)],
    ['QUIL_UNRESOLVED.json', JSON.stringify(recon.unresolved, null, 2)],
    ['QUIL_RESOLVED.json', JSON.stringify(recon.resolved, null, 2)],
  ];
  const openGapUi = recon.unresolved.issues.filter((i: { type: string; status: string }) => i.type === 'GAP-UI' && i.status !== 'verified').map((i: { id: string; title: string; severity: string }) => ({ id: i.id, title: i.title, severity: i.severity }));
  const openGapLogic = recon.unresolved.issues.filter((i: { type: string; status: string }) => i.type === 'GAP-LOGIC' && i.status !== 'verified').map((i: { id: string; title: string; severity: string }) => ({ id: i.id, title: i.title, severity: i.severity }));
  const md: [string, string][] = [
    ['QUIL_FUNCTIONALITY.md', renderFunctionalityMd(functionality, openGapUi)],
    ['QUIL_UI_PROPS.md', renderUiPropsMd(ui, openGapLogic)],
    ['QUIL_UNRESOLVED.md', renderUnresolvedMd(recon.unresolved)],
    ['QUIL_RESOLVED.md', renderResolvedMd(recon.resolved)],
  ];
  const written: string[] = [];
  for (const [name, content] of [...files, ...md]) {
    writeDeterministic(path.join(outDir, name), content + '\n');
    written.push(name);
  }
  return { written };
}

export function main(): void {
  const skeleton = process.argv.includes('--skeleton');
  void generate(skeleton).then((r) => {
    console.log(`contract:generate wrote ${r.written.length} files to docs/contract/`);
  }).catch((e) => {
    console.error('contract:generate FAILED:', e);
    process.exit(1);
  });
}

if (import.meta.url === `file://${process.argv[1]}`) main();
void fs;
void path;
