# Decision and Risk Register

**Part of:** `.zcode/design-system/` planning deliverable · **Date:** 2026-12-03 · **Reconciled:** 2026-12-04 (IMP-001 authority reconciliation executed — see `AUTHORITY-RECONCILIATION-REPORT.md`)
This register is the single place where approved decisions, unresolved decisions, assumptions, source conflicts, technical risks, and deferred functionality are tracked. Statuses use the plan vocabulary (`NOT_STARTED … DEFERRED`). **Nothing here is resolved silently.**

**Reconciliation summary (2026-12-04):** the user approved 13 decisions in the IMP-001 mandate. They resolve every previously `NEEDS_REVIEW` entry below and revise DEC-001: the binding visual direction is **Deep Obsidian** (history preserved: Paper/Ink light-first → Dark Technical Studio, 2026-12-03 planning direction, now superseded → Deep Obsidian, final). The two approved technology foundations are recorded as FND-ICON and FND-COMP (labels, not DEC-* decision IDs). §2 amendments were executed in this reconciliation; §3 is now empty.
**Product-positioning reconciliation (2026-12-04):** Quil's strategic framing is now an AI-powered product design environment across the product lifecycle (`PRODUCT.md`). This changes no approved decisions, no approved workspace specifications, and no IMP-* scope. The custom component registry and design-skills system ideas — and other speculative infrastructure — are explicitly deferred (DEF-017…DEF-019). The next milestone is the actual UI implementation of the approved specifications.

---

## 1. Approved decisions (binding on this plan)

