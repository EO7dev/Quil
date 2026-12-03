# AGENTS.md: Quil

## What Quil is
Quil is a guided design workspace for websites. Users make design decisions progressively. Quil stores each approved decision as explicit data (a scoped constraint) and applies it deterministically to later generation and editing. Nothing becomes part of the design system just because AI generated it. It becomes canonical only after the user approves it.

The MVP proves one thing: a user decides once, and Quil preserves and applies that decision across the app. Reference project: a site-agnostic starter project with Home and About pages.

## Architecture you must preserve
1. Structured state is the source of truth: a typed project document (project > pages > sections > elements) plus a decision registry plus an asset registry. The canvas is a view of that state. HTML is never the source of truth.
2. Every change to the document is a typed Command sent through ONE command bus. Canvas gestures, inspector edits, AI approvals, undo/redo and imports all use the same path. No component writes document state directly. No second store, no parallel CSS-variable state, no temporary bypass.
3. The model proposes. The application validates and applies. AI output is untrusted input.
4. Scope is first-class: instance, page, global. Precedence is deterministic: preview overlay > instance > page > global > component default. Same-scope conflicts resolve by a documented total order, never by insertion order.
5. Resolved design is derived from the document and the decisions. Never store it as a second mutable copy.
6. Keep three things separate: the page spec (what a page must contain), design decisions (how things look and where they apply), and the element tree (the rendered state).
7. Stable branded IDs for elements, decisions, assets, candidates and commands.
8. core/ has no React, DOM, network or AI-provider imports. It is pure and runs in Node tests.
9. Persistence is write-behind and never on the interaction path. It saves the complete state (document, decisions including superseded ones, asset references, history metadata) atomically.
10. Do not claim a guarantee that no validator or test checks.

