import { PlayerAvatar } from '../../components/Mascot'
import { useEffect, useRef, useState } from 'react'
import ConfettiBurst from '../shared/ConfettiBurst'
import { COLOR_THEMES, wedgeTextColor } from '../shared/themes'
import type { ColorThemeId } from '../shared/types'
import { soundManager } from '../shared/sound'
import type { OpenClue } from './JeopardyGame'
import type { JpdCategory, JpdClue, JpdTeam, JpdTimerSeconds } from './types'

interface ActiveClue {
  category: JpdCategory
  clue: JpdClue
}

interface JpdArenaTabProps {
  board: JpdCategory[]
  usedClueIds: Set<string>
  teams: JpdTeam[]
  themeId: ColorThemeId
  /** Seconds on the answer clock; 0 (unli time) leaves the question untimed. */
  timerSeconds: JpdTimerSeconds
  /** Who buzzed on the open question, first to last; null while no Brkout Room is open. */
  buzzes: { name: string; team: JpdTeam | null }[] | null
  onClueChange: (clue: OpenClue | null) => void
  onAward: (teamId: string, points: number, clueId: string) => void
  onNoAnswer: (clueId: string) => void
  onRestart: () => void
}

function formatClock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

/** Clock face drawn in currentColor, so it follows the timer pill from ink to white. */
function ClockIcon() {
  return (
    <svg className="jpd-timer-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <path d="M12 7v5l3.5 2" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * Tab 2 — Play Arena. The projected quiz board: scoreboard on top, the 4×4 grid
 * below. Tapping a cell opens the clue overlay and starts the answer clock; the
 * host reveals the answer and awards the points. When the board is cleared, the leading team gets the big
 * confetti moment.
 */
export default function JpdArenaTab({ board, usedClueIds, teams, themeId, timerSeconds, buzzes, onClueChange, onAward, onNoAnswer, onRestart }: JpdArenaTabProps) {
  const [active, setActive] = useState<ActiveClue | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [remaining, setRemaining] = useState<number>(timerSeconds)
  const [burstKey, setBurstKey] = useState(0)
  const [celebrating, setCelebrating] = useState(false)

  const theme = COLOR_THEMES[themeId]
  const totalClues = board.reduce((sum, cat) => sum + cat.clues.length, 0)
  // Count only clues currently on the board — resizing it smaller can leave stale
  // ids in usedClueIds, which must not fake a completed board.
  const usedCount = board.reduce((sum, cat) => sum + cat.clues.filter((c) => usedClueIds.has(c.id)).length, 0)
  const complete = totalClues > 0 && usedCount >= totalClues

  const topScore = Math.max(...teams.map((t) => t.score), 0)
  const champions = teams.filter((t) => t.score === topScore && topScore > 0)

  const timed = timerSeconds > 0
  const timesUp = timed && remaining <= 0

  useEffect(() => {
    onClueChange(active && { category: active.category.name, clue: active.clue, revealed })
  }, [active, revealed, onClueChange])
  // Leaving the arena closes the question on every phone.
  useEffect(() => () => onClueChange(null), [onClueChange])

  // A knock on the table for the first buzz.
  const buzzed = Boolean(buzzes?.length)
  useEffect(() => {
    if (buzzed) soundManager.playDrawPop()
  }, [buzzed])

  // The answer clock runs from the moment a question opens until the answer is
  // revealed, which freezes it so the host can award points in peace.
  useEffect(() => {
    if (!active || revealed || !timed) return
    if (remaining <= 0) {
      soundManager.playBuzzer()
      return
    }
    const t = window.setTimeout(() => setRemaining((r) => r - 1), 1000)
    return () => window.clearTimeout(t)
  }, [active, revealed, timed, remaining])

  // Fire the fanfare + confetti exactly once when the last clue gets used.
  const celebratedRef = useRef(false)
  useEffect(() => {
    if (complete && !celebratedRef.current) {
      celebratedRef.current = true
      soundManager.playWinnerFanfare()
      setCelebrating(true)
      setBurstKey((k) => k + 1)
    }
    if (!complete) celebratedRef.current = false
  }, [complete])

  const openClue = (category: JpdCategory, clue: JpdClue) => {
    if (usedClueIds.has(clue.id)) return
    // The buzzer fires seconds later, outside any tap, and browsers only let audio
    // start during one. Waking the audio here, on the tile tap, lets it sound.
    soundManager.unlock()
    setActive({ category, clue })
    setRevealed(false)
    setRemaining(timerSeconds)
  }

  const closeOverlay = () => {
    setActive(null)
    setRevealed(false)
  }

  const handleReveal = () => {
    setRevealed(true)
    soundManager.playDrawPop()
  }

  const handleAward = (teamId: string) => {
    if (!active) return
    soundManager.playWinnerFanfare()
    onAward(teamId, active.clue.points, active.clue.id)
    closeOverlay()
  }

  const handleNoAnswer = () => {
    if (!active) return
    onNoAnswer(active.clue.id)
    closeOverlay()
  }

  return (
    <div className="jpd-arena">
      <div className="jpd-scoreboard">
        {teams.map((t) => {
          const leading = t.score === topScore && topScore > 0
          return (
            <div className={`jpd-score-chip ${leading ? 'leading' : ''}`} key={t.id}>
              <PlayerAvatar name={t.name} mouth={leading ? 'laugh' : 'smile'} />
              <span className="jpd-score-name">
                {leading && '👑 '}
                {t.name}
              </span>
              <span className="jpd-score-points">{t.score}</span>
            </div>
          )
        })}
        <button type="button" className="winners-reset" onClick={() => { setCelebrating(false); onRestart() }}>
          <span className="reset-icon" aria-hidden="true">↺</span> Restart Game
        </button>
      </div>

      {complete && (
        <div className="jpd-winner-banner">
          🎉 {champions.length > 1 ? `It's a tie: ${champions.map((c) => c.name).join(' & ')}!` : champions.length === 1 ? `${champions[0].name} wins the board!` : 'Board cleared!'} 🎉
          {celebrating && <ConfettiBurst key={burstKey} theme={themeId} pieceCount={64} onDone={() => setCelebrating(false)} />}
        </div>
      )}

      {/* minmax floor keeps cells finger-sized on phones; the board scrolls sideways instead of crushing. */}
      <div className="jpd-board" style={{ gridTemplateColumns: `repeat(${board.length}, minmax(90px, 1fr))` }}>
        {board.map((cat) => (
          <div className="jpd-board-header" key={cat.id}>
            {cat.name}
          </div>
        ))}
        {board[0]?.clues.map((_, rowIndex) =>
          board.map((cat, colIndex) => {
            const clue = cat.clues[rowIndex]
            const used = usedClueIds.has(clue.id)
            const color = theme.colors[colIndex % theme.colors.length]
            return (
              <button
                type="button"
                key={clue.id}
                className={`jpd-cell ${used ? 'used' : ''}`}
                style={used ? undefined : { background: color, color: wedgeTextColor(theme, color) }}
                onClick={() => openClue(cat, clue)}
                disabled={used}
              >
                {used ? '✓' : clue.points}
              </button>
            )
          }),
        )}
      </div>

      {active && (
        <div className="jpd-overlay" role="dialog" aria-modal="true" aria-label={`${active.category.name} for ${active.clue.points}`}>
          <div className={`jpd-overlay-card ${timed ? 'timed' : ''}`}>
            {timed && (
              <div className={`jpd-timer ${timesUp ? 'done' : ''} ${timesUp && !revealed ? 'flashing' : ''}`} role="timer">
                <ClockIcon />
                <span className="jpd-timer-clock">{timesUp ? "Time's up!" : formatClock(remaining)}</span>
                {/* A fresh clock for the team stealing the question. */}
                {!revealed && (
                  <button
                    type="button"
                    className="jpd-timer-restart"
                    onClick={() => setRemaining(timerSeconds)}
                    aria-label="Restart the clock"
                    title="Restart the clock"
                  >
                    ↺
                  </button>
                )}
              </div>
            )}
            <p className="jpd-overlay-head">
              {active.category.name} · {active.clue.points} points
            </p>
            <p className="jpd-overlay-question">{active.clue.question}</p>
            {active.clue.image && (
              <img className="jpd-overlay-image" src={active.clue.image} alt={`Picture for ${active.category.name} ${active.clue.points}`} />
            )}
            {revealed && <p className="jpd-overlay-answer">💡 {active.clue.answer}</p>}

            {buzzes && (
              <ol className="jpd-buzzes" aria-label="Buzzes, first to last" aria-live="polite">
                {buzzes.length === 0 && <li className="is-waiting">Buzzers are open</li>}
                {buzzes.slice(0, 5).map((b) => (
                  <li key={b.name}>
                    <PlayerAvatar name={b.name} mouth="wow" />
                    <span>{b.name}{b.team && <small>{b.team.name}</small>}</span>
                  </li>
                ))}
              </ol>
            )}

            {!revealed ? (
              <div className="jpd-overlay-actions">
                <button type="button" className="btn btn-primary" onClick={handleReveal}>
                  Reveal Answer
                </button>
                <button type="button" className="btn btn-yellow" onClick={closeOverlay}>
                  Cancel
                </button>
              </div>
            ) : (
              <div className="jpd-overlay-actions">
                <p className="jpd-overlay-prompt">Who got it right?</p>
                <div className="jpd-award-row">
                  {teams.map((t) => (
                    <button type="button" className="btn btn-sky jpd-award-btn" key={t.id} onClick={() => handleAward(t.id)}>
                      {t.name} +{active.clue.points}
                    </button>
                  ))}
                  <button type="button" className="btn btn-yellow" onClick={handleNoAnswer}>
                    No One Got It
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
