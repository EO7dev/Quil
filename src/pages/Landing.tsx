// src/pages/Landing.tsx
// SCR-001 — Landing `/`. Communicates Quil's approved positioning —
// "Design a product that grows with you" / "Build, refine and evolve your
// interface without losing its design intent" — and demonstrates the
// user-in-the-loop design process. Layout: slim 64px header; hero max-width
// 1120px, 44% copy / 56% authentic workspace demonstration (a DOM-rendered
// miniature of the real chrome, explicitly marked as a fixture — never a fake
// browser-frame screenshot); three golden-path steps; one shared-rule-change
// example. Forbidden here: fabricated metrics, testimonials, counts, logos.
// Accent is used only on the primary CTA.

import * as React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check } from 'lucide-react'
import { Button } from '../ui/primitives/Button'

const STEPS = [
  {
    title: 'Describe your product',
    body: 'Answer a few grounded questions about what you are building. Quil turns your answers into a structured blueprint — pages, sections, purpose.',
  },
  {
    title: 'Approve the blueprint',
    body: 'Edit the structure until it matches your intent, then approve it per page. Nothing becomes part of your product until you approve it.',
  },
  {
    title: 'Design with rules that stick',
    body: 'Compare AI-proposed alternatives and approve one. Your decision becomes a scoped rule that carries into every new page you add.',
  },
]

