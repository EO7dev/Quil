// src/app/index.tsx
// Entry point: router wraps the whole app.
// Fonts, theme tokens and base layer load before anything renders so every
// var(--*) resolves instead of falling back to browser defaults.

import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/500.css'
import '../ui/tokens.css'
import '../ui/base.css'

import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { ClerkProvider } from '@clerk/react'
import { Router } from '../router'

const rootEl =
  document.getElementById('root') ??
  Object.assign(document.body.appendChild(document.createElement('div')), { id: 'root' })

// The router is the single entry surface: / → Landing, /projects, /new →
// intake, /p/:projectId → workspace, /settings. Rendering a workspace
// component directly here (as this file used to) left every other route
// unreachable and mounted Shell with no project id.
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.trim()
const app = (
  <React.StrictMode>
    <Router />
  </React.StrictMode>
)

createRoot(rootEl).render(
  clerkPublishableKey
    ? <ClerkProvider publishableKey={clerkPublishableKey}>{app}</ClerkProvider>
    : app,
)
