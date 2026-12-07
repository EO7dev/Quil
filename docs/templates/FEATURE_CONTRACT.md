# Feature contract: <feature name>

One page. Fill every section before opening the contract PR (see `docs/COLLABORATION.md`). Both owners approve this document before implementation starts.

- **Feature:**
- **User outcome (one sentence):**
- **Status:** draft | approved | implemented | superseded

## Commands added / changed

For each: zod shape (paste the schema, strict), example payload, and who authored it.

```ts
// type: '...'
// commandId: ...
// baseRev: ...
// scope: ...
```

## State slices the UI reads

| Slice | Selector / subscribeSlice | Stability (must be primitive or stable ref) |
|---|---|---|

## Error codes and proposed UX per code

| Code | When | UI treatment (copy owner: UI) |
|---|---|---|

## Engine API added

Signatures only (paste from the stub). Anything beyond the barrel (`src/engine/index.ts`) is out of contract.

```ts
export function …(args: { … }): Promise<Result<…>>
```

## Fixtures / mock behaviour

Which deterministic mock covers the feature; what the stub returns before the real implementation lands.

## Budgets touched

Perf (`docs/PERF.md` budgets, `npm run bench`), security (BYOK keys, injection surface), persistence (op-log growth). State the budget and how it is checked.

## A11y notes

Keyboard operability, focus, `aria-live` for async status, reduced motion.

## Test plan (split by owner)

- Logic owner: adversarial/negative first (malformed, stale, duplicate, partial failure).
- UI owner: rendering, interaction, a11y; one end-to-end in `tests/ui/`.

## Open questions