| ID | Decision | Basis | Status |
|---|---|---|---|
| DEC-001 | **Deep Obsidian** is Quil's final visual direction, superseding Dark Technical Studio (2026-12-03 planning direction, itself a replacement for Paper/Ink light-first). Product principles, workspace architecture, state contracts, accessibility/motion rules, and phase order are unchanged. Approved palette anchors: Shell `#090B0F`, Surface `#141820`, Elevated `#202733`, Accent `#8BA7FF`. | User approval, IMP-001 mandate, 2026-12-04 (revises the 2026-12-03 Dark Technical Studio selection) | `APPROVED` |
| DEC-002 | Deep Obsidian token set: the four anchors are immutable; remaining semantic tokens derived from them and contrast-validated (01 §5.1 table C — canvas `#0E1219` distinct from shell ΔL* 3.73 and panel ΔL* 3.15, paper `#F4F4F2` retained; 31 text pairs pass WCAG 2.2 AA). Anchors are not permission to invent arbitrary extra colours. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-003 | Typography: **Inter** for interface text, headings, labels, controls; **IBM Plex Mono** for code, technical metadata, structured values, technical labels — never monospace for ordinary interface content. Bricolage Grotesque / Martian Mono are no longer active chrome typography. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-004 | Control dimensions: compact toolbar icons 28×28; standard icon buttons 32×32; standard inputs/controls 32px; primary action buttons 36px; panel headers 36px; desktop minimum hit area 28×28; mobile touch targets 44×44 (`(pointer: coarse)` promotion only — no blanket desktop 44px). Compact 4px-based spacing rhythm; canvas space prioritized without sacrificing function or accessibility. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-005 | Unavailable controls are **hidden**, with an EmptyState explanation where context is needed. No fake, decorative, or misleading controls. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-006 | Ship Review and Rules against the **existing decision lifecycle**; no v4→v5 schema migration before implementation; rationale, defer-status, modified-decision, candidate-to-decision functionality deferred; unsupported domain behavior is not simulated in the UI. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-007 | Activity strip is **contextual**: AI generation/processing status, relevant save/approval feedback, context-specific warnings and errors. Never a permanent event log or general-purpose notification feed. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-008 | Stale-tab behaviour: **stale-state banner + manual refresh**. Never silently overwrite unsaved changes; never auto-reload in a way that could destroy unsaved work; no silent merging of conflicting changes. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-009 | Project deletion in the **project-row menu** with an explicit confirmation dialog naming the project and stating permanence. No duplicate delete action in project settings. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-010 | BYOK provider API keys are **session-only**: memory only, never plaintext in localStorage, cleared at session end, re-entry required each session. Aligns with `AGENTS.md` secret-handling rules. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-011 | Non-project layout preferences (panel widths, collapsed states, workspace layout) persist in **browser localStorage** under `quil.layout`, separate from project data; never store API keys or secrets there; existing state architecture preserved. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-012 | Page generation is **targeted**: alternatives for selected elements/sections and targeted refinements, with user review/approval before applying. The persistent multi-stage generation engine is deferred; full-page/progressive generation is not implied to exist. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-013 | Launch sequencing is **dark-first** — Deep Obsidian only. The former "confirm light-first launch" contract items are superseded (executed). | Follows from DEC-001 (revised) | `APPROVED` |
| DEC-014 | Motion durations: dock **160ms**, popovers **120ms**, selection feedback **100ms**; dialog 200ms retained from the four-token structure. Reduced-motion support mandatory (`prefers-reduced-motion` eliminates or substantially reduces nonessential animation); avoid animating layout dimensions. Existing motion architecture preserved where valid. Replaces shipped 120/180/220/150ms tokens. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-014s | Motion *structure* (four duration tokens + two easings + reduced-motion zeroing; no decorative motion) unchanged. Values now bound by DEC-014 (Stage 5 duration tokens TOK-060–063). | Authority §6 structure | `APPROVED` |
| DEC-015 | The canvas is a **distinct surface**, never the same colour as the shell. *Amended 2026-12-04:* the Dark Technical Studio clause "canvas is darker than shell" is superseded — under Deep Obsidian the canvas sits **between shell and panel** (`--canvas #0E1219`; ΔL* 3.73 vs shell, 3.15 vs panel, artboard vs canvas 17.04:1). The light artboard (`--canvas-paper #F4F4F2`) remains the hero surface. | User approval, IMP-001 mandate, 2026-12-04 (amends the 2026-12-03 structure decision) | `APPROVED` (amended) |
| DEC-016 | Mechanical pressed-state removed (`base.css` translateY(3px) + 3px border-bottom edge); pressed state = fill change only. | `design_plan (2).md` §3; style V6 | `APPROVED` |
| DEC-017 | Undefined token usages (`--space-0-5`, `--accent-ink`, `--type-base`, `--space-8`) are removed/fixed per Stage 1 §7.3; no speculative aliases. | Constitution §8 rule | `APPROVED` |
| DEC-018 | Theme architecture: **CSS custom properties are the authoritative token source**; semantic token names only (no scattered raw hex); root theme attribute **`data-theme`** (`quil-dark` at launch); components consume semantic tokens; **launch dark-only**; `[data-theme="quil-light"]` structure reserved but not implemented or exposed — no light-mode switcher until light mode exists; no complex theme engine. Final theme: Deep Obsidian. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| DEC-019 | **Deep Obsidian token usage restrictions and a 7:1 text-contrast gate** (drafted 2026-12-05, Phase 0 — see the full draft in §1.1 below). Usage restrictions on approved Deep Obsidian tokens: `--text-muted` is banned for text (non-text marks ≥ 3:1 only); accent text/icons only on `--shell`/`--canvas`/`--panel`; disabled state redesigned (solid `--text-secondary` + 1px dashed `--border` + `cursor: not-allowed` + stated reason — no dimming); shadows removed (elevation = surface step + 1px `--border`); the neutral black dialog backdrop scrim (`--backdrop`) is the only permitted transparency; all text ≥ 7:1 on the surface it sits on. **Status `PROPOSED` — only the user can approve it. It conflicts with the current Stage 1 text (01-VISUAL-CONSTITUTION-PLAN.md); the conflict list is binding until resolved.** | Phase 0 agent draft, 2026-12-05 (per user tasking) | `PROPOSED` |
| FND-ICON | Icon foundation: **Lucide React** exclusively — outline icon styling standardized, consistent stroke weights and sizing, icon names verified against the installed `lucide-react` version (see ASM-001). No second icon library. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |
| FND-COMP | Component foundation: **shadcn/ui**, customized to Quil's Deep Obsidian design system — never the default shadcn appearance; no one-off component implementations; existing project architecture and working behavior preserved; functional components are not replaced merely for stylistic uniformity. | User approval, IMP-001 mandate, 2026-12-04 | `APPROVED` |

