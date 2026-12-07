// src/app/intake-flow/IntakeFlow.tsx
// Guided intake flow: BYOK gate → round-1 dynamic questions → suggested page
// stack → user adds/edits/approves pages → project created → workspace.
// The orchestrator (src/modules/intake/orchestrator) is pure; this layer owns
// React state, the store, and routing. Provider failures fall back to the mock
// provider's deterministic questions — the flow never stalls.

import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMediaQuery } from '../workspace/controller'
import { coverage, getSlotDef, slotDefs } from '../../core/intake-schema'
import { applyCommand, createProjectState, type ProjectState } from '../../core'
import { createIntakeSession, step, type IntakeTurnResult, type TurnQuestion } from '../../modules/intake'
import { mockProvider } from '../../modules/intake/mock-provider'
import { projectRepository } from '../../persistence'
import { QuilStore } from '../../engine/store'
import { Button } from '../../ui/primitives/Button'
import { Card } from '../../ui/primitives/Card'
import { Chip } from '../../ui/primitives/Chip'
import { newCommandId, newId } from '../../engine/command-id'
import { getStoredProviderConfig } from '../../engine/ai/byok'
import { resolveIntakeProvider } from '../../engine/ai/provider-config'
import { pageIdSchema } from '../../core/ids'

type FlowStage = 'key' | 'start' | 'questions' | 'provider-fail' | 'stack' | 'done'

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
  // Start turn: "What are you building?" — the user's opening description.
  const [startInput, setStartInput] = React.useState<string>('')
  // Honest provider failure (SCR-003): keep the turn text so Retry re-sends it.
  const lastTurnText = React.useRef<string>('')
  const [failedProvider, setFailedProvider] = React.useState<boolean>(false)
  // Explicit demo switch (user-chosen, labelled) — never a silent fallback.
  const [demoProvider, setDemoProvider] = React.useState<boolean>(false)
  const [createdId, setCreatedId] = React.useState<string | null>(null)
  const wide = useMediaQuery('(min-width: 1040px)')
  const byokConfigured = getStoredProviderConfig() !== null

  // Pick provider: the real BYOK adapter when a full config is stored, null
  // when not (the gate shows Connect-a-model — never a silent mock), or the
  // explicit labelled mock after the user chooses the demo. See
  // src/app/provider-config.ts.
  const provider = React.useMemo(
    () => (demoProvider ? mockProvider : resolveIntakeProvider()),
    [demoProvider]
  )

  // Temporary store for intake commands (not persisted until project is created).
  const store = React.useMemo(() => new QuilStore(createProjectState('proj-intake' as never, 'Intake')), [])

  const buildAnswers = React.useCallback(() => {
    const out: Record<string, string> = {}
    for (const [k, v] of session.slots) {
      if (v.value !== undefined) out[k] = String(v.value)
    }
    return out
  }, [session.slots])

  // Configuration lives in Settings; the gate only advances the flow — to the
  // start turn, not straight into engine questions (SCR-003).
  const handleStart = (): void => {
    setStage('start')
  }

  const submitStartTurn = (): void => {
    const text = startInput.trim()
    if (!text) return
    setStage('questions')
    void handleUserTurn(text)
  }

  const handleUserTurn = async (userTurn: string): Promise<void> => {
    // Defensive: no provider is configured and the demo was not chosen —
    // surface the Connect-a-model state instead of calling a mock.
    if (!provider) {
      setFailedProvider(false)
      setProviderError('No model connected — add your provider key in Settings to run intake with a real model.')
      setStage('key')
      return
    }
    setProviderError(null)
    lastTurnText.current = userTurn
    let result: IntakeTurnResult
    try {
      result = await step(session, userTurn, provider, store.getState().rev)
    } catch (err) {
      // Network/abort hard failure: show it, mutate nothing, offer Retry and
      // the explicit demo option. Never silently fall back (SCR-003).
      setFailedProvider(true)
      setProviderError(err instanceof Error ? err.message : 'Intake turn failed')
      if (byokConfigured) setStage('provider-fail')
      return
    }
    if (result.error && byokConfigured) {
      // The engine reports a provider failure with a fallback question. With a
      // real provider configured, silently continuing would fake the turn —
      // surface it and let the user Retry or choose the labelled offline demo.
      setFailedProvider(true)
      setProviderError(result.error)
      setStage('provider-fail')
      return
    }
    setSession(result.session)
    setCurrentQuestion(result.question ?? null)
    setFailedProvider(false)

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
      // Persist first (SCR-003 gate), show the honest completion state with
      // the created id, then navigate so Shell loads the saved project.
      setCreatedId(state.projectId)
      setStage('done')
      window.setTimeout(() => navigate(`/p/${state.projectId}`), 900)
    } catch (err) {
      setProviderError(err instanceof Error ? err.message : 'Failed to create project')
    } finally {
      setSaving(false)
    }
  }

  // Confirmed facts vs inferred assumptions (SCR-003): rendered from the real
  // session slots, distinctly labelled. basis 'stated' = the user said it;
  // 'inferred' = the engine derived it and says so.
  const slotEntries = [...session.slots.entries()]
  const confirmed = slotEntries.filter(([, v]) => v.basis === 'stated' && v.value !== undefined)
  const inferred = slotEntries.filter(([, v]) => v.basis === 'inferred' && v.value !== undefined)
  const renderSlotValue = (key: string, value: unknown): string => {
    const def = getSlotDef(key)
    if (def?.type === 'page-list' && Array.isArray(value)) {
      return (value as Array<{ name: string; purpose: string }>).map((p) => p.name).join(', ')
    }
    if (Array.isArray(value)) return value.map(String).join(', ')
    if (def?.type === 'enum') return def.options?.find((o) => o.value === value)?.label ?? String(value)
    return String(value)
  }
  const editFact = (key: string): void => {
    const slot = session.slots.get(key)
    if (!slot) return
    // Fill the composer with the current value — never auto-submit (SCR-003
    // "back/edit facts"): the user changes it and submits deliberately.
    setAnswerInput(renderSlotValue(key, slot.value))
  }
  const requiredDefs = Object.values(slotDefs).filter((d) => d.required)
  const answeredRequired = requiredDefs.filter((d) => {
    const v = session.slots.get(d.key)
    return v !== undefined && v.basis === 'stated'
  }).length

  const factsAside = session.slots.size > 0 && (
    <aside
      data-testid="intake-facts"
      style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', width: wide ? 300 : undefined, flexShrink: 0 }}
    >
      {confirmed.length > 0 && (
        <div
          data-testid="intake-confirmed-facts"
          style={{ border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', background: 'var(--panel)', padding: 'var(--space-3)' }}
        >
          <p style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)' }}>Confirmed facts</p>
          {confirmed.map(([key, v]) => (
            <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)', padding: 'var(--space-1) 0' }}>
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', minWidth: 0 }}>
                {getSlotDef(key)?.label ?? key}: <span style={{ color: 'var(--text)' }}>{renderSlotValue(key, v.value)}</span>
              </span>
              <button
                type="button"
                data-testid={`intake-edit-${key}`}
                onClick={() => editFact(key)}
                title="Edit this answer — fills the input, does not submit"
                style={{ background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text-secondary)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', minHeight: 'var(--hit-area)', padding: '0 var(--space-2)', cursor: 'pointer', flexShrink: 0 }}
              >
                Edit
              </button>
            </div>
          ))}
        </div>
      )}
      {inferred.length > 0 && (
        <div
          data-testid="intake-inferred-facts"
          style={{ border: 'var(--border-width) dashed var(--border)', borderRadius: 'var(--radius-control)', background: 'var(--panel)', padding: 'var(--space-3)' }}
        >
          <p style={{ margin: '0 0 var(--space-2)', fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', color: 'var(--text)' }}>Inferred assumptions — not confirmed</p>
          {inferred.map(([key, v]) => (
            <div key={key} style={{ padding: 'var(--space-1) 0' }}>
              <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
                {getSlotDef(key)?.label ?? key}: <span style={{ color: 'var(--text)' }}>{renderSlotValue(key, v.value)}</span>
              </span>
            </div>
          ))}
        </div>
      )}
      <p data-testid="intake-progress" style={{ margin: 0, fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
        Required answers: {answeredRequired} of {requiredDefs.length}
      </p>
    </aside>
  )

  const renderQuestion = (): React.ReactNode => {
    const options = currentQuestion?.options ?? []
    // Skip is only honest for optional questions (SCR-003): a required slot
    // cannot be skipped, so the control does not exist there.
    const askedSlots = currentQuestion?.slots ?? []
    const optionalTurn = askedSlots.length > 0 && askedSlots.every((k) => !getSlotDef(k)?.required)
    return (
      <div style={{ display: 'flex', gap: 'var(--space-6)', alignItems: 'flex-start', flexWrap: 'wrap', justifyContent: 'center', width: '100%' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)', width: 640, maxWidth: '100%' }}>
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
            data-testid="intake-turn-input"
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
        {optionalTurn && (
          <button
            type="button"
            data-testid="intake-skip"
            data-optional="true"
            onClick={handleSkipQuestion}
            disabled={saving}
            title="This question is optional — skipping leaves it unanswered"
            style={{
              alignSelf: 'flex-start',
              background: 'transparent',
              border: 'none',
              color: 'var(--text-secondary)',
              fontSize: 'var(--type-data)',
              fontFamily: 'var(--font-sans)',
              cursor: saving ? 'not-allowed' : 'pointer',
              minHeight: 'var(--hit-area)',
            }}
          >
            Skip
          </button>
        )}
        </div>
        {factsAside}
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
        {getStoredProviderConfig() ? (
          <>
            <p style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', marginBottom: 'var(--space-7)' }}>
              Your AI provider is configured. Real generation is on.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'center' }}>
              <Link to="/settings" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
                <span data-testid="gate-settings">Open settings</span>
              </Link>
              <Button variant="accent" onClick={handleStart}>
                Start designing
              </Button>
            </div>
          </>
        ) : (
          <div data-testid="connect-model" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <h2 style={{ fontSize: 'var(--type-heading)', fontWeight: 'var(--weight-heading)', margin: 0, color: 'var(--text)' }}>
              Connect a model
            </h2>
            <p style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', margin: 0 }}>
              Quil needs a real AI model to run intake and generation. No provider is configured, so nothing runs yet — the built-in offline mock never runs silently.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/settings" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
                <Button variant="accent">
                  <span data-testid="connect-model-settings">Open Settings</span>
                </Button>
              </Link>
              <Button
                variant="secondary"
                data-testid="intake-demo-start"
                onClick={() => {
                  setDemoProvider(true)
                  handleStart()
                }}
                title="Explicit, labelled offline mock — no AI, no network"
              >
                Use the offline demo (no AI)
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )

  const renderQuestions = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: 'var(--space-4) var(--space-7)', borderBottom: 'var(--border-width) solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)' }}>Quil · Intake</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
          {demoProvider && <Chip variant="default">Offline demo — no AI</Chip>}
          <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>{session.turnIdCounter} turns</span>
        </span>
      </header>

      <div style={{ padding: 'var(--space-7)', flex: 1, overflowY: 'auto' }}>
        <div style={{ maxWidth: wide ? 1020 : 640, margin: '0 auto' }}>
          <div style={{ marginBottom: 'var(--space-7)' }}>
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-secondary)', letterSpacing: '0.05em' }}>Round 1 — what are you building?</span>
            <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 'var(--space-1) 0 var(--space-2)', lineHeight: 'var(--type-page-title-lh)' }}>
              <span data-testid="intake-question-text">{session.lastQuestion || 'Tell me about your project'}</span>
            </h1>
          </div>

          {providerError && (
            <div data-testid="intake-error" style={{ padding: 'var(--space-2) var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', color: 'var(--text)', borderRadius: 'var(--radius-control)', fontSize: 'var(--type-data)', marginBottom: 'var(--space-4)' }}>
              {providerError}
            </div>
          )}

          {renderQuestion()}

          <div style={{ marginTop: 'var(--space-7)', color: 'var(--text-secondary)', fontSize: 'var(--type-data)', fontFamily: 'var(--font-mono)' }}>
            {session.complete ? 'All required answers confirmed' : 'Answer to continue'}
          </div>
        </div>
      </div>

      {session.complete && (
        <footer style={{ padding: 'var(--space-7)', borderTop: 'var(--border-width) solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="accent" data-testid="intake-approve" onClick={handleApproveStack} disabled={saving || pages.length === 0}>
            {saving ? 'Creating project…' : 'Review page stack →'}
          </Button>
        </footer>
      )}
    </div>
  )

  const renderStack = (): React.ReactNode => (
    <div data-testid="intake-stack" style={{ minHeight: '100vh', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column' }}>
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
        <div style={{ maxWidth: wide ? 1020 : 640, margin: '0 auto' }}>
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
        <Button variant="accent" data-testid="intake-approve" onClick={handleApproveStack} disabled={saving || pages.length === 0}>
          {saving ? 'Creating project…' : 'Approve stack →'}
          </Button>
        </footer>
    </div>
  )

  const renderDone = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
      <Card padded style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1 data-testid="intake-navigated" data-project-id={createdId ?? ''} style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>Project ready</h1>
        <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', marginBottom: 'var(--space-7)' }}>
          Your page stack is approved. Opening the workspace…
        </p>
          <Button variant="accent" onClick={() => setStage('key')}>Start over</Button>
      </Card>
    </div>
  )

  const renderStart = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', padding: 'var(--space-4)' }}>
      <div style={{ width: 680, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <h1 style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: 0 }}>What are you building?</h1>
        <p style={{ margin: 0, fontSize: 'var(--type-body)', color: 'var(--text-secondary)' }}>
          Describe the product in a sentence or two. Quil will ask a few grounded questions, then propose a page stack.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submitStartTurn()
          }}
          style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}
        >
          <textarea
            data-testid="intake-start-input"
            value={startInput}
            onChange={(e) => setStartInput(e.target.value)}
            rows={3}
            placeholder="e.g. A booking site for a barber shop with online appointments"
            aria-label="What are you building?"
            style={{
              resize: 'vertical',
              minHeight: 'var(--hit-area-standard)',
              padding: 'var(--space-2) var(--space-3)',
              background: 'var(--panel)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-control)',
              color: 'var(--text)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--type-body)',
              boxSizing: 'border-box',
            }}
          />
          <div style={{ alignSelf: 'flex-start' }}>
            <Button variant="accent" type="submit" disabled={saving || !startInput.trim()}>
              Continue
            </Button>
          </div>
        </form>
        <p style={{ margin: 'var(--space-2) 0 0', fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>Examples — clicking one fills the input, nothing is submitted:</p>
        {[
          'A booking site for a barber shop — walk-in clients book appointments online.',
          'A portfolio for a freelance illustrator with a contact form.',
          'A small shop for handmade ceramics with product pages.',
        ].map((example, i) => (
          <button
            key={example}
            type="button"
            data-testid={`intake-example-${i}`}
            onClick={() => setStartInput(example)}
            title="Fills the input — edit it before continuing"
            style={{
              textAlign: 'left',
              minHeight: 'var(--hit-area-standard)',
              padding: '0 var(--space-3)',
              background: 'var(--elevated)',
              color: 'var(--text)',
              border: 'var(--border-width) solid var(--border)',
              borderRadius: 'var(--radius-control)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--type-control)',
              cursor: 'pointer',
            }}
          >
            {example}
          </button>
        ))}
      </div>
    </div>
  )

  const renderProviderFail = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', padding: 'var(--space-4)' }}>
      <div style={{ width: 680, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
        <div
          data-testid="intake-provider-error"
          role="alert"
          style={{ padding: 'var(--space-3)', background: 'var(--elevated)', border: 'var(--border-width) solid var(--danger)', borderRadius: 'var(--radius-control)' }}
        >
          <p style={{ margin: 0, fontSize: 'var(--type-body)', color: 'var(--danger)' }}>
            Your AI provider failed: {providerError ?? 'unknown error'}. Nothing was answered or changed — your last message was not processed.
          </p>
        </div>
        <p style={{ margin: 0, fontSize: 'var(--type-data)', color: 'var(--text-secondary)' }}>
          Retry the same message with your provider, or switch to the built-in offline mock (rule-based, no AI). The mock is labelled in the workspace as offline mock only.
        </p>
        <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button
            variant="accent"
            data-testid="intake-retry"
            onClick={() => {
              setStage('questions')
              void handleUserTurn(lastTurnText.current)
            }}
          >
            Retry
          </Button>
          <Button
            variant="secondary"
            data-testid="intake-demo"
            onClick={() => {
              setDemoProvider(true)
              setStage('questions')
              void handleUserTurn(lastTurnText.current)
            }}
          >
            Use offline demo
          </Button>
        </div>
      </div>
    </div>
  )

  const content =
    stage === 'key' ? renderKeyGate()
    : stage === 'start' ? renderStart()
    : stage === 'provider-fail' ? renderProviderFail()
    : stage === 'questions' ? renderQuestions()
    : stage === 'stack' ? renderStack()
    : renderDone()

  return <div data-testid="intake-flow">{content}</div>
}
