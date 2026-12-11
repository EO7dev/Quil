// src/router.tsx
// Client-side router for Quil. Authentication is mandatory before workspace
// functionality: public surfaces are the marketing landing page and the
// sign-in/sign-up experience only. There is no guest workspace, no anonymous
// project creation and no local-only editing mode.
//   /             — Landing (public)
//   /auth         — Sign in / sign up (public)
//   /projects     — Projects list (authenticated)
//   /p/:projectId — Workspace (authenticated)
//   /settings     — Settings (authenticated)
//   /new          — Intake wizard (authenticated)

import * as React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Landing from './pages/Landing'
import Auth from './pages/Auth'
import Projects from './pages/Projects'
import { Workspace } from './pages/Workspace'
import Settings from './pages/Settings'
import { IntakeFlow } from './app/intake-flow/IntakeFlow'
import { RequireAuth } from './pages/RequireAuth'

export function AppRoutes(): React.ReactElement {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/auth/*" element={<Auth />} />
      <Route path="/projects" element={<RequireAuth><Projects /></RequireAuth>} />
      <Route path="/p/:projectId" element={<RequireAuth><Workspace /></RequireAuth>} />
      <Route path="/settings" element={<RequireAuth><Settings /></RequireAuth>} />
      <Route path="/new" element={<RequireAuth><IntakeFlow /></RequireAuth>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export function Router(): React.ReactElement {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
