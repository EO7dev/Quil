# Decision and Risk Register

**Part of:** `.zcode/design-system/` planning deliverable · **Date:** 2026-12-03
This register is the single place where approved decisions, unresolved decisions, assumptions, source conflicts, technical risks, and deferred functionality are tracked. Statuses use the plan vocabulary (`NOT_STARTED … DEFERRED`). **Nothing here is resolved silently.**

---

## 1. Approved decisions (binding on this plan)

| ID | Decision | Basis | Status |
|---|---|---|---|
| DEC-001 | **Dark Technical Studio** replaces Paper/Ink light-first as Quil's visual direction. Product principles, workspace architecture, state contracts, accessibility/motion rules, and phase order are unchanged. | User's explicit selection in the planning mandate; this plan §2 | `APPROVED` |
| DEC-013 | Launch sequencing is **dark-first**. The former contract item "confirm light-first launch" (DESIGN_IMPLEMENTATION_CONTRACT §4.1; IMPLEMENTATION_SEQUENCE Phase 0.1) is superseded by DEC-001. | Follows from DEC-001 | `APPROVED` |
| DEC-016 | Remove the mechanical pressed-state (`base.css` translateY(3px) + 3px border-bottom edge); pressed state = fill change only. The authority already forbade it for Paper/Ink ("no previous violet/mechanical-button requirement"); the ban carries to the dark direction. | `design_plan (2).md` §3; style V6 | `APPROVED` |
| DEC-017 | Undefined token usages (`--space-0-5`, `--accent-ink`, `--type-base`, `--space-8`) are removed/fixed per Stage 1 §7.3; no speculative aliases. | Constitution §8 rule | `APPROVED` |
| DEC-015 | The canvas is a **receded, darker** surface than the shell (`--canvas #101216` < `--shell #1C1F24`), with the light artboard (`--canvas-paper`) as the hero. Current `--canvas-bg = --bg` violates the direction. | Dark Technical Studio characteristic 3; validated 1.13× step + separators | `APPROVED` (structure) — values ride on DEC-002 |
| DEC-014s | Motion structure: four duration tokens (dock/popover/selection/dialog) + two easings + reduced-motion zeroing; no decorative motion. | Authority §6 values | `APPROVED` (structure); values ride on DEC-014 |

## 2. Proposed authority-document revisions (to execute in IMP-001 after user approval — originals untouched in this planning task)

The Dark direction requires the following amendments so it becomes the single source of truth. Until amended, these five documents and this plan disagree by design, and the register is the tie-breaker.

| Document | Section | Proposed change | Justification |
|---|---|---|---|
| `design_plan (2).md` | §3 | Replace the Paper/Ink visual-direction paragraph and light/dark token table with the Dark Technical Studio principles (01 §4) and the approved token table (TOK-001…021); keep typography/spacing/geometry/motion subsections, updated per DEC-003/004/014 outcomes. Retain the forbidden-treatments list. | User decision supersedes §3; §4–9 remain valid |
| `.zcode/plans/design-plan-report.md` | §2 | Replace the Paper/Ink palette table with a pointer to the Dark Technical Studio token table (single source; no duplicated hex). | Keep compiled plan conforming |
| `.zcode/plans/design-constitution-report.md` | §3, §9 (first bullet) | Replace "light-first Paper/Ink; dark deferred" with the Dark Technical Studio constitution (01 §4); note the supersession of the light-first launch rule. | Constitution must not contradict the direction |
| `.zcode/pre-ui/DESIGN_IMPLEMENTATION_CONTRACT.md` | §1 (row 2), §2 | Resolve the authority row to Dark Technical Studio; replace the colour-token table with the approved one; update §4.1 (dark-first launch decided — DEC-013). | Contract is the conforming implementation reference |
| `.zcode/workspace/WORKSPACE_SPEC.md` (+ `.json`) | §6 | Replace the Paper/Ink visual-direction section and the "shipped dark tokens.css is a violation" migration note with the Dark token table and a new migration note (the shipped dark palette is the *baseline*, replaced by the approved Dark Technical Studio sheet). | Spec must not carry a stale violation framing |

**Which existing decisions remain valid:** everything in the authority documents except visual-colour direction — positioning, golden path, workspace regions/modes, layout numbers, screen behavior, AI/governance lifecycle, accessibility, motion values, engineering constraints. **Obsolete:** Paper/Ink palette values, "dark mode deferred" launch rule, the violation framing of a dark `tokens.css`, Bricolage/Martian chrome-font choice (pending DEC-003), blanket 44px desktop targets (pending DEC-004). **Requiring explicit user approval:** the five NEEDS_REVIEW decisions below.