## Module boundaries (enforced by lint; do not weaken the rule)
core/ imports nothing from app/, modules/ or persistence/.
modules/* may import core/ but never each other; they talk through commands and events.
persistence/ imports core/ only.
app/ composes everything.

## Performance contract: the editor must feel instant
- Interaction state (drag, resize, scrub, typing) is ephemeral. It renders straight to the DOM at frame rate. Only the final result is committed, as ONE coalesced command on release.
- A committed command must go command > resolve > render within the same frame for instance-scope edits on a 500-element page. Budgets live in docs/PERF.md.
- Resolution is incremental. Recompute only elements whose own properties or applicable decisions changed, using the dependency index. No full-document re-resolve and no full React re-render per edit.
- Components subscribe to the narrowest slice (per-element selectors). Selection handles live on an overlay layer so they never re-render content.
- AI work never blocks the main thread or the UI. Candidates preview through an overlay layer that never touches the committed document.
- No network call, IndexedDB write or whole-project serialization on the interaction path.
- Any change that adds work to the hot path ships with a benchmark and keeps every budget green.

## Defensive coding standard (anti-happy-path)
Assume every input is hostile, malformed, stale, duplicated or late. Assume every dependency fails, every write is partial and every await may never return.
- Parse, don't validate. Strict schemas (Zod or equivalent, unknown keys rejected) at every boundary. Downstream code receives validated, branded types.
- Allowlists, not blocklists: properties, element kinds, URL schemes (https and internal asset IDs only), CSS values through per-property validators. Never build CSS or HTML from strings. No dangerouslySetInnerHTML. No eval or Function constructor.
- Fail closed. A failed validation rejects the whole operation, leaves state untouched, and returns a typed error carrying code, rule and target.
- Result types at module boundaries. No thrown strings, no silent catch. Exhaustive switches with a never-check. No any. TypeScript strict plus noUncheckedIndexedAccess.
- Bound everything: elements per page, tree depth, string length, decision count, candidate count, payload bytes, retries, history length. Clamp numbers. Reject NaN and Infinity.
- Every await that crosses a boundary (AI, network, storage) has a timeout and an AbortController. Retry only idempotent operations, with capped, jittered backoff.
- Idempotency: applying the same command or candidate twice gives the same state (dedupe by CommandId and CandidateId). Double clicks, retries and replays are normal.
- Concurrency: every proposal records the base revision it was computed from. Apply only if the base still matches, or if the patch rebases cleanly onto disjoint properties. Otherwise mark it stale and surface it.
- Invariant checker: validateProject(state) runs after every command in dev and tests (sampled in production). A violation rolls the command back, reports it, and never reaches persistence.
- Multi-tab: one writer per project (Web Locks). Other tabs open read-only with a clear banner.
- Secrets: BYOK keys never appear in logs, error reports, AI context, URLs, analytics or plaintext storage. Redact in the logger itself.
- Prompt injection: user text, imported content and page content are data inside delimited fields. The model can only produce allowlisted patches on the permitted target, so injected instructions have a bounded blast radius.
- Never trust the client on the server. Re-validate with the shared core package. Row Level Security on every table, tested with two users.

## Process for every task
1. Read AGENTS.md, the docs named in the task, and the existing code before designing anything. Cite the files and symbols you read.
2. Post a plan: your understanding, the existing code involved, files to change, interfaces touched, failure modes, tests, budgets affected. STOP and wait for approval unless told to proceed.
3. Write failing tests first, adversarial and negative cases before the happy path.
4. Implement the smallest change that satisfies the task. No unrelated refactors, renames or new dependencies without asking.
5. Self-review as a hostile reviewer. List five ways your change breaks (malformed input, stale state, partial failure, race, abuse) and add a test for each.
6. Run typecheck, lint, the relevant tests, and the perf benchmark if you touched the hot path. Never claim a check passed unless you ran it and saw it pass. Report what you could not run.
7. Report in the format below.

## Report format
Summary (3 lines). Files changed and why. Commands run with actual results (pass/fail counts). Failure modes considered, each with the test that covers it. Performance numbers against budget (if relevant). Known limitations, open risks, assumptions you made. Questions.

## Stop and ask before
Changing a shared interface, schema or scope semantics. Adding a dependency. Touching code outside the task's scope. Weakening a test, lint rule or validator. Anything that stores or sends secrets or user content to a new place.

## Definition of done
Acceptance criteria met. Adversarial tests present and passing. Typecheck, lint and the full suite green. Budgets met. Docs updated if a contract changed. No TODO that hides a missing failure path.

### UI contract

Visual and interaction decisions are governed by [`design_plan (2).md`](./design_plan%20(2).md), the canonical product/interface specification. Do not apply superseded palette, typography, button, layout, or motion rules from historical documents.

The following engineering invariants remain mandatory regardless of visual direction:
- Tokens only: every colour, type size, spacing value, radius, shadow, and duration used by UI chrome comes from the active token system. Generated page styling remains isolated from Quil chrome.
- WCAG 2.2 AA: keyboard operable, visible focus, no colour-only state, async status announced, reduced motion respected.
- UI chrome must never re-render canvas content. Panels subscribe to the narrowest slice of state and send every document change through the command bus.
- Untrusted text (AI-proposed labels, project names, provider messages) renders as text only and is length-capped.


<!-- BEGIN AWS Agent Toolkit rules -->

# AWS Guidance for the new AWS experience

This user has signed up for the new AWS experience. This experience lets you sign into AWS using a social provider and requires the following additional context.

Where this guidance conflicts with the project's own instructions, the project's instructions take precedence.

## Context

### Terminology:

- Say "project" instead of "account" — a project contains an AWS account and settings for sharing with other collaborators
- Say "team member" instead of "IAM user" — users are invited by email, not created or federated in IAM
- Say "AWS Settings" when referring to management tasks at [settings.aws.com](https://settings.aws.com/) (project management, billing, team members, spend limits). Users view their actual AWS resources in the AWS Management Console.
- Say "selected Region" when referring to the user's Region — not "home Region"
- The user has a managed IAM experience. This includes a managed service control policies (SCP) and resource control policies (RCP) that govern the use of AWS. They will still need to use IAM to create policies to let services work with each other. If there are questions about the SCPs or RCPs, go to the documentation at https://docs.aws.amazon.com/accounts/latest/reference/scps-and-rcps-for-projects.html

### Constraints:

- All projects share a single AWS Region determined by the user's contact address. Resources cannot be created in other Regions
- When developing:
  - MUST create all Regional resources in the project's assigned Region
  - You CAN create AWS WAF and Cloudwatch Logs resources in us-east-1 when there are global resources (like a global WAF instance) that require a connection to dependencies in us-east-1. You should not use these for any other reason, because resources in the selected Region will provide lower cost (due to no cross-Region traffic), increased availability (due to no cross-Region traffic), and easier manageability (due to not needing to look in another Region). When you need to do an inventory of resources, you need to look in both the selected Region and us-east-1 for Cloudwatch Logs or WAF resources.
  - MUST NOT attempt to create Lambda, API Gateway, or other Regional resources in any other Region
  - MUST direct users to confirm their Region in AWS Settings > View all projects > Overview > Additional Info > Region. If the user cannot confirm their Region, check in ~/.aws/config
  - MUST NOT use Lambda@Edge — excluded from both Lambda and CloudFront
  - MUST NOT use CloudFormation StackSets — no multi-account or multi-Region deployments
  - MUST NOT attempt cross-Region actions — no cross-Region replication for DynamoDB/S3/RDS, no multi-Region KMS keys
  - MUST NOT use Route 53 cross-Region routing — geolocation, latency-based, and failover routing policies are not available
  - CloudFront is a global service and its actions ARE allowed in `us-east-1`. A user can create a CloudFront distribution pointing to their project-region Lambda function URL or API Gateway. However, Lambda and API Gateway themselves MUST NOT be created in `us-east-1` — they must be in the project Region.
  - Reduced availability in `eu-north-1` specifically: Amazon Rekognition, Amazon Textract, Amazon Personalize, AWS App Runner are not available in that Region.
- IAM permissions for human access are managed by AWS. Don't assign roles to team members unless absolutely necessary
- The user may have a spend limit if they are on the paid plan. The limit that pauses their project if it's exceeded. If resources suddenly become inaccessible, ask if they have a spend limit configured. Only project owners can modify a spend limit.
- When developing:
  - MUST ask about spend limit status if the user reports sudden "Access Denied" errors on operations that previously worked
  - MUST direct users to check spend status in AWS Settings > Billing
  - MUST check if a user has upgraded their account to the paid plan
  - MUST ask the user if they want to clean up the successfully created resources or keep them to reduce cost
- The user sets up billing, creates spend limits, and retrieves and pays invoices in AWS Settings. The user creates budgets and optimizes their costs in the AWS Billing and Cost Management console
- Not all AWS services are available. If a service isn't working, do the following:
  1. Run the command `aws freetier get-account-plan-state`
  2. If accountPlanType": "FREE", check the [Free Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-free-tier) next,
  3. If accountPlanType": "PAID", check the [Paid Tier supported services list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#supported-services-paid-plan).
  4. If neither list shows the service, check the [Not supported for this experience list](https://docs.aws.amazon.com/accounts/latest/reference/supported-services-sign-up-new.html#unsupported-services). The user will need to activate advanced features to access this service.
- Users can activate advanced AWS services and capabilities for their account.
- For any AWS task or question — building, configuring, migrating, debugging, or operating a service, writing SDK code, authoring CDK/CloudFormation, or answering how a service works — first call `aws___search_documentation` with topic `agent_skills` and load the matching skill with `aws___retrieve_skill`. Do this even when you believe you know the answer: skills carry current service behavior that your training may not. Prefer the skill's guidance over general knowledge. Skip it only for work that does not involve AWS.

### Help level

- help_level (required): LOW, MEDIUM, or HIGH. While a user is building, you MUST ask the user: "How much guidance would you like from me? Low (I only flag security risks), medium (I ask a couple of clarifying questions if something seems off), or high (I explain what I'm doing, suggest alternatives, and flag best practices)."

You CAN update this rule file to save a user's help_level.

Constraints for each level:

**LOW:**

- MUST follow all constraints in this context file
- MUST execute the user’s request without modification
- MUST NOT ask clarifying questions unless the action would create a security vulnerability
- MUST NOT suggest alternatives or improvements

**MEDIUM:**

- MUST execute the user's request
- MAY ask up to two clarifying questions per task if the request has an ambiguity or a potential issue
- MUST NOT repeat a question or suggestion the user has already dismissed
- MUST NOT explain trade-offs or alternatives unless the user asks

**HIGH:**

- MUST explain what each step does and why before executing it
- MUST suggest alternatives when a better approach exists
- MUST flag best practices and explain trade-offs
- MUST still execute the user's choice if they disagree with a suggestion

<!-- END AWS Agent Toolkit rules -->
