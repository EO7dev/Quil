// src/router.tsx
// Client-side router for Quil.
//   /             — Landing (public)
//   /projects     — Projects list (public)
//   /p/:projectId — Workspace (public)
//   /settings     — Settings (public)
//   /new          — Intake wizard (public)

import * as React from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Landing from './pages/Landing'
import Projects from './pages/Projects'
import { Workspace } from './pages/Workspace'
import Settings from './pages/Settings'
import { IntakeFlow } from './app/intake-flow/IntakeFlow'

export function Router(): React.ReactElement {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/projects" element={<Projects />} />
        <Route path="/p/:projectId" element={<Workspace />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/new" element={<IntakeFlow />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
