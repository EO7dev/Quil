# Feature contract for the Quil workflow audit

- **Feature**  Authenticated creation, review, recovery and approved React export (DEF-012)
- **User outcome**  Keep the right design across sessions, approve a known change and take a static copy into a React application.
- **Status**  Scope approved for one draft PR by the repository owner. Release requires independent service evidence.

## Commands added or changed

Keep the strict command union. The engine adds optional targetRev (z.number().int().nonnegative().optional()) to record_candidate alongside the existing document baseRev. For example, a proposal recorded at baseRev 12 for a button at targetRev 2 remains fresh after another button changes. Absent target evidence requires regeneration. The engine computes the scope from the recorded node and recalculates deviations before apply_candidate. Never trust model-supplied rule IDs.

## State slices

| Slice | Subscription |
| --- | --- |
| Approved page order, node hierarchy and decisions | Immutable store snapshot |
| Save and cloud status | onSaveStatus and subscribeSyncStatus by project within the active account |
| Intake | Validated tab draft per provider and subject, no provider configuration |

## Errors and UI

| Code | Condition | Recovery |
| --- | --- | --- |
| CANDIDATE_INVALID | Missing or stale target | Regenerate |
| CONFLICT_NEEDS_CONFIRMATION | Effective rule would change | Review the resolved diff and confirm |
| STALE_BASE | Remote revision advanced | Keep local and remote, offer a separate copy |
| Export diagnostic | Invalid reference, unresolved asset or unsupported data | Identify affected node and stop before download |

## Engine API

~~~ts
QuilStore.drain(): Promise<void>
exportReact(state: ProjectState): { ok: true, source: string } | { ok: false, error: string }
recoverConflict(projectId: string): Promise<string>
~~~

## DEF-012 version 1

One UTF-8 Quil.tsx module with a default React component and named manifest. React automatic JSX runtime, ES2020 or newer, no editor imports. Add the file to a React host, import Quil from './Quil' and render <Quil />. Coding agents should preserve stable data IDs, page anchors, document order, links and resolved constants. Extend behavior in a wrapper. Treat regeneration as replacement. Additive metadata is compatible within v1. Reject unknown major versions.

Fixture mapping for Quil.tsx: page p1 contains section s1 with button b1 before text t1. A page color overridden by an instance value emits the instance value. A link to p2 references its anchor. Only committed page trees are traversed. No speculative specs, history, prompts, secrets or controls. Names remain escaped data, never identifiers or paths. Fail on missing assets, unsupported elements, invalid trees or links. Image metadata alone cannot supply image bytes. Forms are presentational.

## Fixtures and budgets

Use deterministic provider, fake IndexedDB and remote doubles. Bound upload batches to 100 operations and the server byte limit. Only retire exact acknowledgements. Keep account partitions isolated, leave unowned legacy storage untouched. Check benchmark budgets and compile and render the fixture. No credentials in traces, browser drafts or generated modules.

## Accessibility

Use keyboard buttons, visible labels, live save feedback and actionable errors. Do not rely on color or animation.

## Test plan

- Logic owner exercises stale targets, malicious text, lost acknowledgements, reload and two subjects.
- UI owner exercises intake editing, safe redirects, review and retry. Protected staging checks require disposable accounts, real remote acknowledgement and a compatible rollback rehearsal.

## Open questions

U-002 and U-005 track barrel coverage. Live Sonar configuration and staging evidence remain release gates. No production promotion or destructive migration is authorized here.