### 1.1 DEC-019 draft (PROPOSED — 2026-12-05, not approved)

**Decision text (proposal).** For all Quil chrome UI under the Deep Obsidian direction:

1. **Text tokens.** `--text` for body and labels; `--text-secondary` for secondary and metadata (rank carried by size/weight, never dimming). **`--text-muted` is banned for text** — permitted only for non-text marks that measure ≥ 3:1 on their surface.
2. **Accent usage.** `--accent` as text or icon colour is allowed only on `--shell`, `--canvas` and `--panel`. On `--hover`, `--selected`, `--accent-soft` and `--elevated`, text uses `--text` (or `--text-secondary` only where that pair measures ≥ 7.2:1). Accent appears only as: primary CTA fill, selection indicator (2px left edge + text semantics), focus ring, approved-decision marker.
3. **Disabled state.** Solid `--text-secondary` + 1px dashed `--border` + `cursor: not-allowed` + a stated reason. No opacity dimming.
4. **No shadows.** Elevation is surface step (`shell < panel < elevated`) + 1px `--border`. Shadow tokens and shadow usages are removed from chrome.
5. **Transparency.** The only permitted transparency in the product is the neutral black dialog backdrop scrim (`--backdrop`), defined in `tokens.css` only. `--backdrop`/`--overlay` definitions anywhere else are violations. No `opacity`, `rgba(`, `hsla(`, `color-mix(`, gradients, `filter`/`backdrop-filter` or raw `z-index` in chrome sources (`src/ui`, `src/app`, `src/pages`); these are mechanically enforced by `scripts/token-lint.mjs` (anti-slop checks, report mode until this decision is approved).
6. **Contrast gate.** Every text/UI-string pair must measure **≥ 7:1** on the surface it sits on (hard gate, stricter than WCAG 2.2 AA). Status colours always ship with an icon AND text. Disabled = solid `--text-secondary`, never dimmed. Focus ring: `--focus`, 2px, offset 2px, visible on every surface.

**Verified conflicts with the current Stage 1 text** (`01-VISUAL-CONSTITUTION-PLAN.md`) — these documents are in conflict until the user approves or amends one side; neither is silently rewritten:

| # | Current Stage 1 text | DEC-019 proposal | Location |
|---|---|---|---|
| CNF-019a | TOK-008 `--text-muted` `#8E98A8` is defined as "Tertiary/metadata text" | `--text-muted` banned for text entirely | 01 §5.1 table, TOK-008 row |
| CNF-019b | "disabled = `--text-muted` at 50% opacity on panel + `cursor: not-allowed` (current base.css pattern, **retained**)" | Disabled = solid `--text-secondary` + dashed border + stated reason; no opacity | 01 §5.1 states paragraph |
| CNF-019c | Contrast gate is WCAG 2.2 **AA** (4.5:1 body, 3:1 large; minimum body-text pair 5.15:1 — `--text-muted` on `--elevated`) | 7:1 for every text pair | 01 §6.1 (Contrast), item 1 |
| CNF-019d | "accent ≥ 6.48:1 on all surfaces" accepted; RSK-009 records accent on `--selected` 6.14:1 and on `--accent-soft` 5.66:1 as pre-validated (AA) | Accent text is not permitted on `--selected`/`--accent-soft`/`--elevated` at all (they fail 7:1) | 01 §5.1 contrast summary; register §6 RSK-009 |
| CNF-019e | Shadow tokens exist and are prescribed: `--shadow-1`/`--shadow-2` in `src/ui/tokens.css`; `eslint.config.js` directs raw-shadow literals to `--quil-shadow-3`; 03 §5 prescribes "subtle shadow" on the artboard | Shadows removed from chrome; elevation = surface step + 1px border | `src/ui/tokens.css` L135–136; `eslint.config.js` L58–59; 03 §5 (Artboard) |
| CNF-019f | `--overlay: rgba(0,0,0,0.85)` and `--backdrop: rgba(0,0,0,0.6)` both defined in `tokens.css` | Only the dialog backdrop scrim (`--backdrop`) is permitted transparency | `src/ui/tokens.css` L131–132 |

