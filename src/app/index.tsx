// src/app/index.tsx
// Entry point: router wraps the whole app.
// Fonts, theme tokens and base layer load before anything renders so every
// var(--*) resolves instead of falling back to browser defaults.

import '@fontsource/bricolage-grotesque/400.css'
import '@fontsource/bricolage-grotesque/500.css'
import '@fontsource/bricolage-grotesque/600.css'
import '@fontsource/bricolage-grotesque/700.css'
import '@fontsource/bricolage-grotesque/800.css'
import '@fontsource/martian-mono/300.css'
import '@fontsource/martian-mono/400.css'
import '@fontsource/martian-mono/500.css'
import '@fontsource/martian-mono/700.css'
import '../ui/tokens.css'
import '../ui/base.css'

import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { Router } from '../router'

const rootEl =
  document.getElementById('root') ??
  Object.assign(document.body.appendChild(document.createElement('div')), { id: 'root' })

// The router is the single entry surface: / → Landing, /projects, /new →
// intake, /p/:projectId → workspace, /settings. Rendering a workspace
// component directly here (as this file used to) left every other route
// unreachable and mounted Shell with no project id.
createRoot(rootEl).render(
  <React.StrictMode>
    <Router />
  </React.StrictMode>
)