export default function Landing(): React.ReactElement {
  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--shell)',
        color: 'var(--text)',
        fontFamily: 'var(--font-sans)',
        lineHeight: 'var(--type-body-lh)',
      }}
    >
      {/* Slim header: wordmark + the two actions. */}
      <header
        style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 var(--space-6)',
          borderBottom: 'var(--border-width) solid var(--separator)',
          maxWidth: 1120,
          margin: '0 auto',
          width: '100%',
          boxSizing: 'border-box',
        }}
      >
        <span style={{ fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-title)', letterSpacing: '-0.02em' }}>Quil</span>
        <nav aria-label="Landing" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          <Link to="/projects" style={{ color: 'var(--text-secondary)', fontSize: 'var(--type-control)', textDecoration: 'none' }}>
            Projects
          </Link>
          <Link to="/new" style={{ color: 'var(--text)', fontSize: 'var(--type-control)', textDecoration: 'none', fontWeight: 'var(--weight-control)' }}>
            Start designing
          </Link>
        </nav>
      </header>

      {/* Hero: 44% copy / 56% workspace demonstration (fixture). */}
      <main style={{ maxWidth: 1120, margin: '0 auto', padding: 'var(--space-8) var(--space-4) var(--space-7)', boxSizing: 'border-box' }}>
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 44fr) minmax(0, 56fr)',
            gap: 'var(--space-7)',
            alignItems: 'center',
          }}
        >
          <div>
            <h1
              style={{
                fontSize: 'var(--type-display)',
                lineHeight: 'var(--type-display-lh)',
                fontWeight: 'var(--weight-title)',
                margin: '0 0 var(--space-5)',
                letterSpacing: '-0.02em',
              }}
            >
              Design a product that grows with you
            </h1>
            <p>Before signing up, have an Anthropic or OpenAI-compatible API key ready. Intake and design generation use your provider account and may incur charges. Re-enter the key after a refresh.</p>
            <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)', margin: '0 0 var(--space-6)', maxWidth: 440 }}>
              Build, refine and evolve your interface without losing its design intent. Quil turns your idea into a
              structured blueprint, then carries every design decision you approve into the work that follows.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', flexWrap: 'wrap' }}>
              <Link to="/new" style={{ textDecoration: 'none', display: 'inline-flex' }}>
                <Button variant="accent">
                  Start designing
                  <ArrowRight size={14} strokeWidth={1.5} aria-hidden="true" />
                </Button>
              </Link>
              <Link to="/projects" style={{ color: 'var(--text-secondary)', fontSize: 'var(--type-body)', textDecoration: 'none' }}>
                Your projects
              </Link>
            </div>
          </div>

          {/* Authentic workspace demonstration — DOM-rendered miniature of the
              real Deep Obsidian chrome with a fixture page. Explicitly marked. */}
          <figure style={{ margin: 0, minWidth: 0 }}>
            <div
              data-testid="landing-fixture"
              aria-label="Illustrative fixture of the Quil workspace"
              style={{
                background: 'var(--panel)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-dialog)',
                overflow: 'hidden',
              }}
            >
              {/* header row */}
              <div style={{ height: 26, background: 'var(--shell)', borderBottom: 'var(--border-width) solid var(--separator)', display: 'flex', alignItems: 'center', gap: 6, padding: '0 8px' }}>
                <span style={{ fontSize: 9, fontWeight: 600, color: 'var(--text)' }}>Quil</span>
                <span style={{ fontSize: 8, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>Invoicing app</span>
                <span style={{ marginLeft: 'auto', display: 'flex', gap: 3 }}>
                  {['Blueprint', 'Design', 'Review'].map((m, i) => (
                    <span
                      key={m}
                      style={{
                        fontSize: 8,
                        padding: '1px 5px',
                        borderRadius: 4,
                        color: i === 1 ? 'var(--text)' : 'var(--text-muted)',
                        background: i === 1 ? 'var(--selected)' : 'transparent',
                        border: i === 1 ? '1px solid var(--accent)' : '1px solid transparent',
                      }}
                    >
                      {m}
                    </span>
                  ))}
                </span>
              </div>
              {/* body: left nav + canvas paper */}
              <div style={{ display: 'flex', minHeight: 172 }}>
                <div style={{ width: 64, borderRight: 'var(--border-width) solid var(--separator)', padding: 6, display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <span style={{ fontSize: 7, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.02em', fontFamily: 'var(--font-mono)' }}>Pages</span>
                  <span style={{ fontSize: 8, color: 'var(--text)', background: 'var(--selected)', border: '1px solid var(--accent)', borderRadius: 3, padding: '2px 4px' }}>Invoices</span>
                  <span style={{ fontSize: 8, color: 'var(--text-secondary)', padding: '2px 4px' }}>Clients</span>
                  <span style={{ fontSize: 8, color: 'var(--text-secondary)', padding: '2px 4px' }}>Settings</span>
                </div>
                {/* the artboard is the hero — canvas-paper, page-authored ink */}
                <div style={{ flex: 1, background: 'var(--canvas)', padding: 12, display: 'flex' }}>
                  <div
                    style={{
                      flex: 1,
                      background: 'var(--canvas-paper)',
                      borderRadius: 'var(--radius-artboard)',
                      color: 'var(--canvas-paper-ink)',
                      padding: 12,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                    }}
                  >
                    <span style={{ fontSize: 11, fontWeight: 600 }}>Your invoices</span>
                    <span style={{ fontSize: 8, color: '#5A6270', maxWidth: 200 }}>Outstanding invoices across all clients, updated in real time.</span>
                    <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
                      <span style={{ fontSize: 8, padding: '3px 8px', borderRadius: 4, background: 'var(--accent)', color: 'var(--accent-on-accent)', fontWeight: 500 }}>New invoice</span>
                      <span style={{ fontSize: 8, padding: '3px 8px', borderRadius: 4, border: '1px solid #C9CDD4', color: 'var(--canvas-paper-ink)' }}>View clients</span>
                    </div>
                    <div style={{ marginTop: 4, border: '1px solid #E2E4E8', borderRadius: 4, overflow: 'hidden' }}>
                      {['INV-2041 · $1,200 · Paid', 'INV-2042 · $860 · Open', 'INV-2043 · $2,430 · Open'].map((row) => (
                        <div key={row} style={{ fontSize: 8, padding: '3px 6px', borderBottom: '1px solid #E2E4E8', fontFamily: 'var(--font-mono)' }}>
                          {row}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <figcaption style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', marginTop: 'var(--space-2)', textAlign: 'right' }}>
              Fixture — illustrative demonstration, not a live product
            </figcaption>
          </figure>
        </section>

        {/* Three golden-path steps. */}
        <section aria-label="How Quil works" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'var(--space-4)', marginTop: 'var(--space-8)' }}>
          {STEPS.map((step, i) => (
            <div
              key={step.title}
              style={{
                background: 'var(--panel)',
                border: 'var(--border-width) solid var(--border)',
                borderRadius: 'var(--radius-dialog)',
                padding: 'var(--space-5)',
                display: 'flex',
                flexDirection: 'column',
                gap: 'var(--space-2)',
              }}
            >
              <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: '50%',
                    background: 'var(--accent-soft)',
                    color: 'var(--accent)',
                    fontSize: 'var(--type-data)',
                    fontFamily: 'var(--font-mono)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  {i + 1}
                </span>
                <span style={{ fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)' }}>{step.title}</span>
              </span>
              <span style={{ fontSize: 'var(--type-body)', color: 'var(--text-secondary)' }}>{step.body}</span>
            </div>
          ))}
        </section>

        {/* Shared-rule-change example: a decision made once propagates. */}
        <section
          aria-label="Shared rule example"
          style={{
            marginTop: 'var(--space-6)',
            background: 'var(--panel)',
            border: 'var(--border-width) solid var(--border)',
            borderRadius: 'var(--radius-dialog)',
            padding: 'var(--space-5)',
            display: 'flex',
            flexDirection: 'column',
            gap: 'var(--space-3)',
          }}
        >
          <span style={{ fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)' }}>
            Approve a rule once — it holds everywhere
          </span>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', minWidth: 210 }}>
                global · button · bgColor = #1C1C2E
              </span>
              <span aria-hidden="true" style={{ color: 'var(--text-muted)', display: 'inline-flex' }}>
                <ArrowRight size={14} strokeWidth={1.5} />
              </span>
              <span style={{ fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)', color: 'var(--text)' }}>
                global · button · bgColor = <span style={{ color: 'var(--accent)' }}>#2A3A6E</span>
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
              <Check size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--success)' }} />
              Invoices page — 3 buttons updated
              <Check size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--success)', marginLeft: 'var(--space-3)' }} />
              Clients page — 2 buttons updated
              <Check size={14} strokeWidth={1.5} aria-hidden="true" style={{ color: 'var(--success)', marginLeft: 'var(--space-3)' }} />
              Approved decisions stay yours to change
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