Note on status vocabulary: `PROPOSED` is not part of this register's status vocabulary (`NOT_STARTED … DEFERRED`). Per the Phase 0 tasking it is used here to mean *drafted, awaiting explicit user approval*; it maps to §3 (unresolved — requires user approval). It must not be read as `APPROVED`.

## 2. Authority-document amendments — EXECUTED (2026-12-04)

The amendments formerly proposed here (design_plan (2).md §3; design-plan-report.md §2; design-constitution-report.md §3/§9; DESIGN_IMPLEMENTATION_CONTRACT.md §1/§2/§4.1; WORKSPACE_SPEC.md §6 and its JSON twin) were **executed** in the IMP-001 reconciliation, together with the design-system plans, JSON artifacts, workspace specifications, and state contracts. The complete file-by-file record is `AUTHORITY-RECONCILIATION-REPORT.md`; validation results are `AUTHORITY-RECONCILIATION-VALIDATION.md`. Deep Obsidian is now the single source of truth across the authority tree; historical Paper/Ink and Dark Technical Studio references survive only with explicit supersession markers. Application source code was not modified.

## 3. Unresolved decisions requiring user approval

**None resolved; one pending.** All previously `NEEDS_REVIEW` entries (DEC-002, 003, 004, 005, 006, 007, 008, 009, 010, 011, 012, 014, 018) were resolved by user approval on 2026-12-04 (§1). New conflicts discovered during implementation must be reported here as CNF-* entries, never resolved silently. **DEC-019 (2026-12-05, §1.1) is `PROPOSED` — awaiting user approval; its conflict list CNF-019a–f against Stage 1 is open until the user resolves it.**

## 4. Assumptions register

| ID | Assumption | Reason | Impact if wrong | Validation method | Owner |
|---|---|---|---|---|---|
| ASM-001 | `lucide-react@^1.81.0` exports all icons named in Stage 2 §11 map | Version inspected in `package.json`; export list not exhaustively verified (verification now also mandated by FND-ICON) | Icon substitution or added dependency | Verify exports at IMP-012 kickoff | shell-engineer |
| ASM-002 | `react-resizable-panels` supports keyboard-operable handles needed for a11y | Installed; API not re-verified in this task | Resize a11y gap → custom handle needed | Verify docs/API at IMP-004 kickoff | shell-engineer |
| ASM-003 | The 12 full-state subscription list (behaviour §22) is still accurate | Component files unchanged since reports | Narrowing effort miscounted | Re-grep at IMP-011 kickoff | shell-engineer |
| ASM-004 | Deep Obsidian palette renders identically across the screenshot-matrix browsers | Palette math is device-independent, but display rendering varies | Visual review noise | Compare screenshots across matrix | qa-engineer |
| ASM-005 | All existing tests pass at planning time (baseline not re-run in this task) | No source changes made; last recorded runs green | Phase 0 baseline differs | Run baseline at Phase 0 before IMP-002 | qa-engineer |
| ASM-006 | `--canvas-paper` (`#F4F4F2`) is compatible with generated-page default swatches in `src/app/colour.ts` (`#ECECE8`, `#FFFFFF` seeds) | Both near-white; no computed validation | Slight artboard/sheet tint mismatch | Visual check at IMP-002 review | design-director |

