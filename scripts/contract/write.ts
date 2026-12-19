// CONTRACT-EXTRACT-001 — deterministic output: sorted keys, sorted arrays,
// LF endings, no wall-clock timestamps anywhere in the body.
// The Markdown twins are rendered FROM the JSON; they are never hand-edited.

import * as fs from 'node:fs/promises';
import { assertContractDirectory } from './directories';

/** Recursively sort object keys; sort arrays by their canonical JSON. */
export function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalize).sort((a, b) =>
      JSON.stringify(a) < JSON.stringify(b) ? -1 : JSON.stringify(a) > JSON.stringify(b) ? 1 : 0,
    );
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(value as Record<string, unknown>).sort()) {
      out[k] = canonicalize((value as Record<string, unknown>)[k]);
    }
    return out;
  }
  return value;
}

export function deterministicJsonStringify(value: unknown): string {
  return JSON.stringify(canonicalize(value), null, 2) + '\n';
}

// Stage exclusively in the same directory so readers never see partial files.
const publish = new Map<string, () => Promise<void>>([
  ['QUIL_FUNCTIONALITY.json', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_FUNCTIONALITY.json')],
  ['QUIL_FUNCTIONALITY.md', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_FUNCTIONALITY.md')],
  ['QUIL_UI_PROPS.json', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_UI_PROPS.json')],
  ['QUIL_UI_PROPS.md', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_UI_PROPS.md')],
  ['QUIL_RESOLVED.json', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_RESOLVED.json')],
  ['QUIL_RESOLVED.md', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_RESOLVED.md')],
  ['QUIL_UNRESOLVED.json', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_UNRESOLVED.json')],
  ['QUIL_UNRESOLVED.md', () => fs.rename('docs/contract/.quil-stage', 'docs/contract/QUIL_UNRESOLVED.md')],
]);

export async function writeDeterministic(file: string, content: string): Promise<void> {
  const rename = publish.get(file);
  if (!rename) throw new Error('Unknown contract output');
  assertContractDirectory();
  const stage = await fs.open('docs/contract/.quil-stage', 'wx');
  try {
    try {
      await stage.writeFile(content.replace(/\r\n/g, '\n'), 'utf8');
    } finally {
      await stage.close();
    }
    await rename();
  } catch (error) {
    await fs.unlink('docs/contract/.quil-stage');
    throw error;
  }
}

// ---------------------------------------------------------------------------
// Markdown twins. Each renders a summary table + per-entry blocks straight
// from the generated JSON objects. Planned entries are rendered in a separate
// labelled block so planned behaviour can never be read as existing.
// ---------------------------------------------------------------------------

function esc(s: string): string {
  return s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

export function renderFunctionalityMd(artifact: unknown, openGapUi: { id: string; title: string; severity: string }[]): string {
  const a = artifact as {
    contractVersion: string;
    sourceCommit: string;
    engineApiHash: string;
    entries: {
      id: string;
      area: string;
      kind: string;
      name: string;
      status: string;
      userOutcome: string;
      evidence: string[];
      consumers?: string[];
      plannedSource?: string | null;
    }[];
  };
  const lines: string[] = [];
  lines.push('# QUIL_FUNCTIONALITY', '');
  lines.push(`> Generated from code. Do not hand-edit: change the code or the annotation, then \`npm run contract:generate\`. \`contractVersion\` ${a.contractVersion} · \`sourceCommit\` ${a.sourceCommit} · \`engineApiHash\` ${a.engineApiHash.slice(0, 12)}…`, '');
  lines.push('## If you are the UI engineer, start here', '');
  lines.push('This is what the engine can do, how to call it, and what states and errors you must render.', '');
  lines.push('- Pick your surface in [QUIL_UI_PROPS](./QUIL_UI_PROPS.md) and follow its `needs[]` to the entries here.');
  lines.push('- `status: planned` items live in their own block at the bottom — they do **not** exist yet.');
  lines.push('- Found a gap? Add it to `annotations/reconciliation.json` (see [README](./README.md)).');
  lines.push('');
  const gapUi = openGapUi;
  lines.push(`## Open GAP-UI issues (${gapUi.length})`, '');
  if (gapUi.length === 0) lines.push('_None._', '');
  else {
    lines.push('| Issue | Severity | Title |', '|---|---|---|');
    for (const g of gapUi) lines.push(`| ${g.id} | ${g.severity} | ${esc(g.title)} |`);
    lines.push('');
  }
  const implemented = a.entries.filter((e) => e.status !== 'planned');
  const planned = a.entries.filter((e) => e.status === 'planned');
  const byArea = new Map<string, typeof implemented>();
  for (const e of implemented) {
    if (!byArea.has(e.area)) byArea.set(e.area, [] as unknown as typeof implemented);
    byArea.get(e.area)!.push(e);
  }
  for (const area of [...byArea.keys()].sort()) {
    lines.push(`## ${area}`, '');
    lines.push('| ID | Kind | Name | Status | Consumers | Outcome | Evidence |', '|---|---|---|---|---|---|---|');
    for (const e of byArea.get(area)!) {
      lines.push(
        `| ${e.id} | ${e.kind} | ${esc(e.name)} | ${e.status} | ${(e.consumers ?? []).join(', ') || '—'} | ${esc(e.userOutcome)} | ${e.evidence.join(', ')} |`,
      );
    }
    lines.push('');
  }
  lines.push('## PLANNED — specified but not built (never treat as existing)', '');
  if (planned.length === 0) lines.push('_None._', '');
  else {
    lines.push('| ID | Area | Name | Planned source |', '|---|---|---|---|');
    for (const e of planned) lines.push(`| ${e.id} | ${e.area} | ${esc(e.name)} | ${e.plannedSource ?? '—'} |`);
    lines.push('');
  }
  return lines.join('\n') + '\n';
}

export function renderUiPropsMd(artifact: unknown, openGapLogic: { id: string; title: string; severity: string }[]): string {
  const a = artifact as {
    contractVersion: string;
    sourceCommit: string;
    engineApiHash: string;
    entries: {
      id: string;
      file: string;
      symbol: string;
      kind: string;
      purpose: string;
      status: string;
      needs: { id: string; kind: string; key: string; satisfiedBy: string | null }[];
      dispatches: { type: string; site: string; staticCheck: string }[];
      evidence: string[];
      plannedSource?: string | null;
    }[];
    appendix: { primitives: { symbol: string; file: string; count: number }[] };
  };
  const lines: string[] = [];
  lines.push('# QUIL_UI_PROPS', '');
  lines.push(`> Generated from code. Do not hand-edit: change the code or the annotation, then \`npm run contract:generate\`. \`contractVersion\` ${a.contractVersion} · \`sourceCommit\` ${a.sourceCommit} · \`engineApiHash\` ${a.engineApiHash.slice(0, 12)}…`, '');
  lines.push('## If you are the logic engineer, start here', '');
  lines.push('This is what every UI surface takes in, emits, and demands from the logic.', '');
  lines.push('- `needs[]` with `satisfiedBy: null` are unmet demands — they are also listed in [QUIL_UNRESOLVED](./QUIL_UNRESOLVED.md).');
  lines.push('- `dispatches[].staticCheck` tells you whether the payload was statically verified against the zod schema.');
  lines.push('- Found a gap? Add it to `annotations/reconciliation.json` (see [README](./README.md)).');
  lines.push('');
  lines.push(`## Open GAP-LOGIC issues (${openGapLogic.length})`, '');
  if (openGapLogic.length === 0) lines.push('_None._', '');
  else {
    lines.push('| Issue | Severity | Title |', '|---|---|---|');
    for (const g of openGapLogic) lines.push(`| ${g.id} | ${g.severity} | ${esc(g.title)} |`);
    lines.push('');
  }
  const implemented = a.entries.filter((e) => e.status !== 'planned');
  const planned = a.entries.filter((e) => e.status === 'planned');
  lines.push('## Surfaces and components', '');
  lines.push('| ID | File | Symbol | Kind | Dispatches | Needs | Purpose | Evidence |', '|---|---|---|---|---|---|---|---|');
  for (const e of implemented) {
    lines.push(
      `| ${e.id} | ${e.file} | ${e.symbol} | ${e.kind} | ${e.dispatches.length} (${e.dispatches.filter((d) => d.staticCheck !== 'ok' && d.staticCheck !== 'dynamic').length} flagged) | ${e.needs.map((n) => n.id).join(', ') || '—'} | ${esc(e.purpose)} | ${e.evidence.join(', ')} |`,
    );
  }
  lines.push('');
  lines.push('## PLANNED — specified but not built (never treat as existing)', '');
  if (planned.length === 0) lines.push('_None._', '');
  else {
    lines.push('| ID | File | Symbol | Planned source |', '|---|---|---|---|');
    for (const e of planned) lines.push(`| ${e.id} | ${e.file} | ${e.symbol} | ${e.plannedSource ?? '—'} |`);
    lines.push('');
  }
  lines.push('## Appendix: src/ui primitives', '');
  lines.push('| Symbol | File | Exports |', '|---|---|---|');
  for (const p of a.appendix.primitives) lines.push(`| ${p.symbol} | ${p.file} | ${p.count} |`);
  lines.push('');
  return lines.join('\n') + '\n';
}

export function renderUnresolvedMd(artifact: unknown): string {
  const a = artifact as {
    contractVersion: string;
    sourceCommit: string;
    issues: {
      id: string;
      type: string;
      severity: string;
      owner: string;
      title: string;
      detail: string;
      options: { label: string; tradeoff: string }[];
      recommended: string;
      acceptance: string;
      status: string;
      source: string;
    }[];
  };
  const lines: string[] = [];
  lines.push('# QUIL_UNRESOLVED', '');
  lines.push(`> Generated. Open issues only; closing an issue moves it to [QUIL_RESOLVED](./QUIL_RESOLVED.md). \`contractVersion\` ${a.contractVersion} · \`sourceCommit\` ${a.sourceCommit}`, '');
  lines.push('| ID | Type | Severity | Owner | Status | Title | Acceptance |', '|---|---|---|---|---|---|---|');
  for (const i of a.issues) {
    lines.push(`| ${i.id} | ${i.type} | ${i.severity} | ${i.owner} | ${i.status} | ${esc(i.title)} | ${esc(i.acceptance)} |`);
  }
  lines.push('');
  for (const i of a.issues) {
    lines.push(`### ${i.id} — ${i.title}`, '');
    lines.push(`${i.detail}`, '');
    if (i.options.length > 0) {
      lines.push('Options:');
      for (const o of i.options) lines.push(`- ${o.label} — ${o.tradeoff}`);
      lines.push('');
    }
    lines.push(`Recommended: ${i.recommended}`, '');
    lines.push(`Acceptance: ${i.acceptance}`, '');
    lines.push(`Status: \`${i.status}\` · Source: \`${i.source}\``, '');
  }
  return lines.join('\n') + '\n';
}

export function renderResolvedMd(artifact: unknown): string {
  const a = artifact as {
    contractVersion: string;
    sourceCommit: string;
    entries: { id: string; type: string; ui?: string[]; fn?: string[]; closes: string | null; verifiedBy: string[]; resolvedAt: string }[];
  };
  const lines: string[] = [];
  lines.push('# QUIL_RESOLVED', '');
  lines.push(`> Generated. Verified need↔capability matches and closed issues. \`contractVersion\` ${a.contractVersion} · \`sourceCommit\` ${a.sourceCommit}`, '');
  lines.push('| ID | Type | UI | FN | Closes | Verified by |', '|---|---|---|---|---|---|');
  for (const r of a.entries) {
    lines.push(`| ${r.id} | ${r.type} | ${(r.ui ?? []).join(', ') || '—'} | ${(r.fn ?? []).join(', ') || '—'} | ${r.closes ?? '—'} | ${r.verifiedBy.join('; ')} |`);
  }
  lines.push('');
  return lines.join('\n') + '\n';
}
