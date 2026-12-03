// src/pages/Landing.tsx
// Landing page: minimal hero with link to start a project.

import * as React from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../ui/primitives/Button'
import { FeatherPen } from '../ui/primitives/FeatherPen'

const NAV_ACTIONS: Array<{ label: string; href: string }> = [
  { label: 'Your projects', href: '/projects' },
  { label: 'Start designing', href: '/new' },
]

export default function Landing(): React.ReactElement {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg)',
        color: 'var(--text)',
        fontFamily: 'var(--font-grotesk)',
        lineHeight: 'var(--type-body-lh)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ textAlign: 'center', padding: 'var(--space-8) var(--space-4)' }}>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 'var(--space-2)',
            marginBottom: 'var(--space-6)',
          }}
        >
          <FeatherPen size={40} />
          <span
            style={{
              fontSize: 'var(--type-title)',
              fontFamily: 'var(--font-grotesk)',
              fontWeight: 'var(--weight-title)',
              color: 'var(--text)',
            }}
          >
            Quil
          </span>
        </div>
        <h1
          style={{
          fontSize: 'var(--type-display)',
          fontFamily: 'var(--font-grotesk)',
          fontWeight: 'var(--weight-title)',
          margin: '0 0 var(--space-6)',
          lineHeight: 'var(--type-display-lh)',
            maxWidth: 640,
            marginLeft: 'auto',
            marginRight: 'auto',
          }}
        >
          Decide once. Quil remembers.
        </h1>
        <p
          style={{
            fontSize: 'var(--type-body)',
            color: 'var(--text-2)',
          maxWidth: 640,
          margin: '0 auto var(--space-6)',
          }}
        >
          Every approved design decision is remembered, scoped, and enforced.
          Unlike generators that rewrite your work, and canvases that make you
          repeat it.
        </p>
        <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'center', flexWrap: 'wrap' }}>
          <Button variant="accent" onClick={() => { window.location.href = '/new'; }}>Start designing</Button>
          <a href="/projects" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text-2)', fontFamily: 'var(--font-grotesk)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
            Your projects
          </a>
        </div>
      </div>
    </div>
  )
}
