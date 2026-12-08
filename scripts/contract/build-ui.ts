// CONTRACT-EXTRACT-001 — build QUIL_UI_PROPS from mechanical facts +
// curated annotations. The D4 dispatch static check runs here: payload keys
// from the AST are compared against the zod schema facts.

import type { ContractHeader, UiEntry, UiNeed } from './types';
import type { UiFacts } from './extract-ui';
import type { FunctionalityFacts } from './extract-facts';
import type { UiAnnotation } from './annotations';

export function buildUi(uiFacts: UiFacts, facts: FunctionalityFacts, ann: Record<string, UiAnnotation>, header: ContractHeader): {
  contractVersion: string;
  sourceCommit: string;
  engineApiHash: string;
  generator: string;
  entries: UiEntry[];
  appendix: { primitives: { symbol: string; file: string; count: number }[] };
} {
  const schemaByKey = new Map(facts.commands.map((c) => [c.type, c]));
  const entries: UiEntry[] = [];

  for (const f of uiFacts.components) {
    const id = f.id;
    const a = ann[id] ?? {};
    const dispatches = f.dispatches.map((d): import('./types').UiDispatch => {
      if (d.keys === null && d.type === null) {
        return { type: d.type ?? 'unknown', site: d.site, staticCheck: 'dynamic' as const, keys: null };
      }
      const cmdType = d.type;
      if (cmdType === null) {
        return { type: 'unknown', site: d.site, staticCheck: 'dynamic' as const, keys: d.keys ?? null };
      }
      if (d.hasCast) {
        return { type: cmdType, site: d.site, staticCheck: 'cast-bypass' as const, keys: d.keys ?? null };
      }
      const schema = schemaByKey.get(cmdType);
      if (!schema || d.keys === null) {
        return { type: cmdType, site: d.site, staticCheck: 'dynamic' as const, keys: d.keys ?? null };
      }
      const missing = schema.requiredKeys.filter((k) => !d.keys!.includes(k));
      const unknown = d.keys!.filter((k) => !schema.allKeys.includes(k));
      if (missing.length > 0) return { type: cmdType, site: d.site, staticCheck: 'missing-keys' as const, keys: d.keys, missing, unknown };
      if (unknown.length > 0) return { type: cmdType, site: d.site, staticCheck: 'unknown-keys' as const, keys: d.keys, missing, unknown };
      return { type: cmdType, site: d.site, staticCheck: 'ok' as const, keys: d.keys, missing, unknown };
    });

    // needs: commands dispatched, engine calls, slices read, error surface
    const needs: UiNeed[] = [];
    let n = 0;
    const seen = new Set<string>();
    const pushNeed = (kind: UiNeed['kind'], key: string, purpose: string, expects?: UiNeed['expects']) => {
      const k = `${kind}:${key}`;
      if (seen.has(k)) return;
      seen.add(k);
      n += 1;
      const nid = `${id}.N${n}`;
      const curated = a.needs?.[nid] ?? a.needs?.[key] ?? {};
      needs.push({
        id: nid,
        kind,
        key,
        purpose: curated.purpose ?? purpose,
        expects: curated.expects ?? expects,
        satisfiedBy: null, // filled by buildReconciliation
      });
    };
    for (const d of dispatches) if (d.type !== 'unknown') pushNeed('command', d.type, `Dispatches ${d.type} at ${d.site}`, { latency: 'same frame', idempotent: true, errorShape: 'CommandError' });
    for (const e of f.engineCalls) pushNeed('engine-call', e, `Calls engine.${e} through the barrel`, { errorShape: 'discriminated union { ok } | { ok: false, error }' });
    for (const s of [...f.selectorSlices, ...(a.slices ?? [])]) pushNeed('slice', s, `Reads ProjectState.${s} via selector`);
    if (f.readsCommandError) pushNeed('error', 'commandError', 'Renders controller.commandError via the apply-messages table', { errorShape: 'CommandError' });

    entries.push({
      id,
      file: f.file,
      symbol: f.symbol,
      kind: f.kind,
      mountedIn: a.mountedIn,
      props: f.props.map((p) => ({ name: p.name, type: p.type, required: p.required, default: p.hasDefault ? 'default' : null, direction: 'in' as const })),
      ambient: {
        controller: a.controller ?? [],
        slices: [...new Set([...f.selectorSlices, ...(a.slices ?? [])])].sort(),
        route: f.routeParams,
        hooks: f.hooks,
      },
      dispatches,
      engineCalls: f.engineCalls,
      navigates: f.navigates ? ['useNavigate / navigate()'] : [],
      needs,
      errorsHandled: f.readsCommandError ? [{ code: '*', surface: 'apply-messages table', copyRef: 'src/app/workspace/apply-messages.ts' }] : [],
      states: a.states ?? [],
      hotPath: a.hotPath ?? false,
      purpose: a.purpose ?? '',
      status: a.status ?? 'implemented',
      plannedSource: a.plannedSource ?? null,
      evidence: [f.evidence],
      symbols: f.symbols.length > 0 ? f.symbols : [f.symbol],
    });
  }

  return { ...header, entries: entries.sort((x, y) => x.id.localeCompare(y.id)), appendix: { primitives: uiFacts.primitives } };
}
