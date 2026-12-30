import { useRef, useState } from 'react'
import CustomizeLayout from '../shared/CustomizeLayout'
import OptionPicker from '../shared/OptionPicker'
import ThemePicker from '../shared/ThemePicker'
import type { ColorThemeId } from '../shared/types'
import {
  MAX_QUESTIONS,
  MAX_SIDE_LABEL_LENGTH,
  SIDE_LABEL_PRESETS,
  WYR_TIMER_OPTIONS,
  type WyrQuestion,
  type WyrSide,
  type WyrSideLabels,
  type WyrTimerSeconds,
} from './types'

interface CustomizeQuestionsTabProps {
  questions: WyrQuestion[]
  onAdd: (a: string, b: string) => void
  onUpdate: (id: string, side: WyrSide, text: string) => void
  onRemove: (id: string) => void
  onShuffle: () => void
  onRestore: () => void
  onClear: () => void
  timerSeconds: WyrTimerSeconds
  onTimerSecondsChange: (value: WyrTimerSeconds) => void
  sideLabels: WyrSideLabels
  onSideLabelsChange: (labels: WyrSideLabels) => void
  themeId: ColorThemeId
  onThemeChange: (value: ColorThemeId) => void
  onPlay: () => void
}

/**
 * Tab 1 — Customize Game: the question deck the arena plays through (same
 * "cards you can edit in place" pattern as Roulette's roster) plus the game's
 * settings, built from the shared OptionPicker block.
 */
export default function CustomizeQuestionsTab({
  questions,
  onAdd,
  onUpdate,
  onRemove,
  onShuffle,
  onRestore,
  onClear,
  timerSeconds,
  onTimerSecondsChange,
  sideLabels,
  onSideLabelsChange,
  themeId,
  onThemeChange,
  onPlay,
}: CustomizeQuestionsTabProps) {
  const [draftA, setDraftA] = useState('')
  const [draftB, setDraftB] = useState('')
  const draftARef = useRef<HTMLInputElement>(null)
  const draftBRef = useRef<HTMLInputElement>(null)

  const isFull = questions.length >= MAX_QUESTIONS
  const canAdd = !isFull && draftA.trim().length > 0 && draftB.trim().length > 0

  const commitDraft = () => {
    if (!canAdd) return
    onAdd(draftA.trim(), draftB.trim())
    setDraftA('')
    setDraftB('')
    // Ready for the next one straight away.
    draftARef.current?.focus()
  }

  return (
    <CustomizeLayout
      ready={questions.length > 0}
      summary={questions.length > 0 ? `${questions.length} ${questions.length === 1 ? 'question' : 'questions'} in the deck` : 'Add a question to start'}
      onPlay={onPlay}
      settings={
        <>
          <OptionPicker
            label="Debate timer" value={timerSeconds} onChange={onTimerSecondsChange}
            options={WYR_TIMER_OPTIONS.map((s) => ({ value: s, label: s === 0 ? 'Untimed' : `${s} sec` }))}
          />
          <ThemePicker value={themeId} onChange={onThemeChange} />
        </>
      }
    >
      <div className="customize-card">
        <div className="customize-card-head">
          <h3>Question deck</h3>
          <span className="participant-count-badge">
            {questions.length} / {MAX_QUESTIONS}
          </span>
        </div>
        <p className="customize-card-hint">
          Write two sides worth arguing over. A starter deck is ready below: tap any line to make it yours.
        </p>
        <div className="wyr-add-row">
          <input
            className="wyr-add-input"
            ref={draftARef}
            placeholder="Would you rather…"
            aria-label="New question, side A"
            value={draftA}
            onChange={(e) => setDraftA(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && draftBRef.current?.focus()}
            disabled={isFull}
          />
          <span className="wyr-or-chip">or</span>
          <input
            className="wyr-add-input"
            ref={draftBRef}
            placeholder="…this instead?"
            aria-label="New question, side B"
            value={draftB}
            onChange={(e) => setDraftB(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && commitDraft()}
            disabled={isFull}
          />
        </div>
        <div className="customize-card-actions">
          <button type="button" className="btn btn-primary" onClick={commitDraft} disabled={!canAdd}>
            Add question
          </button>
          <button type="button" className="btn btn-sky" onClick={onShuffle} disabled={questions.length < 2}>
            Shuffle deck
          </button>
          <button type="button" className="wyr-restore-btn" onClick={onRestore}>
            Use the starter deck
          </button>
          <button type="button" className="wyr-clear-btn" onClick={onClear} disabled={questions.length === 0}>
            Clear deck
          </button>
          {isFull && <span className="customize-notice">The deck holds {MAX_QUESTIONS}. Remove one to add another.</span>}
        </div>
      </div>

      <div className="wyr-question-list">
        {questions.map((q, i) => (
          <div className="wyr-question-row" key={q.id}>
            <span className="wyr-q-num">{i + 1}</span>
            <input
              className="wyr-q-input"
              value={q.a}
              onChange={(e) => onUpdate(q.id, 'a', e.target.value)}
              aria-label={`Question ${i + 1} side A`}
            />
            <span className="wyr-or-chip">or</span>
            <input
              className="wyr-q-input"
              value={q.b}
              onChange={(e) => onUpdate(q.id, 'b', e.target.value)}
              aria-label={`Question ${i + 1} side B`}
            />
            <button type="button" className="participant-remove" onClick={() => onRemove(q.id)} aria-label={`Remove question ${i + 1}`}>
              ×
            </button>
          </div>
        ))}
        {questions.length === 0 && (
          <p className="participant-empty">The deck is empty. Add a question above or restore the starter deck.</p>
        )}
      </div>

      <div className="customize-card">
        <div className="customize-card-head">
          <h3>How the room picks a side</h3>
        </div>
        <p className="customize-card-hint">
          Each card shows its action in the corner. Tap a pair, or write your own.
        </p>
        <div className="wyr-add-row">
          <input
            className="wyr-add-input wyr-side-input"
            value={sideLabels.a}
            maxLength={MAX_SIDE_LABEL_LENGTH}
            placeholder="A"
            onChange={(e) => onSideLabelsChange({ ...sideLabels, a: e.target.value })}
            aria-label="Action for side A"
          />
          <span className="wyr-or-chip">or</span>
          <input
            className="wyr-add-input wyr-side-input"
            value={sideLabels.b}
            maxLength={MAX_SIDE_LABEL_LENGTH}
            placeholder="B"
            onChange={(e) => onSideLabelsChange({ ...sideLabels, b: e.target.value })}
            aria-label="Action for side B"
          />
        </div>
        <div className="wyr-side-presets">
          {SIDE_LABEL_PRESETS.map((preset) => {
            const active = preset.a === sideLabels.a && preset.b === sideLabels.b
            return (
              <button
                type="button"
                key={`${preset.a}/${preset.b}`}
                className={`wyr-side-preset ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => onSideLabelsChange(preset)}
              >
                {preset.a} / {preset.b}
              </button>
            )
          })}
        </div>
      </div>
    </CustomizeLayout>
  )
}