## 5. Deferred functionality register (from IMPLEMENTATION_SEQUENCE §Missing capabilities + this plan)

| ID | Functionality | Why deferred | Gate to un-defer |
|---|---|---|---|
| DEF-001 | Decision-model extension: rationale field, defer status, first-class modified, candidate→decision link | DEC-006 approved as deferred (2026-12-04) | Schema migration v4→v5 + commands + tests |
| DEF-002 | Page duplicate/reorder | No commands | `duplicate_page`/`reorder_pages` commands |
| DEF-003 | Layer rename/visibility/lock | No commands/model fields | Element fields + commands |
| DEF-004 | Generation stage engine (global machine, queue, persisted runs) | DEC-012 approved as deferred (2026-12-04): targeted generation only | Stage state model + orchestrator |
| DEF-005 | Progressive generation stages (structure/layout/appearance/refinement) | DEC-012 approved as deferred (2026-12-04) | Per-stage domain contracts |
| DEF-006 | Generatable targets beyond hero/button | `targetDefs` limited | targetDefs extension |
| DEF-007 | Full-page generation | DEC-012 approved as deferred (2026-12-04); does not exist | New engine + validation |
| DEF-008 | Device presets / responsive-correctness claims | Renderer cannot support | Renderer capability work |
| DEF-009 | Generation history UI | Data-only today | Run-record model |
| DEF-010 | Version history/restore | No snapshot restore model | Snapshot model |
| DEF-011 | Provider connection test | Not implemented | Implementation or honest omission (permanent) |
| DEF-012 | Export | Nothing exists | Exporter + format decisions |
| DEF-013 | Multi-select | No data model | Selection-model extension |
| DEF-014 | Notification/toast model | No component/model | Lightweight model (never replaces strip status per DEC-007) |
| DEF-015 | Rulers/measurement indicators | No coordinate data model | Measurement capability |
| DEF-016 | Project rename/settings depth | No `rename_project` command | Settings model (delete UX is DEC-009, row menu — not a settings item) |
| DEF-017 | Custom Quil component registry (curated library built on shadcn/ui, Radix UI, Lucide React) | **Explicitly deferred by user direction, 2026-12-04 (product-positioning reconciliation):** no registry, component metadata schema, component-generation infrastructure, component packages, design pattern libraries, or composition engines. The existing UI foundation and approved implementation specifications remain the source of truth for the UI implementation. | Explicit user direction after the approved UI implementation ships |
| DEF-018 | Design skills system (reusable, modular design skills) | **Explicitly deferred by user direction, 2026-12-04 (product-positioning reconciliation):** no skill discovery engine, skill loading/execution infrastructure, registries, versioning systems, marketplaces, or new AI orchestration pipelines. | Explicit user direction |
| DEF-019 | Enterprise governance systems, team collaboration infrastructure, design-system marketplace, custom code-generation frameworks, full-stack application building, GitHub-style workflows | **Explicitly deferred by user direction, 2026-12-04 (product-positioning reconciliation):** strategic future directions only; no architectural changes solely to accommodate them. `PRODUCT.md` records them as long-term direction, not implementation tasks. | Explicit user direction |

## 6. Technical risks

