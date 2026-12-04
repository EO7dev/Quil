// src/app/workspace/QuestionCard.tsx
// Step 2: Questions and Stack — QuestionCard
// Displays a single question with options, following the guided intake flow.
// Never asks a question twice — slot-based dedupe handled by parent.

import * as React from 'react'
import { Button } from '../../ui/primitives/Button'

interface QuestionCardProps {
  question: string
  options: string[]
  onAnswer: (answer: string) => void
  onSkip?: () => void
  disabled?: boolean
}

export function QuestionCard({
  question,
  options,
  onAnswer,
  onSkip,
  disabled,
}: QuestionCardProps): React.ReactElement {
  return (
    <div style={{ padding: 'var(--space-4)' }}>
      <p style={{ fontSize: 'var(--type-body)', color: 'var(--text)', marginBottom: 'var(--space-4)' }}>
        {question}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
        {options.map((option, i) => (
          <button
            key={i}
            onClick={() => onAnswer(option)}
            disabled={disabled}
            style={{
              minHeight: 'var(--hit-area-standard)',
              padding: `0 var(--space-3)`,
              background: 'var(--elevated)',
              color: 'var(--text)',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-control)',
              fontFamily: 'var(--font-sans)',
              fontSize: 'var(--type-control)',
              fontWeight: 'var(--weight-control)',
              cursor: disabled ? 'not-allowed' : 'pointer',
              textAlign: 'left',
            }}
          >
            {option}
          </button>
        ))}
      </div>
      {onSkip && (
        <button
          onClick={onSkip}
          disabled={disabled}
          style={{
            marginTop: 'var(--space-2)',
            background: 'transparent',
            border: 'none',
            color: 'var(--text-muted)',
            fontSize: 'var(--type-data)',
            fontFamily: 'var(--font-sans)',
            cursor: disabled ? 'not-allowed' : 'pointer',
          }}
        >
          Skip
        </button>
      )}
    </div>
  )
}
