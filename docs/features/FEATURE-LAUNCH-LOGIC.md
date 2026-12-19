# Launch logic contract

Approved scope for the logic owner, #72–90, #92, #94, #96, #98, #100, #102, #104, #106, #109, #111, #113, #114 and #117. UI integration follows separately. Users can refine one phrase, reuse approved designs, review generated drafts independently and inspect a static React handoff.

## Commands and state

The strict command schemas in src/core/commands.ts accept commandId and baseRev. Authored edits use store.dispatch. A stale selection or failed validation leaves the entire transaction unchanged.

- set_typography takes targetId, targetRev, property, value (null clears), scope (global, page or instance), optional range and confirmation. Page and global match the selected kind. Only instance accepts a half-open UTF-16 range at grapheme boundaries. Highlighted words keep independent property decisions. A text change cannot silently move their offsets. Clearing reveals the broader rule.
- copy_design takes sourcePageId and either a fresh pageId with name and optional template purpose, or an existing pageId and source sectionId. Copy the subtree and mapped exceptions once. Leave project rules shared. Do not transfer interviews or proposal history.
- register_image takes projectId and image metadata with a content address. Store verified bytes first, outside the replicated op log, under authenticated project ownership. Existing metadata without bytes remains readable and blocks image export.

The optional fields extend v4 snapshots. Older clients must upgrade before editing new commands. Observe store state revision, intakeRev and page spec version. Read isolated snapshots through the engine barrel.

## Engine reads and operations

- typography(state, targetId, range?) returns catalogue, project default, runs and mixed properties with rule origins. Preview conflicts before sending confirmation.
- designContext(store, pageId) returns input, provenance, remaining questions and revisions. blueprints(store, ids, model, signal?) returns read, subscribe, cancel, retry and done. One page uses the same path as many. Never auto-approve.
- proposeCandidates accepts a variation choice. Local precedence is range, instance, page, global, then authored props and project defaults. Nearby styles are advisory. Retry requires a live store and unchanged snapshot.
- importImage, exportReadiness and exportPackage use the active account. Packages contain source, manifest, dependency instructions and referenced files. Source-only export stays available for projects without images.

## Recovery and accessibility

For STALE_BASE, STALE or missing targets, ask for reselection. For CONFLICT_NEEDS_CONFIRMATION show inherited and proposed values and offer adoption, a local exception or a broader edit. On invalid input block the action. On timeouts and network errors keep work and offer retry. Announce each job status and export blocker to assistive technology. UI owns focus, keyboard controls and announcements.

## Verification and budgets

Logic tests use scripted models, stale revisions, disposal, malformed responses, account changes, copy rollback, overlapping Unicode ranges and a clean React consumer. UI owns interaction tests and U-004/U-005 consumption. Bound generation to two simultaneous pages per run, 12 unique pages, 30 seconds per call and 64 KiB on the wire. Keep existing command latency limits. Deployment requires the private project image migration. No deployment is part of this PR.