## 3. Unresolved decisions requiring user approval (`NEEDS_REVIEW`)

| ID | Decision | Options / recommendation | What evidence is needed |
|---|---|---|---|
| DEC-002 | Final Dark token values (01 §5.1) incl. two authority deltas (`--shell #1C1F24`, `--canvas #101216`) | Adopt validated table as proposed | Contrast validation done (validation report §3); remaining evidence = user sign-off |
| DEC-003 | Chrome typography: Inter + IBM Plex Mono (authority, installed) vs keep shipped Bricolage Grotesque + Martian Mono (installed) | **Recommend Inter/Plex Mono** — authority-aligned, design-tool-neutral | User sign-off |
| DEC-004 | Desktop pointer hit areas 32–36px with coarse-pointer 44px promotion, replacing blanket 44px | Recommended per authority | User sign-off |
| DEC-014 | Motion durations 160/120/100 (+200 dialogs) replacing shipped 120/180/220/150 | Recommended per authority | User sign-off |
| DEC-005 | Inert controls policy: hide capability-less controls vs render disabled (carried from contract §4.8) | Recommend hide + EmptyState explanation | User sign-off |
| DEC-006 | Decision-model extension scope: ship Review/Rules against implemented lifecycle (no rationale/defer/modified) vs schema migration v4→v5 first (carried; IMPLEMENTATION_SEQUENCE 5.1) | Recommend ship-against-implemented first | User sign-off |
| DEC-007 | Activity-strip contents beyond AI status (carried) | Recommend AI status only at launch | User sign-off |
| DEC-008 | Stale-tab refresh: auto-reload vs banner + manual prompt (carried) | Recommend banner + manual (safer for unsaved state) | User sign-off |
| DEC-009 | Project deletion UX location + confirmation pattern (carried) | Recommend Projects row menu + confirmed dialog | User sign-off |
| DEC-010 | BYOK plaintext localStorage vs AGENTS.md secret rule (carried conflict) | Recommend session-only storage pending keystore | Security review |
| DEC-011 | Layout-preference persistence mechanism (carried) | Recommend localStorage key `quil.layout` (non-project data) | User sign-off |
| DEC-012 | Progressive page generation scope: ship targeted-only ("Generate alternatives") vs build stage engine first (carried) | Recommend targeted-only | User sign-off |
| DEC-018 | Theming mechanism: dark-only `:root` + reserved light structure; no runtime switcher until light exists | Recommended | User sign-off |

## 4. Assumptions register

| ID | Assumption | Reason | Impact if wrong | Validation method | Owner |
|---|---|---|---|---|---|
| ASM-001 | `lucide-react@^1.81.0` exports all icons named in Stage 2 §11 map | Version inspected in `package.json`; export list not exhaustively verified | Icon substitution or added dependency | Verify exports at IMP-012 kickoff | shell-engineer |
| ASM-002 | `react-resizable-panels` supports keyboard-operable handles needed for a11y | Installed; API not re-verified in this task | Resize a11y gap → custom handle needed | Verify docs/API at IMP-004 kickoff | shell-engineer |
| ASM-003 | The 12 full-state subscription list (behaviour §22) is still accurate | Component files unchanged since reports | Narrowing effort miscounted | Re-grep at IMP-011 kickoff | shell-engineer |
| ASM-004 | Dark palette renders identically across the screenshot-matrix browsers | Palette math is device-independent, but display rendering varies | Visual review noise | Compare screenshots across matrix | qa-engineer |
| ASM-005 | All existing tests pass at planning time (baseline not re-run in this task) | No source changes made; last recorded runs green | Phase 0 baseline differs | Run baseline at Phase 0 before IMP-002 | qa-engineer |
| ASM-006 | `--canvas-paper` (`#F4F4F2`) is compatible with generated-page default swatches in `src/app/colour.ts` (`#ECECE8`, `#FFFFFF` seeds) | Both near-white; no computed validation | Slight artboard/sheet tint mismatch | Visual check at IMP-002 review | design-director |

## 5. Deferred functionality register (from IMPLEMENTATION_SEQUENCE §Missing capabilities + this plan)

