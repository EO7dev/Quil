# Quil early access

This separate Vercel project serves the launch page and same-origin functions. It uses the parent Node 22 lockfile. The studio project and root routing stay separate.

## Local checks

From the repository root run `npm ci`, `npx tsc -p quil-launch`, `npx vitest run --root quil-launch` and `npx vite build --config quil-launch/vite.config.ts`. Run `supabase start` and `supabase test db` against a disposable local database. The Vite dev server alone has no functions, so the form remains closed.

## Hosting and activation

1. Use a **separate** Vercel project linked to this repository with Root Directory `quil-launch`, Node 22 and access to files outside the root for the parent lockfile. Use the checked-in vercel.json. Serve behind Vercel directly, without a proxy that obscures client IPs. The minute schedule needs a plan supporting subdaily cron. Do not upgrade a plan automatically.
2. Apply the waitlist migration to the intended Supabase environment after review. Set server-only `SUPABASE_URL` (the exact https://<project-ref>.supabase.co origin) and `SUPABASE_SERVICE_ROLE_KEY` (legacy service role JWT). Never use a VITE_ prefix. Keep production secrets out of previews. Use a dedicated sender domain verified in Resend, disable link tracking, and set `RESEND_API_KEY` and `WAITLIST_FROM` (plain email).
3. Set `WAITLIST_ORIGIN` to the exact canonical HTTPS origin without a trailing slash. Redirect all aliases to it. Configure separate random values for `WAITLIST_SIGNING_KEY` and `CRON_SECRET` using at least 32 random bytes each. Keep the signing key stable across releases because it protects existing links and suppression records. Treat loss or rotation as a migration.
4. Verify the operator, jurisdiction, retention, processor terms, international transfers and contact details before approving the notice in api/privacy.ts. Set `WAITLIST_CONTROLLER`, `WAITLIST_CONTACT` and only after review `WAITLIST_PRIVACY_APPROVED=v1`. Keep `WAITLIST_ENABLED` unset until an isolated canary has verified database permissions, queue processing, email delivery, link redemption and unsubscribe. Enable with `WAITLIST_ENABLED=true`. Disable new signups by removing the flag. Keep the worker and opt-out endpoint available. Keep noindex until separately approved.
5. Check that / loads only the launch entry, /privacy returns plain text, /confirm and /unsubscribe require a deliberate action, and workspace URLs do not resolve. Verify authenticated cron executes every minute and alert on failures or exhausted attempts. Never log mail bodies, token URLs, addresses or secrets. Reconcile any failed delivery before inviting the user to retry after expiry.

The original portrait stays outside the public directory pending rights review. The launch build uses an abstract graphic. No live domain, sender, rights approval or deployment is implied by this configuration.
