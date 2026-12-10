# Quil PES release checklist — draft v1.0

For every applicable gate, enter PASS / FAIL / NOT RUN / N/A, link the evidence and identify any jointly accepted exception. A blank or NOT RUN is never a pass. This checklist adapts [PES v1.0](https://github.com/ImperioKDB/Premium-Engineering-Standard/blob/2424a7a19e2224e5a82f79b8c6e62eb2bde3dc9a/PES_CHECKLIST.md) and preserves Quil's own performance, architecture and review rules.

| Gate | Status | Required evidence |
|---|---|---|
| Scope/ownership/visual authority approved | NOT RUN | Both owners approve the milestone and documented design authority. |
| Public engine contract + fixtures approved | NOT RUN | Exact signatures, states/errors, security/ownership, recovery actions; contract PR. |
| Baseline | NOT RUN | Local HEAD, checks, route screenshots and relevant benchmarks. |
| Auth and redirects | NOT RUN | Direct protected access, restoration, login/signup, OTP failures, safe return target, logout and expiry. |
| Identity isolation | NOT RUN | Account switch and stale async response tests; backend owner supplies negative authorization/RLS/cache evidence. |
| Projects | NOT RUN | Listing, creation, opening, deletion, empty/error/retry and invalid/non-owned links. |
| Local/cloud feedback | NOT RUN | Separate save/sync transitions, offline, retry, conflict, accessible announcements; only supported recovery. |
| Authenticated golden journey | NOT RUN | Sign up/in → dashboard → create → open → edit → observe sync → sign out → sign in → recover; named fixture test and separately real backend integration evidence. |
| Existing workflow regression | NOT RUN | Existing editor, intake, generation, decision approval, undo/redo, persistence and boundary tests; no weakened tests. |
| Visual quality | NOT RUN | Approved Deep Obsidian tokens, hierarchy, density, alignment, typography and reviewed screenshots. |
| Interaction | NOT RUN | Keyboard, focus, touch, pending/disabled, dialog focus return, reduced motion, history and no stale content during transition. |
| A11y | NOT RUN | Contrast/token checks; automated + manual keyboard/screen-reader review, WCAG 2.2 AA applicable criteria assessed. |
| Responsive | NOT RUN | 320/360/390/768/1024/1440px as relevant, zoom, text scaling and no accidental overflow; intentional canvas scrolling documented. |
| Performance | NOT RUN | `docs/PERF.md` budgets, affected benchmark and browser evidence; label lab vs field and existing failures; justify bundle growth. |
| Maintainability | NOT RUN | Typecheck, lint, full tests, build, contract generation/check as applicable; no new dependencies without approval. |
| Review/rollback | NOT RUN | Small PR with screenshots, test results, limitations, reversible changes and joint review; no unreviewed merge. |

Critical failure, unauthorized content exposure, unrecoverable data loss, broken core workflow or unapproved boundary change blocks release. Do not describe Quil as Level IV until supporting evidence is recorded.