| ID | Functionality | Why deferred | Gate to un-defer |
|---|---|---|---|
| DEF-001 | Decision-model extension: rationale field, defer status, first-class modified, candidate→decision link | DEC-006 open | Schema migration v4→v5 + commands + tests |
| DEF-002 | Page duplicate/reorder | No commands | `duplicate_page`/`reorder_pages` commands |
| DEF-003 | Layer rename/visibility/lock | No commands/model fields | Element fields + commands |
| DEF-004 | Generation stage engine (global machine, queue, persisted runs) | Does not exist | Stage state model + orchestrator |
| DEF-005 | Progressive generation stages (structure/layout/appearance/refinement) | Each needs schema+command+validator+renderer | Per-stage domain contracts |
| DEF-006 | Generatable targets beyond hero/button | `targetDefs` limited | targetDefs extension |
| DEF-007 | Full-page generation | Does not exist | New engine + validation |
| DEF-008 | Device presets / responsive-correctness claims | Renderer cannot support | Renderer capability work |
| DEF-009 | Generation history UI | Data-only today | Run-record model |
| DEF-010 | Version history/restore | No snapshot restore model | Snapshot model |
| DEF-011 | Provider connection test | Not implemented | Implementation or honest omission (permanent) |
| DEF-012 | Export | Nothing exists | Exporter + format decisions |
| DEF-013 | Multi-select | No data model | Selection-model extension |
| DEF-014 | Notification/toast model | No component/model | Lightweight model (never replaces strip status) |
| DEF-015 | Rulers/measurement indicators | No coordinate data model | Measurement capability |
| DEF-016 | Project rename/settings depth | No `rename_project` command | Settings model |

## 6. Technical risks

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| RSK-001 | Dark-surface hierarchy too subtle → hierarchy/alignment review failures | Medium | Medium | Validated luminance steps + separators; L4 screenshot review per phase (design-director) |
| RSK-002 | Controller consolidation (IMP-006) regresses selection/zoom behaviour | Medium | High | F-05/06 preservation tests before/after; revert discipline (Stage 6 §7) |
| RSK-003 | Subscription narrowing (IMP-011) changes render timing / stale UI | Medium | Medium | Slice-selector tests (TST-028); per-file revert |
| RSK-004 | Authority-document amendments (register §2) missed or partially applied → two competing visual truths | Low | High | IMP-001 checklist; validation grep for Paper/Ink directives |
| RSK-005 | Canvas a11y keyboard operability adds render cost to hot path | Low | High | Bench before/after (AGENTS perf contract); overlay-layer isolation |
| RSK-006 | Scope-sheet/approval semantics subtly wrong → silent constraint corruption | Low | Critical | TST-025 rev assertions; resolver cross-checks; golden flow gate |
| RSK-007 | BYOK storage conflict unresolved while Settings ships | High | Medium | DEC-010 before IMP-022; honest labelling meanwhile |
| RSK-008 | Icon availability gaps in lucide version | Low | Low | ASM-001 verification step |

## 7. Source-conflict register

| ID | Conflict | Resolution here |
|---|---|---|
| CNF-001 | Authority mandates Paper/Ink light-first vs user-mandated Dark Technical Studio | DEC-001; authority amendments queued (register §2) |
| CNF-002 | `design_plan (2).md`/DESIGN_IMPLEMENTATION_CONTRACT typography (Inter/Plex Mono) vs shipped tokens (Bricolage/Martian) | DEC-003 proposes authority fonts; open until approved |
| CNF-003 | Authority 32–36px desktop hit areas vs shipped blanket `--target-min: 44px` (style V7) | DEC-004 proposes pointer/touch split |
| CNF-004 | Authority motion 160/120/100ms vs shipped 120/180/220/150ms tokens | DEC-014 proposes authority values |
| CNF-005 | Authority radii (6/8/4) vs shipped radii (4/6/10) | Stage 1 §8 adopts authority radii (included in DEC-002 scope) |
| CNF-006 | Authority spacing scale includes 20/48; shipped scale lacks them (and `--space-8` is used but undefined) | Stage 1 §8 extends scale to 8 steps; usages mapped |
| CNF-007 | behaviour-report states "no read-only UI mode implemented; lock only serializes writes" vs COMPONENT_MAPPING/Shell verification of a read-only banner | Treated as report drift: the banner exists (source-verified); preservation item F-03 keeps it; recorded, not silently reconciled |
| CNF-008 | Stage-report citations use `src/app/workflow/…` paths (typo) vs actual `src/app/workspace/` | Paths corrected per reconciliation note; no doc rewrite of stage reports |
| CNF-009 | `design_plan (2).md` §7 says "Inter (already in archive)" while the shipped build also ships Bricolage/Martian | Both installed; resolved by DEC-003 |
| CNF-010 | DESIGN_IMPLEMENTATION_CONTRACT §3 lists `ScopePicker` alongside Inspector as right-dock material vs COMPONENT_MAPPING retirement of ScopePicker (dead code, type bug) | COMPONENT_MAPPING (source-verified) wins; ScopePicker retired |
