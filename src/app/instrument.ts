// src/app/instrument.ts
// Sentry SDK bootstrap — imported FIRST in src/app/index.tsx, before any
// other import, so errors during startup are captured.
// Setup guide: https://docs.sentry.io/platforms/javascript/guides/react/

import * as Sentry from '@sentry/react'

Sentry.init({
  dsn: 'https://64c70056a033b596987c3ffed6a0384e@o4512564016840704.ingest.de.sentry.io/4512579061940304',
  integrations: [
    Sentry.browserTracingIntegration(),
    Sentry.replayIntegration(),
  ],
  // Tracing
  // Capture 100% of spans. Reduce this value in production.
  tracesSampleRate: 1.0,
  // Distribute tracing only to same-origin requests (relative URLs) and
  // localhost — never attach trace headers to third-party LLM provider APIs
  // (Anthropic / OpenAI-compatible endpoints called with BYOK keys).
  tracePropagationTargets: ['localhost', /^\//],
  // Session Replay
  // Capture 10% of all sessions, plus 100% of sessions with an error.
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
})