| ID | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| RSK-001 | Deep Obsidian near-black surfaces make hierarchy too subtle → hierarchy/alignment review failures | Medium | Medium | Validated ΔL* steps (canvas 3.73/3.15) + separator/border structure; L4 screenshot review per phase (design-director) |
| RSK-002 | Controller consolidation (IMP-006) regresses selection/zoom behaviour | Medium | High | F-05/06 preservation tests before/after; revert discipline (Stage 6 §7) |
| RSK-003 | Subscription narrowing (IMP-011) changes render timing / stale UI | Medium | Medium | Slice-selector tests (TST-028); per-file revert |
| RSK-004 | ~~Authority-document amendments missed or partially applied~~ **Resolved 2026-12-04:** amendments executed and validated (grep sweep + cross-reference checks, `AUTHORITY-RECONCILIATION-VALIDATION.md`); residual risk is future documents reintroducing superseded terms | Low | High | Keep the validation grep sweep in future documentation reviews |
| RSK-005 | Canvas a11y keyboard operability adds render cost to hot path | Low | High | Bench before/after (AGENTS perf contract); overlay-layer isolation |
| RSK-006 | Scope-sheet/approval semantics subtly wrong → silent constraint corruption | Low | Critical | TST-025 rev assertions; resolver cross-checks; golden flow gate |
| RSK-007 | ~~BYOK storage conflict unresolved~~ **Resolved 2026-12-04:** DEC-010 approved (session-only keys, aligned with AGENTS.md secret rules) | — | — | IMP-022 implements session-only storage |
| RSK-008 | Icon availability gaps in lucide version | Low | Low | ASM-001 verification step (reinforced by FND-ICON) |
| RSK-009 | New: Deep Obsidian accent `#8BA7FF` on accent-tinted washes (`--selected`, `--accent-soft`) needs per-pair review when components compose fills | Low | Low | Pairs pre-validated (accent on selected 6.14:1, accent on accent-soft 5.66:1 — both ≥4.5); screenshot review L4 |

## 7. Source-conflict register

| ID | Conflict | Resolution here |
|---|---|---|
| CNF-001 | Authority mandates Paper/Ink light-first vs user-mandated dark direction | **Resolved:** DEC-001 revised to Deep Obsidian (2026-12-04); authority amendments executed (§2); historical references marked superseded |
| CNF-002 | Authority/plans typography (Inter/Plex Mono) vs shipped tokens (Bricolage/Martian) | **Resolved:** DEC-003 approved (2026-12-04); shipped fonts are the migration baseline, replaced at IMP-002 |
| CNF-003 | Authority 32–36px desktop hit areas vs shipped blanket `--target-min: 44px` (style V7) | **Resolved:** DEC-004 approved (2026-12-04): 28px desktop minimum, 32×32 standard icon buttons, 44px touch-only |
| CNF-004 | Authority motion 160/120/100ms vs shipped 120/180/220/150ms tokens | **Resolved:** DEC-014 approved (2026-12-04) |
| CNF-005 | Authority radii (6/8/4) vs shipped radii (4/6/10) | Stage 1 §8 adopts authority radii (in DEC-002 scope, now approved) |
| CNF-006 | Authority spacing scale includes 20/48; shipped scale lacks them (and `--space-8` is used but undefined) | Stage 1 §8 extends scale to 8 steps; usages mapped (DEC-017 disposition stands) |
| CNF-007 | behaviour-report states "no read-only UI mode implemented; lock only serializes writes" vs COMPONENT_MAPPING/Shell verification of a read-only banner | Treated as report drift: the banner exists (source-verified); preservation item F-03 keeps it; recorded, not silently reconciled |
| CNF-008 | Stage-report citations use `src/app/workflow/…` paths (typo) vs actual `src/app/workspace/` | Paths corrected per reconciliation note; no doc rewrite of stage reports |
| CNF-009 | `design_plan (2).md` §7 says "Inter (already in archive)" while the shipped build also ships Bricolage/Martian | **Resolved:** both installed; DEC-003 approved Inter/Plex Mono (2026-12-04) |
| CNF-010 | DESIGN_IMPLEMENTATION_CONTRACT §3 lists `ScopePicker` alongside Inspector as right-dock material vs COMPONENT_MAPPING retirement of ScopePicker (dead code, type bug) | COMPONENT_MAPPING (source-verified) wins; ScopePicker retired |
