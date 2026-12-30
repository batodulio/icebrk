import { useState } from 'react'
import CustomizeLayout from '../shared/CustomizeLayout'
import OptionPicker from '../shared/OptionPicker'
import ThemePicker from '../shared/ThemePicker'
import JpdCluePicture from './JpdCluePicture'
import type { ColorThemeId } from '../shared/types'
import {
  CATEGORY_COUNT_OPTIONS,
  JPD_TIMER_OPTIONS,
  MAX_TEAMS,
  ROW_COUNT_OPTIONS,
  type JpdCategory,
  type JpdTeam,
  type JpdTimerSeconds,
} from './types'

interface JpdCustomizeTabProps {
  board: JpdCategory[]
  rowCount: number
  onCategoryCountChange: (count: number) => void
  onRowCountChange: (count: number) => void
  onCategoryName: (categoryId: string, name: string) => void
  onClueText: (categoryId: string, clueId: string, field: 'question' | 'answer', text: string) => void
  onClueImage: (categoryId: string, clueId: string, image: string | undefined) => void
  onRestoreBoard: () => void
  onClearBoard: () => void
  teams: JpdTeam[]
  onAddTeam: () => void
  onTeamName: (teamId: string, name: string) => void
  onRemoveTeam: (teamId: string) => void
  timerSeconds: JpdTimerSeconds
  onTimerSecondsChange: (value: JpdTimerSeconds) => void
  themeId: ColorThemeId
  onThemeChange: (value: ColorThemeId) => void
  onPlay: () => void
}

const isReady = (clue: JpdCategory['clues'][number]) => Boolean((clue.question.trim() || clue.image) && clue.answer.trim())


/**
 * Tab 1 — Customize Game: write the board one category at a time, name the
 * competing teams, and set the board size, clock, and look.
 */
export default function JpdCustomizeTab({
  board,
  rowCount,
  onCategoryCountChange,
  onRowCountChange,
  onCategoryName,
  onClueText,
  onClueImage,
  onRestoreBoard,
  onClearBoard,
  teams,
  onAddTeam,
  onTeamName,
  onRemoveTeam,
  timerSeconds,
  onTimerSecondsChange,
  themeId,
  onThemeChange,
  onPlay,
}: JpdCustomizeTabProps) {
  const [openId, setOpenId] = useState(board[0]?.id)
  const openIndex = Math.max(board.findIndex((c) => c.id === openId), 0)
  const cat = board[openIndex]
  const clues = board.flatMap((c) => c.clues)
  const readyCount = clues.filter(isReady).length

  return (
    <CustomizeLayout
      ready={readyCount > 0}
      summary={readyCount === clues.length ? `All ${clues.length} questions ready` : `${readyCount} of ${clues.length} questions ready`}
      onPlay={onPlay}
      settings={
        <>
          <OptionPicker
            label="Categories" value={board.length} onChange={onCategoryCountChange}
            options={CATEGORY_COUNT_OPTIONS.map((n) => ({ value: n, label: String(n) }))}
          />
          <OptionPicker
            label="Questions in each" value={rowCount} onChange={onRowCountChange}
            options={ROW_COUNT_OPTIONS.map((n) => ({ value: n, label: String(n) }))}
          />
          <OptionPicker
            label="Answer timer" value={timerSeconds} onChange={onTimerSecondsChange}
            options={JPD_TIMER_OPTIONS.map((s) => ({ value: s, label: s === 0 ? 'Unli time' : `${s} sec` }))}
          />
          <ThemePicker value={themeId} onChange={onThemeChange} />
        </>
      }
    >
      <div className="customize-card">
        <div className="customize-card-head">
          <h3>Board questions</h3>
          <div className="customize-head-actions">
            <button type="button" className="wyr-restore-btn" onClick={onRestoreBoard}>
              Use the starter board
            </button>
            <button type="button" className="wyr-clear-btn" onClick={onClearBoard}>
              Clear board
            </button>
          </div>
        </div>
        <p className="customize-card-hint">Pick a category, then write its questions. Answers stay hidden until you reveal them in the arena.</p>

        <div className="jpd-category-tabs" role="group" aria-label="Categories">
          {board.map((c, i) => {
            const done = c.clues.filter(isReady).length
            return (
              <button type="button" key={c.id} aria-pressed={i === openIndex} onClick={() => setOpenId(c.id)}>
                {c.name.trim() || `Category ${i + 1}`}
                <small>{done === c.clues.length ? 'Ready' : `${done} of ${c.clues.length}`}</small>
              </button>
            )
          })}
        </div>

        {cat && (
          <div className="jpd-category-card" key={cat.id}>
            <input
              className="jpd-category-name"
              value={cat.name}
              onChange={(e) => onCategoryName(cat.id, e.target.value)}
              aria-label="Category name"
              placeholder={`Category ${openIndex + 1}`}
            />
            {cat.clues.map((clue) => (
              <div className="jpd-clue-row" key={clue.id}>
                <span className="jpd-clue-points">{clue.points}</span>
                <div className="jpd-clue-fields">
                  <textarea
                    className="jpd-clue-input"
                    rows={2}
                    value={clue.question}
                    onChange={(e) => onClueText(cat.id, clue.id, 'question', e.target.value)}
                    aria-label={`${cat.name} ${clue.points} question`}
                    placeholder="Question"
                  />
                  <input
                    className="jpd-clue-input jpd-clue-answer"
                    value={clue.answer}
                    onChange={(e) => onClueText(cat.id, clue.id, 'answer', e.target.value)}
                    aria-label={`${cat.name} ${clue.points} answer`}
                    placeholder="Answer"
                  />
                  <JpdCluePicture
                    image={clue.image}
                    clueLabel={`${cat.name} ${clue.points}`}
                    onChange={(image) => onClueImage(cat.id, clue.id, image)}
                  />
                </div>
              </div>
            ))}
            {openIndex < board.length - 1 && (
              <button type="button" className="btn btn-sky jpd-next-category" onClick={() => setOpenId(board[openIndex + 1].id)}>
                Next: {board[openIndex + 1].name.trim() || `Category ${openIndex + 2}`}
              </button>
            )}
          </div>
        )}
      </div>

      <div className="customize-card">
        <div className="customize-card-head">
          <h3>Teams</h3>
          <span className="participant-count-badge">
            {teams.length} / {MAX_TEAMS}
          </span>
        </div>
        <p className="customize-card-hint">Name the teams battling on the board. Players in a Brkout Room pick theirs from this list.</p>
        <div className="participant-grid">
          {teams.map((t) => (
            <div className="participant-card" key={t.id}>
              <input
                className="participant-name-input"
                value={t.name}
                onChange={(e) => onTeamName(t.id, e.target.value)}
                aria-label="Team name"
              />
              <button
                type="button"
                className="participant-remove"
                onClick={() => onRemoveTeam(t.id)}
                aria-label={`Remove ${t.name}`}
                disabled={teams.length <= 1}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="customize-card-actions">
          <button type="button" className="btn btn-primary" onClick={onAddTeam} disabled={teams.length >= MAX_TEAMS}>
            Add team
          </button>
        </div>
      </div>
    </CustomizeLayout>
  )
}
