# Guided design logic

**Status** Draft for logic and UI review. The implementation covers discovery, page context, proposal validation and project typography. UI integration is separate.

**User outcome** A designer can answer project questions before choosing pages, then refine one section at a time with previous decisions in context.

## Commands

The logic owner reuses the strict command schemas in [commands.ts](../../src/core/commands.ts). No new command, persisted field or error code. Existing commands require a fresh commandId and current baseRev. For example,

```json
{"type":"edit_intake_fact","commandId":"cmd-font","baseRev":7,"scope":{"kind":"project"},"factId":"brand-typeface","answer":"Archivo"}
```

- Discovery coverage can complete without pages. Project confirmation still requires a stated purpose and a nonempty page list. Use the approved list when creating the project.
- Page intake writes must target an existing page. Removing a page clears its answers and confirmation. Keep project and page answers separate.
- The project fact `brand-typeface` accepts manual catalogue choices or null to clear. Model-supplied facts cannot set it. React export requires the selected Fontsource package in the consuming project.
- Rejecting the final pending proposal updates its frame status. Preview stays outside the document.

## State and engine handoff

| Read | Subscription |
| --- | --- |
| Project and page answers | intakeRev, a number |
| Pages, startingPageId and pageSpecs | stable map entries or primitive IDs and versions |
| Decisions and candidateTrail | rev for invalidation, then read the relevant records |

No additions to the public engine barrel. Use runIntakeTurn with its existing optional page scope. Previous approved pages provide examples, never global authority. Context includes up to four reference pages, twelve examples per reference and thirty-two approved project or current-page styles. The existing resolver still enforces applicable decisions. The variation filter is internal and tested with an injected provider. Agree on public controls before UI integration. UI code must not import engine internals.

## Errors and interaction

| Existing code | UI response |
| --- | --- |
| INVALID_COMMAND | Explain the missing purpose or page before confirmation. |
| TARGET_MISSING | Keep the answer visible and ask the user to reselect a page. |
| PROPERTY_INVALID | Keep the previous font and show the catalogue choices. |
| CONTEXT_INVALID | Explain what changed and offer regeneration. |
| PROVIDER_ERROR or ABORTED | Keep the design unchanged and offer retry or cancellation. |

UI review should verify labelled keyboard controls, visible focus, text status announcements, reduced motion and easy recovery from invalid responses.

## Fixtures, budgets and tests

Logic uses scripted providers in tests only. Exercise missing pages, renamed targets, invalid fonts, a changed brief during generation and a mixed batch that exceeds the selected variation. Preserve the 30-second generation timeout and the production command p95 below 2 ms. Existing BYOK transport, snapshot format and approval commands remain in use. No new storage destination.

The UI owner should test choosing a starting page, revisiting an answer, comparing layouts, approving a component and moving to another page without copying answers. Verify keyboard and mobile behaviour in the integration PR.

## Open questions

No dedicated issue in [QUIL_UNRESOLVED](../contract/QUIL_UNRESOLVED.md). U-004 and U-005 relate to UI consumers. Both owners should review the discovery and typography semantics and agree on the UI access path for variation controls before integration.
