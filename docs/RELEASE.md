# Quil release and recovery

EO7dev is the decision owner. Any unavailable, cancelled, skipped or red required check blocks promotion. A successful rehearsal never authorizes a production deployment.

## Prerequisites

1. Configure the SonarQube project for the repository. Set repository variable SONAR_PROJECT_KEY and Actions secrets SONAR_TOKEN and SONAR_HOST_URL (HTTPS). Use a project-scoped analysis token. Require the Analysis check on main and retain the dashboard link and gate result. Review external contributions on a trusted branch before analysis.
2. Protect the staging environment with required reviewers and main-only deployment rules. Use an isolated Supabase password tenant, an empty disposable account and a low-quota Anthropic credential. No customer records or production secrets. Set environment variables STAGING_ORIGIN and STAGING_SUPABASE to exact HTTPS origins without trailing slashes, and SMOKE_MODEL to an approved Anthropic model. Store SMOKE_EMAIL, SMOKE_PASSWORD and SMOKE_PROVIDER_KEY as environment secrets.
3. Enable Vercel system variables at build time. Check VERCEL_GIT_COMMIT_SHA and VERCEL_DEPLOYMENT_ID, real Supabase URL and anon key, and disabled fake authentication. Verify the deployed origins, commit and deployment in the hosting dashboard before approving the environment. The smoke fails closed on missing metadata. Review Clerk callback and sign-out behavior separately in the Clerk test tenant if enabled.

## Candidate

Run Protected staging rehearsal from main for the deployed SHA, deployment and previous compatible ID. Confirm the schema and tenant first. The run links the clean Node install, lint, typecheck, tests, export consumer, build, benchmark, pgTAP and Sonar results for that exact revision. The script checks SPA routing, proxy rejection, real password authentication, one bounded provider probe, scripted design responses, interrupted cloud writes, retry, independent browser recovery and cleanup. It prints the failing phase only. Never upload headers, request bodies, cookies, traces or keys. After failure inspect the disposable account and clean up only projects made during this rehearsal.

## Rollback drill

1. Record the candidate run URL, deployment IDs, UTC start, decision owner, trigger and expected recovery time. In a separate disposable account keep a sentinel project. Record its revision and approved rule IDs.
2. Stop promotion on a failed gate, lost history, unexpected access or missing acknowledgement. With staging authorization restore the **staging alias only** to the prior reviewed compatible deployment using the hosting dashboard. Preserve IndexedDB and database history. Never reset or down-migrate a populated database.
3. Run the recovery phase for the prior SHA and ID on the restored alias. Open the sentinel project in a fresh client, compare its revision and rule IDs and verify a subsequent save. Record recovery URL, UTC completion, elapsed time, data verification, cleanup and explicit go or no-go decision. Require both successful runs and the sentinel comparison.
4. If schema or client compatibility is uncertain, keep writes paused. Back up data, test a forward-compatible repair on a disposable copy, then obtain separate authorization for any release or database change. Production promotion and alias changes are outside this workflow.
