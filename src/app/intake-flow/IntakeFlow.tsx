// src/app/intake-flow/IntakeFlow.tsx
// Guided intake flow: BYOK gate → round-1 dynamic questions → suggested page
// stack → user adds/edits/approves pages → project created → workspace.
// The orchestrator (src/modules/intake/orchestrator) is pure; this layer owns
// React state, the store, and routing. Provider failures fall back to the mock
// provider's deterministic questions — the flow never stalls.

import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { applyCommand, createProjectState, type ProjectState } from '../../core'
import { createIntakeSession, step, type IntakeTurnResult, type TurnQuestion } from '../../modules/intake'
import { projectRepository } from '../../persistence'
import { QuilStore } from '../store'
import { Button } from '../../ui/primitives/Button'
import { Card } from '../../ui/primitives/Card'
import { Chip } from '../../ui/primitives/Chip'
import { newCommandId, newId } from '../command-id'
import { getStoredProviderConfig } from '../byok'
import { resolveIntakeProvider } from '../provider-config'
import { pageIdSchema } from '../../core/ids'

type FlowStage = 'key' | 'questions' | 'stack' | 'done'

const BYOK_KEY = 'quil.byokKey'

export function IntakeFlow(): React.ReactElement {
  const navigate = useNavigate()
  const [stage, setStage] = React.useState<FlowStage>('key')
  const [session, setSession] = React.useState(() => createIntakeSession())
  const [providerError, setProviderError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [pages, setPages] = React.useState<Array<{ name: string; purpose: string }>>([])
  const [editingName, setEditingName] = React.useState<string>('')
  const [editingPurpose, setEditingPurpose] = React.useState<string>('')
  const [editIndex, setEditIndex] = React.useState<number | null>(null)
  // The orchestrator's current question (with its option list) — the answer UI
  // is built from this, not invented here.
  const [currentQuestion, setCurrentQuestion] = React.useState<TurnQuestion | null>(null)
  const [answerInput, setAnswerInput] = React.useState<string>('')

  // Pick provider: the real BYOK adapter when a key AND endpoint are configured,
  // otherwise the deterministic mock. See src/app/provider-config.ts.
  const provider = React.useMemo(resolveIntakeProvider, [])

  // Temporary store for intake commands (not persisted until project is created).
  const store = React.useMemo(() => new QuilStore(createProjectState('proj-intake' as never, 'Intake')), [])

  const buildAnswers = React.useCallback(() => {
    const out: Record<string, string> = {}
    for (const [k, v] of session.slots) {
      if (v.value !== undefined) out[k] = String(v.value)
    }
    return out
  }, [session.slots])

  // Configuration lives in Settings; the gate only advances the flow.
  const handleStart = (): void => {
    setStage('questions')
  }

  const handleUserTurn = async (userTurn: string): Promise<void> => {
    setProviderError(null)
    let result: IntakeTurnResult
    try {
      result = await step(session, userTurn, provider, store.getState().rev)
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Intake turn failed')
      return
    }
    setSession(result.session)
    setCurrentQuestion(result.question ?? null)

    if (result.command) {
      const applied = store.dispatch(result.command)
      if (!applied.ok) {
        setProviderError(applied.error.message)
        return
      }
    }

    if (result.done) {
      setStage('stack')
      try {
        const suggested = await provider.suggestPages(
          { brief: store.getState().brief, answers: buildAnswers() },
          undefined
        )
        setSuggestedPagesLocally(suggested.slice(0, 12))
      } catch (err) {
        setProviderError(err instanceof Error ? err.message : 'Could not suggest pages')
      }
    }
  }

  const setSuggestedPagesLocally = (suggested: Array<{ name: string; purpose: string }>): void => {
    const fromSlot = store.getState().intake.get('pages')
    const slotPages = Array.isArray(fromSlot?.value) ? (fromSlot.value as Array<{ name: string; purpose: string }>) : []
    setPages(suggested.length > 0 ? suggested : slotPages)
  }

  const handleSkipQuestion = (): void => {
    setSession({ ...session, lastQuestion: '' })
    if (session.complete) setStage('stack')
  }

  const handleAddPage = (): void => {
    const name = editingName.trim()
    if (!name) return
    if (pages.some((p) => p.name === name)) return
    setPages([...pages, { name, purpose: editingPurpose.trim() }])
    setEditingName('')
    setEditingPurpose('')
    setEditIndex(null)
  }

  const handleEditPage = (index: number): void => {
    const p = pages[index]!
    setEditingName(p.name)
    setEditingPurpose(p.purpose)
    setEditIndex(index)
  }

  const handleSaveEdit = (): void => {
    if (editIndex === null || !editingName.trim()) return
    const next = [...pages]
    next[editIndex!] = { name: editingName.trim(), purpose: editingPurpose.trim() }
    setPages(next)
    setEditIndex(null)
    setEditingName('')
    setEditingPurpose('')
  }

  const handleRemovePage = (index: number): void => {
    setPages(pages.filter((_, i) => i !== index))
  }

  const handleReorderUp = (index: number): void => {
    if (index <= 0) return
    const next = [...pages]
    ;[next[index - 1]!, next[index]!] = [next[index]!, next[index - 1]!]
    setPages(next)
  }

  const handleReorderDown = (index: number): void => {
    if (index >= pages.length - 1) return
    const next = [...pages]
    ;[next[index]!, next[index + 1]!] = [next[index + 1]!, next[index]!]
    setPages(next)
  }

  const handleApproveStack = async (): Promise<void> => {
    if (pages.length === 0) return
    setSaving(true)
    setProviderError(null)
    try {
      // Carry the intake the user just gave into the real project. Building the
      // new state from scratch drops those answers, and confirm_intake (rightly)
      // rejects a project whose purpose/pages slots were never filled.
      const intake = store.getState()
      const businessName = intake.intake.get('businessName')
      const projectName =
        typeof businessName?.value === 'string' && businessName.value.trim()
          ? businessName.value
          : 'Untitled Project'

      let state = createProjectState(newId('proj') as never, projectName)
      state = {
        ...state,
        intake: intake.intake,
        intakeAnswers: intake.intakeAnswers,
        facts: intake.facts,
        pageIntake: intake.pageIntake,
        brief: intake.brief,
        turnRecords: intake.turnRecords,
        seenTurnIds: intake.seenTurnIds,
        intakeRev: intake.intakeRev,
        nextFactSeq: intake.nextFactSeq,
      } as ProjectState

      const dispatchOne = (cmd: unknown): void => {
        const applied = applyCommand(state, cmd)
        if (!applied.ok) throw new Error(applied.error.message)
        state = applied.state
      }

      // Record the approved stack as the project's pages slot (stated), so the
      // page spec step and the "no repeat questions" rule see what was agreed.
      dispatchOne({
        type: 'set_intake_slot',
        commandId: newCommandId('pages') as never,
        baseRev: state.rev,
        scope: { kind: 'project' } as never,
        slot: 'pages',
        value: pages.map((p) => ({ name: p.name, purpose: p.purpose })),
      })

      // Add approved pages so ids are stable and history is recorded.
      for (let i = 0; i < pages.length; i++) {
        const page = pages[i]!
        const pageId = pageIdSchema.parse(`page-${page.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${i + 1}`) as never
        dispatchOne({
          type: 'add_page',
          commandId: newCommandId('page') as never,
          baseRev: state.rev,
          pageId,
          name: page.name,
        })
      }

      // Confirm project intake: purpose stated + pages ≥ 1, both now satisfied.
      dispatchOne({
        type: 'confirm_intake',
        commandId: newCommandId('confirm') as never,
        baseRev: state.rev,
        scope: { kind: 'project' } as never,
      })

      // Persist then navigate so Shell loads the saved state.
      await projectRepository.init()
      await projectRepository.writeSnapshot(state.projectId, state)
      navigate(`/p/${state.projectId}`)
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Failed to create project')
    } finally {
      setSaving(false)
    }
  }

  const renderQuestion = (): React.ReactNode => {
    const options = currentQuestion?.options ?? []
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        {currentQuestion?.why && (
          <p style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', margin: 0 }}>{currentQuestion.why}</p>
        )}
        {options.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            {options.map((option) => (
              <button
                key={option}
                data-testid={`intake-option-${option}`}
                onClick={() => void handleUserTurn(option)}
                disabled={saving}
                style={{
                  minHeight: 'var(--hit-area-standard)',
                  padding: '0 var(--space-3)',
                  background: 'var(--elevated)',
                  color: 'var(--text)',
                  border: 'var(--border-width) solid var(--border)',
                  borderRadius: 'var(--radius-control)',
                  fontFamily: 'var(--font-sans)',
                  fontSize: 'var(--type-control)',
                  fontWeight: 'var(--weight-control)',
                  cursor: saving ? 'not-allowed' : 'pointer',
                  textAlign: 'left',
                }}
              >
                {option}
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (!answerInput.trim()) return
            void handleUserTurn(answerInput)
            setAnswerInput('')
          }}
          style={{ display: 'flex', gap: 'var(--space-2)' }}
        >
          <input
            data-testid="intake-input"
            value={answerInput}
            onChange={(e) => setAnswerInput(e.target.value)}
            placeholder="Type your answer…"
            style={{
              flex: 1,
              minHeight: 'var(--hit-area-standard)',
              background: 'var(--panel)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text)',
              padding: '0 var(--space-3)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--type-body)',
            }}
          />
          <Button variant="accent" type="submit" disabled={saving || !answerInput.trim()}>
            {saving ? 'Submitting…' : 'Submit'}
          </Button>
        </form>
        <button
          onClick={handleSkipQuestion}
          disabled={saving}
          style={{
            alignSelf: 'flex-start',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-sans)',
            cursor: saving ? 'not-allowed' : 'pointer',
          }}
        >
          Skip
        </button>
      </div>
    )
  }

  const renderKeyGate = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
      <Card padded style={{ maxWidth: 460, textAlign: 'center' }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>Quil</h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', marginBottom: 'var(--space-7)' }}>
          Decide once. Quil remembers your decisions and applies them to every page.
        </p>
        <p style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', marginBottom: 'var(--space-7)' }}>
          {getStoredProviderConfig()
            ? 'Your AI provider is configured. Real generation is on.'
            : 'No AI provider configured yet — Quil will use its built-in mock provider, which works offline. Add a key and endpoint in Settings for real generation.'}
        </p>
        <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'center' }}>
          <Link to="/settings" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
            <span data-testid="gate-settings">Open settings</span>
          </Link>
          <Button variant="accent" onClick={handleStart}>
            Start designing
          </Button>
        </div>
      </Card>
    </div>
  )

  const renderQuestions = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: 'var(--space-4) var(--space-7)', borderBottom: 'var(--border-width) solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)' }}>Quil · Intake</span>
        <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{session.turnIdCounter} turns</span>
      </header>

      <div style={{ padding: 'var(--space-7)', flex: 1, overflowY: 'auto' }}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          <div style={{ marginBottom: 'var(--space-7)' }}>
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>Round 1 — what are you building?</span>
            <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 'var(--space-1) 0 var(--space-2)', lineHeight: 'var(--type-page-title-lh)' }}>
              {session.lastQuestion || 'Tell me about your project'}
            </h1>
          </div>

          {providerError && (
            <div data-testid="intake-error" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)', marginBottom: 'var(--space-4)' }}>
              {providerError}
            </div>
          )}

          {renderQuestion()}

          <div style={{ marginTop: 'var(--space-7)', color: 'var(--text-muted)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)' }}>
            {session.complete ? 'All required answers confirmed' : 'Answer to continue'}
          </div>
        </div>
      </div>

      {session.complete && (
        <footer style={{ padding: 'var(--space-7)', borderTop: 'var(--border-width) solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="accent" onClick={handleApproveStack} disabled={saving || pages.length === 0}>
            {saving ? 'Creating project…' : 'Review page stack →'}
          </Button>
        </footer>
      )}
    </div>
  )

  const renderStack = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: 'var(--space-4) var(--space-7)', borderBottom: 'var(--border-width) solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)' }}>Quil · Pages</span>
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
          <span>Back</span>
        </Link>
      </header>

      {/* Failures here must never be silent: project creation errors surface inline. */}
      {providerError && (
        <div data-testid="stack-error" role="alert" style={{ margin: 'var(--space-4) var(--space-7) 0', padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)' }}>
          {providerError}
        </div>
      )}

      <div style={{ padding: 'var(--space-7)', flex: 1, overflowY: 'auto' }}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          <div style={{ marginBottom: 'var(--space-7)' }}>
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', letterSpacing: '0.05em' }}>Page stack</span>
            <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 'var(--space-1) 0 var(--space-2)', lineHeight: 'var(--type-page-title-lh)' }}>
              Review your pages
            </h1>
            <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)' }}>
              Quil suggests pages based on your answers. Add, edit, or remove any page — new pages can be added later too.
              Approve the stack to start designing.
            </p>
          </div>

          {pages.map((page, index) => (
            <Card padded key={page.name} style={{ marginBottom: 'var(--space-3)', border: 'var(--border-width) solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', width: 20 }}>{index + 1}</span>
                <div style={{ flex: 1 }}>
                  <span style={{ fontSize: 'var(--type-body)', fontWeight: 'var(--weight-body)', color: 'var(--text)' }}>{page.name}</span>
                  {page.purpose && (
                    <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', marginLeft: 'var(--space-2)' }}>{page.purpose}</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-1)', marginLeft: 'auto' }}>
                  <button onClick={() => handleReorderUp(index)} disabled={index === 0} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: index === 0 ? 'var(--text-muted)' : 'var(--text)', cursor: index === 0 ? 'not-allowed' : 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>↑</button>
                  <button onClick={() => handleReorderDown(index)} disabled={index === pages.length - 1} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: index === pages.length - 1 ? 'var(--text-muted)' : 'var(--text)', cursor: index === pages.length - 1 ? 'not-allowed' : 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>↓</button>
                  <button onClick={() => handleEditPage(index)} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', cursor: 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>✎</button>
                  <button onClick={() => handleRemovePage(index)} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--danger)', cursor: 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>✕</button>
                </div>
              </div>
            </Card>
          ))}

          <div style={{ display: 'flex', gap: 'var(--space-2)', marginBottom: 'var(--space-7)' }}>
            <input
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              placeholder="Page name"
              style={{ flex: 1, minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-3)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
            />
            <input
              value={editingPurpose}
              onChange={(e) => setEditingPurpose(e.target.value)}
              placeholder="Purpose (optional)"
              style={{ flex: 1, minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-3)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
            />
            <Button variant="accent" onClick={handleAddPage} disabled={!editingName.trim()}>
              Add
            </Button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Chip variant={editIndex !== null ? 'accent' : 'default'}>
              {editIndex !== null ? 'Editing…' : 'Draft'}
            </Chip>
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>New pages can be added later at any time.</span>
          </div>
        </div>
      </div>

      <footer style={{ padding: 'var(--space-7)', borderTop: 'var(--border-width) solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="accent" onClick={handleApproveStack} disabled={saving || pages.length === 0}>
          {saving ? 'Creating project…' : 'Approve stack →'}
          </Button>
        </footer>
    </div>
  )

  const renderDone = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
      <Card padded style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>Project ready</h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', marginBottom: 'var(--space-7)' }}>
          Your page stack is approved. Opening the workspace…
        </p>
          <Button variant="accent" onClick={() => setStage('key')}>Start over</Button>
      </Card>
    </div>
  )

  const content = stage === 'key' ? renderKeyGate() : stage === 'questions' ? renderQuestions() : stage === 'stack' ? renderStack() : renderDone()

  return <div data-testid="intake-flow">{content}</div>
}
