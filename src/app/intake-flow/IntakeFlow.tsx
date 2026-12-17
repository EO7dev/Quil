// src/app/intake-flow/IntakeFlow.tsx
// Guided intake flow: BYOK gate → round-1 dynamic questions → suggested page
// stack → user adds/edits/approves pages → project created → workspace.
// The orchestrator (src/modules/intake/orchestrator) is pure; this layer owns
// React state, the store, and routing. Provider failures surface honestly
// with Retry — the flow never fakes a turn (SCR-003 revised: no mock).

import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMediaQuery } from '../workspace/controller'
import { coverage, getSlotDef, slotDefs } from '../../core/intake-schema'
import {
  buildProjectFromIntake,
  createIntakeSession,
  type IntakeSession,
  getStoredProviderConfig,
  newId,
  persistNewProject,
  resolveIntakeProvider,
  runIntakeTurn,
  type TurnQuestion,
} from '../../engine'
import { Button } from '../../ui/primitives/Button'
import { draftOwner, resumeDraft, saveDraft, type DraftPage, type Draft } from './draft'
import { Card } from '../../ui/primitives/Card'
import { Chip } from '../../ui/primitives/Chip'

const isCancelled = (signal: AbortSignal) => signal.aborted

type FlowStage = 'key' | 'start' | 'questions' | 'provider-fail' | 'stack' | 'done'

export function IntakeFlow(): React.ReactElement {
  const owner = draftOwner()
  return <RestoreIntake key={owner} owner={owner} />
}

type Restored = Awaited<ReturnType<typeof resumeDraft>>

function RestoreIntake({ owner }: { owner: string }): React.ReactElement {
  const [initial, setInitial] = React.useState<Restored>()
  const [failure, setFailure] = React.useState<string | null>(null)
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    let active = true
    let current: Restored | undefined
    void resumeDraft(owner).then(result => {
      if (!active) { result.store.dispose(); return }
      current = result
      setInitial(result)
    }, () => {
      if (active) setFailure('Could not restore your draft. Check browser storage and retry.')
    })
    return () => {
      active = false
      current?.store.dispose()
    }
  }, [owner, attempt])

  if (initial) return <IntakeEditor owner={owner} initial={initial} />
  if (!failure) return <p role="status">Restoring draft…</p>
  const retry = () => {
    setFailure(null)
    setAttempt(n => n + 1)
  }
  const discard = async () => {
    setFailure(null)
    if (await saveDraft(owner, null)) retry()
    else setFailure('Could not discard your draft. Check browser storage and try again.')
  }
  return <div>
    <p role="alert">{failure}</p>
    <Button onClick={retry}>Retry</Button>
    <Button onClick={() => { void discard() }}>Discard draft</Button>
  </div>
}

