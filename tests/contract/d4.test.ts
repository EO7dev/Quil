import { buildReconciliation } from '../../scripts/contract/build-reconcile';
// CONTRACT-EXTRACT-001 — D4 dispatch static-check unit tests.
// Synthetic fixtures: good payload, missing required key, unknown key,
// dynamic (no literal) and cast-bypass. Exercises the buildUi classification
// against schema facts derived from the real core schemas.

import { describe, expect, it } from 'vitest';
import { buildUi } from '../../scripts/contract/build-ui';
import type { UiFacts } from '../../scripts/contract/extract-ui';
import type { FunctionalityFacts } from '../../scripts/contract/extract-facts';
import type { ContractHeader } from '../../scripts/contract/types';

const HEADER: ContractHeader = { contractVersion: '1.0.0', sourceCommit: 'commit', engineApiHash: 'hash', generator: '1.0.0' };

const SCHEMA_FACTS: FunctionalityFacts['commands'] = [
  {
    type: 'set_property',
    schemaSymbol: 'setPropertyCommandSchema',
    fields: [
      { name: 'type', type: 'literal', required: true },
      { name: 'commandId', type: 'string', required: true },
      { name: 'targetId', type: 'string', required: true },
      { name: 'property', type: 'string', required: true },
      { name: 'value', type: 'unknown', required: true },
    ],
    requiredKeys: ['type', 'commandId', 'targetId', 'property', 'value'],
    allKeys: ['type', 'commandId', 'targetId', 'property', 'value', 'scope', 'gestureId', 'baseRev'],
    raises: [], reads: [], writes: [], writesVerified: true,
    evidence: [], symbols: [],
  },
];

function uiFactsWith(dispatch: UiFacts['components'][number]['dispatches']): UiFacts {
  return {
    components: [
      {
        id: 'UI-workspace-Fixture', file: 'src/app/workspace/Fixture.tsx', symbol: 'Fixture', kind: 'surface',
        props: [], hooks: [], selectorSlices: [], dispatches: dispatch, engineCalls: [], navigates: false,
        routeParams: [], importsCore: [], importsCoreTypesOnly: true, readsCommandError: false,
        symbols: ['Fixture'], evidence: 'src/app/workspace/Fixture.tsx:1-10', evidenceStart: 1, evidenceEnd: 10,
      },
    ],
    primitives: [],
    stateFieldNames: [],
  };
}

const FACTS = { commands: SCHEMA_FACTS, errorCodes: [], stateFields: [], bounds: [], engineExports: [], engineApiHash: 'hash' } as unknown as FunctionalityFacts;

describe('D4 dispatch static check', () => {
  const run = (dispatch: UiFacts['components'][number]['dispatches']) =>
    buildUi(uiFactsWith(dispatch), FACTS, {}, HEADER).entries[0]!.dispatches[0]!;

  it('good payload → ok', () => {
    const d = run([{ type: 'set_property', site: 'Fixture.tsx:5', keys: ['type', 'commandId', 'targetId', 'property', 'value'], hasCast: false, castKind: null }]);
    expect(d.staticCheck).toBe('ok');
  });
  it('missing required key → missing-keys', () => {
    const d = run([{ type: 'set_property', site: 'Fixture.tsx:5', keys: ['type', 'commandId', 'targetId'], hasCast: false, castKind: null }]);
    expect(d.staticCheck).toBe('missing-keys');
    expect(d.missing).toContain('property');
  });
  it('unknown key (strict schema) → unknown-keys', () => {
    const d = run([{ type: 'set_property', site: 'Fixture.tsx:5', keys: ['type', 'commandId', 'targetId', 'property', 'value', 'bogus'], hasCast: false, castKind: null }]);
    expect(d.staticCheck).toBe('unknown-keys');
    expect(d.unknown).toContain('bogus');
  });
  it('non-literal payload → dynamic (never guessed)', () => {
    const d = run([{ type: null, site: 'Fixture.tsx:5', keys: null, hasCast: false, castKind: null }]);
    expect(d.staticCheck).toBe('dynamic');
  });
  it('as never cast → cast-bypass even when keys match', () => {
    const d = run([{ type: 'set_property', site: 'Fixture.tsx:5', keys: ['type', 'commandId', 'targetId', 'property', 'value'], hasCast: true, castKind: 'as never' }]);
    expect(d.staticCheck).toBe('cast-bypass');
  });
});

it('preserves issue IDs when duplication is fixed and reopens U-006 on a new schema mismatch', () => {
  function reconcile(keys: string[]) {
    const input = uiFactsWith([
      {type:'set_property',site:'Fixture.tsx:5',keys,hasCast:false,castKind:null},
      {type:'set_property',site:'Fixture.tsx:8',keys,hasCast:true,castKind:'as never'},
    ]);
    input.components[0]!.file = 'src/app/workspace/Inspector.tsx';
    const ui = buildUi(input, FACTS, {}, HEADER);
    return buildReconciliation(FACTS, input, {entries: []}, ui, {
      'U-006': {verifiedBy:['Duplicate submits a valid batch']},
    }, HEADER);
  }
  const keys = ['type','commandId','targetId','property','value'];
  const fixed = reconcile(keys);
  expect(fixed.resolved.entries.some(e => e.closes === 'U-006')).toBe(true);
  const regression = reconcile([...keys,'bogus']);
  expect(regression.unresolved.issues).toContainEqual(expect.objectContaining({id:'U-006',type:'MISMATCH'}));
  for (const run of [fixed, regression]) {
    expect(run.unresolved.issues).toContainEqual(expect.objectContaining({id:'U-008',type:'UNTYPED-BOUNDARY'}));
  }
});
