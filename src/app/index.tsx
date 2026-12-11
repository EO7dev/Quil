// src/app/index.tsx
// Entry point: router wraps the whole app.
// Fonts, theme tokens and base layer load before anything renders so every
// var(--*) resolves instead of falling back to browser defaults.

// Import Sentry before anything else, so it can capture errors during startup
import './instrument'

import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '../ui/tokens.css'
import '../ui/base.css'

import * as React from 'react'
import * as Sentry from '@sentry/react'
import { ClerkProvider } from '@clerk/react'
import { createRoot } from 'react-dom/client'
import { Router } from '../router'
import { ClerkSessionBridge } from './ClerkSessionBridge'

const rootEl =
  document.getElementById('root') ??
  Object.assign(document.body.appendChild(document.createElement('div')), { id: 'root' })

// The router is the single entry surface: / → Landing, /projects, /new →
// intake, /p/:projectId → workspace, /settings. Rendering a workspace
// component directly here (as this file used to) left every other route
// unreachable and mounted Shell with no project id.
// React 19+ reports errors through these hooks — Sentry.reactErrorHandler
// forwards uncaught, boundary-caught and recoverable errors to Sentry.
const root = createRoot(rootEl, {
  onUncaughtError: Sentry.reactErrorHandler((error, errorInfo) => {
    console.warn('Uncaught error', error, errorInfo.componentStack)
  }),
  onCaughtError: Sentry.reactErrorHandler(),
  onRecoverableError: Sentry.reactErrorHandler(),
})

const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()
const app = clerkPublishableKey
  ? (
      <ClerkProvider publishableKey={clerkPublishableKey}>
        <ClerkSessionBridge />
        <Router />
      </ClerkProvider>
    )
  : <Router />

root.render(<React.StrictMode>{app}</React.StrictMode>)
