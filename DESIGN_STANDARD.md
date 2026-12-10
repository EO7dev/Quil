# Quil — Premium Engineering Standard

**Status:** Draft for both-owner review; not an override of the current repository specification.  
**Basis:** [PES v1.0](https://github.com/ImperioKDB/Premium-Engineering-Standard/tree/2424a7a19e2224e5a82f79b8c6e62eb2bde3dc9a), adapted for Quil.  
**Authority:** `AGENTS.md`, `docs/COLLABORATION.md`, `docs/ARCHITECTURE.md`, `docs/PERF.md`, canonical design and feature contracts remain binding until jointly revised. Proposed wider redesign needs explicit approval. Email OTP/mandatory authentication in the current brief takes precedence over the illustrative GitHub-auth suggestion in generic PES once the shared contract is reconciled.

## 1. Intent

Target evidence-based Level IV craftsmanship: precision, fluidity, restraint, reliability. Quil is a design tool, not a generic SaaS dashboard. Borrow quality principles from professional developer tools, not their identities. Optimize the workflow around the user's product, canvas, decisions and actionable feedback. Retain every supported operational capability unless a separately approved product decision changes it.

## 2. Visual system

Preserve approved Deep Obsidian anchors: shell `#090B0F`, surface `#141820`, elevated `#202733`, accent `#8BA7FF`. Dark-only launch. Keep Inter and IBM Plex Mono and current semantic token roles until a revised visual specification is jointly approved. Accent usage, elevation and artboard separation follow existing token policy; do not introduce raw colours, arbitrary spacing, shadow values or competing token systems. Use intentional hierarchy, optical alignment, readable density, consistent icons, typography and one clear primary action per decision context. Visual exploration may propose layout improvements, but is not authorization to replace approved design rules. Distinguish interface chrome from user-authored design; never alter project artwork to style application chrome.

## 3. Interaction and motion

Controls need applicable default, hover, focus-visible, pressed, disabled, pending, success and error states. Prevent duplicate submissions, restore focus after dialogs, support predictable history and keyboard shortcuts. Motion communicates causality and state; prefer CSS transforms/opacity and existing Motion dependency for justified physics. Keep direct manipulation immediate; transitions must not block input or leak old protected content. Respect `prefers-reduced-motion`. Avoid decorative perpetual motion, custom cursors, scroll hijacking and unnecessary heavyweight libraries. Use existing approved timing tokens until revised.

## 4. Authenticated experience

Public marketing/auth routes only without a verified engine session. Restoration renders a neutral shell, not a hidden-but-mounted project. Protected pages unmount or otherwise stop exposing content on sign-out/expiry/account switch; stale responses cannot resurrect another account's UI. Intended destinations must be validated internal protected routes; no external redirect. Never infer authentication from an email address, browser connectivity or local project existence. OTP UI supports accessible label, paste, keyboard, pending, invalid, expired and resend states according to approved contract. No credentials or OTP in URLs, logs, persistent UI state or analytics.

## 5. Interface states and recovery

Design loading, empty, no-results, populated, error, offline and permission states with truthful language. Do not show fake success. Local save is independent of acknowledged cloud synchronization. Conflicts preserve pending edits; only contract-supported recovery actions appear. Authentication failure/expiry never leaves project data visible. Errors give an actionable next step without raw provider errors or secrets. Delete requires named confirmation, pending protection and confirmed outcome. Handle late responses, retries, double clicks and component unmounts. No anonymous/claim/import flow.

## 6. Accessibility and responsive behaviour

Target WCAG 2.2 AA: semantic landmarks, accessible names, visible focus, logical keyboard order, meaningful status text, contrast, dialog focus management and screen-reader feedback. Use stable live regions for significant async transitions, not repetitive frame-level announcements. Normal text contrast target 4.5:1 and large text 3:1; check non-text contrast as applicable. Aim for 44×44 CSS-pixel primary touch targets where practical; meet applicable AA requirements. Test auth/dashboard at 320, 360, 390, 768, 1024 and 1440px; verify mobile keyboard, zoom, text enlargement, reduced motion, touch and no unintended overflow. Desktop-first workspace can use intentional canvas scrolling; document supported compact controls and actual device limitations rather than hiding functionality.

## 7. Performance and resource budgets

`docs/PERF.md` is stricter than generic web metrics and is binding: drag/resize/scrub <10 ms main-thread work per frame (500 elements); committed instance edit to paint same frame (~16 ms); page/global decision touching 200 elements <50 ms; undo/redo <32 ms; candidate preview switch <50 ms/no network; no generation long task >50 ms; local write-behind flush within 300 ms after last command and pagehide; cold local load (2,000 elements) <1 s to interactive. Keep network/sync out of command hot path; subscribe narrowly, avoid whole-canvas rerenders, and separate ephemeral gesture state from committed commands. Benchmark affected operations and compare to a real local baseline, recording known existing failures. For auth/dashboard, assess applicable LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at field p75 if field data exists; lab proxies are diagnostics only. Minimize bundle growth and network requests; no decorative asset preconditions for core use.

## 8. Architecture and maintainability

UI work lives in `src/app`, `src/pages`, `src/ui`, `src/router.tsx`, relevant UI tests/design files. Application calls use `src/engine/index.ts` only; pure core types/schemas/helpers remain subject to the existing lint matrix. Never import Supabase, persistence, modules, Dexie or deep engine paths. One command bus; no duplicate project/session store or bypass. Presentation state may exist in React, but auth truth and sync truth belong to engine. Shared files, new dependencies and contract changes need both-owner approval. Keep existing test and validation boundaries; no weakening to obtain a green run.

## 9. Tooling and execution

Reuse existing tools. Add development skills externally only after provenance/installation review; no new runtime skill infrastructure. No added packages merely for aesthetics. Adopt Playwright/axe or other tools only when justified and approved. Record tasks, failures, decisions, screenshots, tests, performance and approval in `task.md`. Work in reversible vertical increments; contract first for new APIs; fixture-first UI; integrate without rewriting UI logic when approved implementation replaces stubs.

## 10. Release gate

Use `PES_CHECKLIST.md`. Level I = working; II = refined and consistent; III = fluid, polished and recoverable; IV = all applicable gates verified with evidence. Known critical authorization, data loss, accessibility, broken core workflows or performance regressions block release. Unknown is not PASS. Automated tests alone do not prove visual quality, WCAG conformance or production cloud persistence. No merge without review.

## Proposed AGENTS.md amendment (not applied)

After both owners approve, add a pointer to `task.md`, this standard and the milestone contract. Preserve all existing security, architecture, validation and performance requirements. Explicitly reconcile the approved visual direction and any broader rebuild scope, instead of deleting the existing prohibition on unauthorized redesign. Do not replace the repository's AGENTS.md wholesale.
