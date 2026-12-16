# Quil early-access site

React + TypeScript using the original application's installed React 19, Vite, Zod and Vitest. No new dependencies; no engine imports, simulated auth, or server implementation. This is a separate marketing build so the existing app remains intact. The exact prototype marketing design is proposed for owner review; its stylesheet is isolated to this entry, not applied to app chrome.

From EO7dev/Quil root, once the original local marketing assets have been copied to quil-launch/public/assets (including SOURCES.md and license files):

```powershell
npm ci
npx tsc -p quil-launch/tsconfig.json
npx vitest run --root quil-launch tests/api.test.ts
npx vite --config quil-launch/vite.config.ts
```

Open http://127.0.0.1:4180/. Without an agreed backend the form is disabled intentionally. The standalone development server has no API proxy until the backend owner configures one. No success is simulated in production; mocked responses are limited to tests.

```powershell
npx vite build --config quil-launch/vite.config.ts
```

Deploy ONLY quil-launch/dist after owner approval and integration with the same-origin API. The default HTML is noindex. Remove this restriction only when launch readiness and metadata are reviewed.

Read WAITLIST_CONTRACT.md and task.md for the pending contract, evidence and boundaries. Never publish the entire repository, and never include private studio routes or mock authentication in the public deployment.