function IntakeEditor({ owner, initial }: { owner: string; initial: Restored }): React.ReactElement {
  const navigate = useNavigate()
  const { store, data, session: restored } = initial
  const commands = React.useRef<Draft['commands']>(data?.commands ?? [])
  const [skipped, setSkipped] = React.useState(data?.skipped ?? [])
  const request = React.useRef<AbortController | null>(null)
  const creating = React.useRef(false)
  const pendingProject = React.useRef<{ fingerprint: string; state: import('../../core').ProjectState } | null>(null)
  const [cleanupFailed, setCleanupFailed] = React.useState(false)
  const [draftStatus, setDraftStatus] = React.useState<'pending' | 'saved' | 'failed'>('pending')
  const [stage, setStage] = React.useState<FlowStage>(getStoredProviderConfig() && data ? data.stage : 'key')
  const [session, setSession] = React.useState(() => restored ?? createIntakeSession())
  const [providerError, setProviderError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [pages, setPages] = React.useState<DraftPage[]>(data?.pages ?? [])
  const [editingName, setEditingName] = React.useState<string>(data?.name ?? '')
  const [editingPurpose, setEditingPurpose] = React.useState<string>(data?.purpose ?? '')
  const [editId, setEditId] = React.useState<string | null>(data?.editId ?? null)
  // The orchestrator's current question (with its option list) — the answer UI
  // is built from this, not invented here.
  const [currentQuestion, setCurrentQuestion] = React.useState<TurnQuestion | null>(data?.question ?? null)
  const [answerInput, setAnswerInput] = React.useState<string>(data?.answer ?? '')
  // Start turn: "What are you building?" — the user's opening description.
  const [startInput, setStartInput] = React.useState<string>(data?.start ?? '')
  // Honest provider failure (SCR-003): keep the turn text so Retry re-sends it.
  const lastTurnText = React.useRef<string>('')
  const [createdId, setCreatedId] = React.useState<string | null>(null)
  const wide = useMediaQuery('(min-width: 1040px)')

  // Pick provider: the real BYOK adapter when a full config is stored, null
  // when not (the gate shows Connect-a-model). There is no mock and no demo —
  // nothing runs without BYOK (SCR-003 revised). See
  // src/engine/ai/provider-config.ts.
  const provider = React.useMemo(() => resolveIntakeProvider(), [])

  React.useEffect(() => () => {
    request.current?.abort()
    request.current = null
  }, [])
  React.useLayoutEffect(() => {
    if (stage === 'key' || stage === 'done') return
    let active = true
    // A reload cancels Web Crypto. Warn until this exact edit is durable.
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    setDraftStatus('pending')
    void saveDraft(owner, {
      version: 1, at: Date.now(), owner, commands: commands.current, skipped, pages, editId,
      stage: stage === 'provider-fail' || (stage === 'questions' && !commands.current.length) ? (commands.current.length ? 'questions' : 'start') : stage,
      question: currentQuestion, start: startInput, answer: answerInput, name: editingName, purpose: editingPurpose,
    }).then(ok => {
      if (!active) return
      if (ok) window.removeEventListener('beforeunload', warn)
      setDraftStatus(ok ? 'saved' : 'failed')
    })
    return () => {
      active = false
      window.removeEventListener('beforeunload', warn)
    }
  }, [owner, stage, session, currentQuestion, skipped, pages, editId, startInput, answerInput, editingName, editingPurpose])

  const prepare = async (accepted: IntakeSession, signal: AbortSignal): Promise<void> => {
    if (!provider || !coverage(accepted.slots).complete) return
    if (isCancelled(signal)) return
    if (pages.length) { setStage('stack'); return }
    const answers = Object.fromEntries([...accepted.slots].filter(([, v]) => v.value !== undefined)
      .map(([k, v]) => [k, typeof v.value === 'string' ? v.value : JSON.stringify(v.value)]))
    try {
      const suggested = await provider.suggestPages({ brief: startInput, answers }, signal)
      if (signal.aborted) return
      const fallback = accepted.slots.get('pages')?.value
      const rows = suggested.length ? suggested : Array.isArray(fallback) ? fallback : []
      const suggestions = rows.slice(0, 12).map(({ name, purpose }) => ({ name: name.trim(), purpose: purpose ?? '', id: newId('row') }))
      if (suggestions.some(row => !row.name || row.name.length > 80) || new Set(suggestions.map(p => p.name.toLowerCase())).size !== suggestions.length) {
        setProviderError('Use distinct page names of 1 to 80 characters before approving.')
      }
      setPages(suggestions)
      setStage('stack')
    } catch {
      if (!signal.aborted) setProviderError('Could not suggest pages. Review the stack to try again.')
    }
  }

  const run = async (work: (_signal: AbortSignal) => Promise<void>): Promise<void> => {
    if (request.current !== null || creating.current) return
    const controller = new AbortController()
    request.current = controller
    setSaving(true)
    setProviderError(null)
    const timer = window.setTimeout(() => {
      if (request.current !== controller) return
      controller.abort()
      if (!commands.current.length) setStage('provider-fail')
      request.current = null
      setSaving(false)
      setProviderError('Request timed out. Check your model and retry.')
    }, 45_000)
    try { await work(controller.signal) }
    finally {
      window.clearTimeout(timer)
      if (request.current === controller) {
        request.current = null
        setSaving(false)
      }
    }
  }

  // Configuration lives in Settings; the gate only advances the flow — to the
  // start turn, not straight into engine questions (SCR-003).
  const handleStart = (): void => {
    setStage(data?.stage ?? 'start')
  }

  const submitStartTurn = (): void => {
    const text = startInput.trim()
    if (!text) return
    setStage('questions')
    void handleUserTurn(text)
  }

  const handleUserTurn = (userTurn: string): Promise<void> => run(async signal => {
    // Defensive: no provider is configured — surface the Connect-a-model
    // state instead of calling anything. There is no mock to fall back to.
    if (!provider) {
      setProviderError('No model connected — add your provider key in Settings to run intake with a real model.')
      setStage('key')
      return
    }
    setProviderError(null)
    lastTurnText.current = userTurn
    const outcome = await runIntakeTurn({ session, userTurn, provider, store, signal })
    if (signal.aborted) return
    switch (outcome.kind) {
      case 'provider-throw': {
        // Network/abort hard failure: show it, mutate nothing, offer Retry.
        // Never silently fall back (SCR-003 revised).
        setProviderError(outcome.error instanceof Error ? outcome.error.message : 'Intake turn failed')
        setStage('provider-fail')
        return
      }
      case 'provider-failure': {
        // The engine reports a provider failure with a fallback question. With
        // a real provider configured, silently continuing would fake the turn —
        // surface it and let the user Retry.
        setProviderError(outcome.message)
        setStage('provider-fail')
        return
      }
      case 'advanced': {
        if (outcome.commandError) {
          setProviderError(outcome.commandError)
          if (!commands.current.length) setStage('provider-fail')
          return
        }
        if (outcome.command) commands.current.push(outcome.command)
        setAnswerInput('')
        setSession(outcome.session)
        setCurrentQuestion(outcome.question)
        const remaining = skipped.filter(k => outcome.session.slots.get(k)?.basis !== 'stated')
        setSkipped(remaining)
        if (outcome.done) await prepare(outcome.session, signal)
        else if (outcome.question?.slots.some(k => remaining.includes(k))) await advance(outcome.session, signal)
        return
      }
      default: {
        const never: never = outcome
        void never
      }
    }
  })

  const advance = async (accepted: IntakeSession, signal: AbortSignal): Promise<void> => {
    const cov = coverage(accepted.slots)
    const gap = cov.missing[0] ?? cov.inferred[0]
    if (!gap) {
      setCurrentQuestion(null)
      setSession({ ...accepted, lastQuestion: '', complete: true })
      await prepare(accepted, signal)
      return
    }
    const def = getSlotDef(gap)
    if (!def) {
      setProviderError('Unknown question. Review the previous answer and retry.')
      return
    }
    setCurrentQuestion({ kind: 'ask', slots: [gap], question: def.fallbackQuestion,
      options: def.options?.slice(0, 5).map(o => o.label) ?? [], why: def.description })
    setSession({ ...accepted, lastQuestion: def.fallbackQuestion })
  }

  const handleSkipQuestion = (): void => {
    const keys = currentQuestion?.slots ?? []
    if (!keys.length || !keys.every(k => getSlotDef(k)?.required === false && session.slots.get(k)?.value === undefined)) return
    void run(async signal => {
      setSkipped([...new Set([...skipped, ...keys])])
      setAnswerInput('')
      await advance(session, signal)
    })
  }

  const cancel = (): void => {
    setEditingName('')
    setEditingPurpose('')
    setEditId(null)
    setProviderError(null)
  }
  const handleSaveEdit = (): void => {
    const name = editingName.trim()
    if (!name) { setProviderError('Enter a page name.'); return }
    if (name.length > 80) { setProviderError('Use at most 80 characters for the page name.'); return }
    if (pages.some(p => p.id !== editId && p.name.trim().toLowerCase() === name.toLowerCase())) {
      setProviderError('Choose a different page name.')
      return
    }
    if (!editId && pages.length >= 12) { setProviderError('The stack can contain up to 12 pages.'); return }
    const page = { id: editId ?? newId('row'), name, purpose: editingPurpose.trim() }
    setPages(editId ? pages.map(p => p.id === editId ? page : p) : [...pages, page])
    cancel()
  }
  const handleEditPage = (index: number): void => {
    const page = pages[index]
    if (!page) return
    setEditingName(page.name)
    setEditingPurpose(page.purpose)
    setEditId(page.id)
  }
  const handleRemovePage = (index: number): void => {
    if (pages[index]?.id === editId) cancel()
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
    if (!session.complete || !pages.length || creating.current || editId !== null || request.current !== null) return
    creating.current = true
    setSaving(true)
    setProviderError(null)
    try {
      // Carry the intake the user just gave into the real project. Building the
      // new state from scratch drops those answers, and confirm_intake (rightly)
      // rejects a project whose purpose/pages slots were never filled.
      const result = buildProjectFromIntake(store.getState(), pages)
      if (!result.ok) {
        creating.current = false
        setProviderError(result.error.message)
        return
      }
      const fingerprint = JSON.stringify([store.getState().rev, pages])
      const state = pendingProject.current?.fingerprint === fingerprint ? pendingProject.current.state : result.state
      pendingProject.current = { fingerprint, state }

      // Persist then navigate so Shell loads the saved state.
      await persistNewProject(state)
      // Persist first (SCR-003 gate), show the honest completion state with
      // the created id, then navigate so Shell loads the saved project.
      const cleared = await saveDraft(owner, null)
      setCleanupFailed(!cleared)
      setCreatedId(state.projectId)
      setStage('done')

    } catch {
      creating.current = false
      setProviderError('Could not confirm the local save. Check browser storage and your session, then retry.')
    } finally {
      setSaving(false)
    }
  }

  React.useEffect(() => {
    if (!createdId || cleanupFailed) return
    const timer = window.setTimeout(() => { navigate('/p/' + createdId, { replace: true }) }, 900)
    return () => { window.clearTimeout(timer) }
  }, [createdId, navigate, cleanupFailed])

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
    const optionalTurn = askedSlots.length > 0 && askedSlots.every((k) => getSlotDef(k)?.required === false && session.slots.get(k)?.value === undefined)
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
              <Link to="/settings" state={{ from: '/new' }} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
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
              Quil needs a real AI model to run intake and generation. No provider is configured, so nothing runs yet — add your key in Settings to start.
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-2)', justifyContent: 'center', flexWrap: 'wrap' }}>
              <Link to="/settings" state={{ from: '/new' }} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)', textDecoration: 'none', color: 'var(--text)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)', cursor: 'pointer' }}>
                <Button variant="accent">
                  <span data-testid="connect-model-settings">Open Settings</span>
                </Button>
              </Link>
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
          <Button variant="accent" data-testid="intake-approve" onClick={() => void run(signal => prepare(session, signal))} disabled={saving}>
            {saving ? 'Preparing pages…' : 'Review page stack →'}
          </Button>
        </footer>
      )}
    </div>
  )

  const renderStack = (): React.ReactNode => (
    <div data-testid="intake-stack" style={{ minHeight: '100vh', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)', display: 'flex', flexDirection: 'column' }}>
      <header style={{ padding: 'var(--space-4) var(--space-7)', borderBottom: 'var(--border-width) solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)' }}>Quil · Pages</span>
        <Button variant="solid" disabled={saving} onClick={() => { setStage('questions') }}>Back</Button>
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
            <Card padded key={page.id} style={{ marginBottom: 'var(--space-3)', border: 'var(--border-width) solid var(--border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', width: 20 }}>{index + 1}</span>
                <div style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
                  <span style={{ fontSize: 'var(--type-body)', fontWeight: 'var(--weight-body)', color: 'var(--text)' }}>{page.name}</span>
                  {page.purpose && (
                    <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)', display: wide ? 'inline' : 'block', marginLeft: wide ? 'var(--space-2)' : 0 }}>{page.purpose}</span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-1)', marginLeft: 'auto' }}>
                  <button aria-label={"Move up " + page.name} onClick={() => { handleReorderUp(index) }} disabled={saving || index === 0} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: index === 0 ? 'var(--text-muted)' : 'var(--text)', cursor: index === 0 ? 'not-allowed' : 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>↑</button>
                  <button aria-label={"Move down " + page.name} onClick={() => { handleReorderDown(index) }} disabled={saving || index === pages.length - 1} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: index === pages.length - 1 ? 'var(--text-muted)' : 'var(--text)', cursor: index === pages.length - 1 ? 'not-allowed' : 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>↓</button>
                  <button disabled={saving} aria-label={"Edit " + page.name} onClick={() => { handleEditPage(index) }} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', cursor: 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>✎</button>
                  <button disabled={saving} aria-label={"Remove " + page.name} onClick={() => { handleRemovePage(index) }} style={{ minHeight: 'var(--hit-area)', minWidth: 'var(--hit-area)', background: 'transparent', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--danger)', cursor: 'pointer', fontSize: 'var(--type-data)', fontFamily: 'var(--font-sans)', padding: '0 var(--space-1)' }}>✕</button>
                </div>
              </div>
            </Card>
          ))}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', marginBottom: 'var(--space-7)' }}>
            <input
              disabled={saving} maxLength={80} value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              aria-label="Page name" placeholder="Page name"
              style={{ flex: '1 1 14rem', minWidth: 0, minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-3)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
            />
            <input
              disabled={saving} maxLength={280} value={editingPurpose}
              onChange={(e) => setEditingPurpose(e.target.value)}
              aria-label="Purpose (optional)" placeholder="Purpose (optional)"
              style={{ flex: '1 1 14rem', minWidth: 0, minHeight: 'var(--hit-area-standard)', background: 'var(--panel)', border: 'var(--border-width) solid var(--border)', borderRadius: 'var(--radius-control)', color: 'var(--text)', padding: '0 var(--space-3)', fontFamily: 'var(--font-sans)', fontSize: 'var(--type-body)' }}
            />
            <Button variant="accent" onClick={handleSaveEdit} disabled={saving}>
              {editId ? 'Save edit' : 'Add'}
            </Button>
            {editId && <Button variant="solid" onClick={cancel}>Cancel</Button>}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <Chip variant={editId !== null ? 'accent' : 'default'}>
              {editId !== null ? 'Editing…' : 'Draft'}
            </Chip>
            <span style={{ fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>New pages can be added later at any time.</span>
          </div>
        </div>
      </div>

      <footer style={{ padding: 'var(--space-7)', borderTop: 'var(--border-width) solid var(--border)', display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="accent" data-testid="intake-approve" onClick={() => { void handleApproveStack() }} disabled={saving || !!editId || !pages.length || pages.some(p => !p.name.trim() || p.name.length > 80) || new Set(pages.map(p => p.name.trim().toLowerCase())).size !== pages.length}>
          {saving ? 'Creating project…' : 'Approve stack →'}
          </Button>
        </footer>
    </div>
  )

  const renderDone = (): React.ReactNode => (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--shell)', color: 'var(--text)', fontFamily: 'var(--font-sans)' }}>
      <Card padded style={{ maxWidth: 420, textAlign: 'center' }}>
        <h1 data-testid="intake-navigated" data-project-id={createdId ?? ''} style={{ fontSize: 'var(--type-page-title)', fontWeight: 'var(--weight-title)', margin: '0 0 var(--space-2)' }}>Project ready</h1>
        {cleanupFailed ? <>
          <p role="alert">Project saved, but Quil could not clear the draft. Avoid approving it again.</p>
          <Link to={'/p/' + createdId}>Open workspace</Link>
        </> : <>
          <p style={{ fontSize: 'var(--type-body)', color: 'var(--text-muted)', marginBottom: 'var(--space-7)' }}>
            Your page stack is approved. Opening the workspace…
          </p>
          <Button variant="accent" onClick={() => setStage('key')}>Start over</Button>
        </>}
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
          Retry the same message with your provider. Nothing runs without your model — there is no offline fallback.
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

  return <div data-testid="intake-flow">
    {stage !== 'key' && stage !== 'done' && (draftStatus === 'failed'
      ? <p role="alert">Draft unavailable after refresh. Keep this tab open.</p>
      : <div data-testid="draft-status" style={{ textAlign: 'center', fontSize: 'var(--type-data)', color: 'var(--text-muted)' }}>
          {draftStatus === 'saved' ? 'Draft saved in this tab' : 'Saving draft…'}
        </div>)}
    {content}
  </div>
}
