import { useCallback, useState } from 'react'
import { roomNow, useHostRoom, usePublishToRoom } from '../../rooms/hostRoom'
import { answerFor } from '../../rooms/views'
import UndoToast from '../shared/UndoToast'
import { useUndo } from '../shared/useUndo'
import GameShell from '../shared/GameShell'
import type { HowToPlayContent } from '../shared/HowToPlay'
import { deleteImage } from '../../lib/apiClient'
import { useSessionState } from '../shared/sessionStore'
import { useCloudSync } from '../shared/useCloudSync'
import type { ColorThemeId, GameTabDefinition } from '../shared/types'
import JpdCustomizeTab from './JpdCustomizeTab'
import JpdArenaTab from './JpdArenaTab'
import {
  DEFAULT_JPD_TIMER,
  DEFAULT_TEAM_NAMES,
  MAX_TEAMS,
  buildStarterBoard,
  createBlankCategory,
  createBlankClue,
  createTeam,
  type JpdCategory,
  type JpdClue,
  type JpdTeam,
  type JpdTimerSeconds,
} from './types'

/**
 * Guests' pictures are data: URLs, far too large for the 64 KB settings row. If
 * a guest signs in mid-setup, their board saves without those pictures rather
 * than failing to save at all.
 */
function withoutLocalPictures(board: JpdCategory[]): JpdCategory[] {
  return board.map((cat) => ({
    ...cat,
    clues: cat.clues.map((clue) => (clue.image?.startsWith('data:') ? { ...clue, image: undefined } : clue)),
  }))
}

/** Deletes the stored pictures of clues that are about to leave the board. */
function releasePictures(clues: JpdClue[]): void {
  for (const clue of clues) if (clue.image) deleteImage(clue.image)
}

interface JeopardyRow {
  board: JpdCategory[]
  teams: JpdTeam[]
  // Optional because rows saved before the answer timer existed lack it.
  timer_seconds?: JpdTimerSeconds
  theme_id: ColorThemeId
}

// Phones learn about a question up to a couple of seconds apart, so every buzzer
// waits for the same moment instead of favoring whoever heard first.
const BUZZER_DELAY_MS = 3000

/** The question on the big screen, as the arena reports it. */
export interface OpenClue {
  category: string
  clue: JpdClue
  revealed: boolean
}

// Two tabs per game module: set up in Customize Game, play in Play Arena (default).
const TABS: GameTabDefinition[] = [
  { id: 'customize', label: 'Customize Game' },
  { id: 'arena', label: 'Play Arena' },
]

// Opened from the "i" at the right of the game header.
const HOW_TO_PLAY: HowToPlayContent = {
  steps: [
    <>In <b>Customize Game</b>, set the board size, then write one category at a time. Each tab tells you when it’s <b>Ready</b>.</>,
    <>Add a picture to any question for a guess-the-brand round.</>,
    <>Name your teams, set the <b>Answer timer</b>, and tap <b>Go to Play Arena</b>.</>,
    <>Teams take turns picking a category and a point value. Tap that tile and read the question aloud.</>,
    <>The clock starts the moment the question appears. Answer before it flashes red! ⏱️</>,
    <>If the team misses, another team gets a chance to steal! Tap <b>↺</b> on the clock to give them fresh time.</>,
    <>Tap <b>Reveal Answer</b>, then tap the team that nailed it to give them the points.</>,
    <>Play every tile on the board. The team with the most points wins the crown! 👑</>,
  ],
  room: [
    <>Players pick their team, and their phone becomes a buzzer.</>,
    <>Open a tile and every buzzer unlocks together three seconds later, so everyone gets a fair shot.</>,
    <>The big screen lists buzzes in order. First one answers, and the next in line gets the steal.</>,
  ],
  cheer: 'Teams ready? Lights up! Time to bring your A\u00a0game!\u00a0🔥🏆',
}

interface JeopardyGameProps {
  onExit: () => void
}

/**
 * Jeopardy — team trivia on a projected 4×4 board. The host opens a cell, reads
 * the question, reveals the answer, and awards the points; clearing the board
 * crowns the highest-scoring team.
 */
export default function JeopardyGame({ onExit }: JeopardyGameProps) {
  const [activeTab, setActiveTab] = useState<string>('arena')
  // Session-persisted: survives navigating away and back, resets on page refresh.
  const [board, setBoard] = useSessionState<JpdCategory[]>('jpd:board', buildStarterBoard)
  const [teams, setTeams] = useSessionState<JpdTeam[]>('jpd:teams', () => DEFAULT_TEAM_NAMES.map(createTeam))
  const [usedClueIds, setUsedClueIds] = useSessionState<Set<string>>('jpd:used', () => new Set())
  const [themeId, setThemeId] = useSessionState<ColorThemeId>('jpd:theme', () => 'colorful')
  const [timerSeconds, setTimerSeconds] = useSessionState<JpdTimerSeconds>('jpd:timer', () => DEFAULT_JPD_TIMER)

  // Signed-in hosts: load a saved board/teams on open, autosave changes after.
  useCloudSync<JeopardyRow>(
    'jeopardy',
    { board: withoutLocalPictures(board), teams, timer_seconds: timerSeconds, theme_id: themeId },
    (row) => {
      setBoard(row.board)
      setTeams(row.teams)
      setTimerSeconds(row.timer_seconds ?? DEFAULT_JPD_TIMER)
      setThemeId(row.theme_id)
      setUsedClueIds(new Set())
    },
  )

  const room = useHostRoom()
  const [open, setOpen] = useState<(OpenClue & { round: string; armAt: number }) | null>(null)

  const handleClueChange = useCallback((next: OpenClue | null) => {
    setOpen((current) => {
      if (!next) return null
      // Revealing the answer keeps the round; opening a tile starts a new one.
      if (current && next.revealed) return { ...current, ...next }
      return { ...next, round: `${next.clue.id}:${Date.now()}`, armAt: roomNow() + BUZZER_DELAY_MS }
    })
  }, [])

  const buzzes = room.players
    .filter((p) => open && answerFor<boolean>(p, open.round) === true)
    .sort((a, b) => (a.answeredAt ?? 0) - (b.answeredAt ?? 0))
    .map((p) => ({ name: p.name, team: teams.find((t) => t.id === p.profile?.team) ?? null }))

  usePublishToRoom({
    game: 'jeopardy',
    teams,
    clue: open && {
      round: open.round,
      category: open.category,
      points: open.clue.points,
      question: open.clue.question,
      hasPicture: Boolean(open.clue.image),
      armAt: open.armAt,
      answer: open.revealed ? open.clue.answer : null,
    },
  })

  const undo = useUndo()
  /**
   * Call before replacing the board: offers to put it back as it is now. The
   * pictures leaving it are deleted only once that offer has passed.
   */
  const offerBoardBack = (message: string, leaving: JpdClue[]) =>
    undo.offer({
      message,
      undo: () => {
        setBoard(board)
        setUsedClueIds(usedClueIds)
      },
      commit: () => releasePictures(leaving),
    })

  const setCategoryName = (categoryId: string, name: string) => {
    setBoard((current) => current.map((c) => (c.id === categoryId ? { ...c, name } : c)))
  }

  const setClueText = (categoryId: string, clueId: string, field: 'question' | 'answer', text: string) => {
    setBoard((current) =>
      current.map((c) =>
        c.id === categoryId
          ? { ...c, clues: c.clues.map((clue) => (clue.id === clueId ? { ...clue, [field]: text } : clue)) }
          : c,
      ),
    )
  }

  const setClueImage = (categoryId: string, clueId: string, image: string | undefined) => {
    setBoard((current) =>
      current.map((c) =>
        c.id === categoryId ? { ...c, clues: c.clues.map((clue) => (clue.id === clueId ? { ...clue, image } : clue)) } : c,
      ),
    )
  }

  const restoreBoard = () => {
    offerBoardBack('Starter board is in.', board.flatMap((cat) => cat.clues))
    setBoard(buildStarterBoard())
    setUsedClueIds(new Set())
  }

  // Blank every cell but keep the current board dimensions, so hosts can write
  // their own board from scratch without resizing first.
  const clearBoard = () => {
    offerBoardBack('Board cleared.', board.flatMap((cat) => cat.clues))
    setBoard((current) => current.map((cat, i) => createBlankCategory(`Category ${i + 1}`, cat.clues.length)))
    setUsedClueIds(new Set())
  }

  // Board sizing: shrinking truncates from the end, growing appends blank editable
  // slots. Category count and questions-per-category are derived from the board
  // itself, so the settings dropdowns always reflect reality (e.g. after a restore).
  const rowCount = board[0]?.clues.length ?? 0

  const setCategoryCount = (count: number) => {
    if (count < board.length) offerBoardBack(`Board trimmed to ${count} categories.`, board.slice(count).flatMap((cat) => cat.clues))
    setBoard((current) => {
      if (count === current.length) return current
      if (count < current.length) return current.slice(0, count)
      const rows = current[0]?.clues.length ?? 4
      const added = Array.from({ length: count - current.length }, (_, i) =>
        createBlankCategory(`Category ${current.length + i + 1}`, rows),
      )
      return [...current, ...added]
    })
  }

  const setRowCount = (count: number) => {
    if (count < rowCount) offerBoardBack(`Trimmed to ${count} questions each.`, board.flatMap((cat) => cat.clues.slice(count)))
    setBoard((current) =>
      current.map((cat) => {
        if (count === cat.clues.length) return cat
        if (count < cat.clues.length) return { ...cat, clues: cat.clues.slice(0, count) }
        const added = Array.from({ length: count - cat.clues.length }, (_, i) => createBlankClue(cat.clues.length + i))
        return { ...cat, clues: [...cat.clues, ...added] }
      }),
    )
  }

  const addTeam = () => {
    setTeams((current) => (current.length >= MAX_TEAMS ? current : [...current, createTeam(`Team ${current.length + 1}`)]))
  }

  const setTeamName = (teamId: string, name: string) => {
    setTeams((current) => current.map((t) => (t.id === teamId ? { ...t, name } : t)))
  }

  const removeTeam = (teamId: string) => {
    setTeams((current) => (current.length <= 1 ? current : current.filter((t) => t.id !== teamId)))
  }

  const markUsed = (clueId: string) => {
    setUsedClueIds((current) => new Set(current).add(clueId))
  }

  const awardPoints = (teamId: string, points: number, clueId: string) => {
    setTeams((current) => current.map((t) => (t.id === teamId ? { ...t, score: t.score + points } : t)))
    markUsed(clueId)
  }

  const restartGame = () => {
    setUsedClueIds(new Set())
    setTeams((current) => current.map((t) => ({ ...t, score: 0 })))
  }

  return (
    <GameShell
      gameId="jeopardy"
      title="Jeopardy"
      tagline="Trivia showdown, your categories"
      tabs={TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
      onBack={onExit}
      howToPlay={HOW_TO_PLAY}
    >
      {activeTab === 'customize' && (
        <JpdCustomizeTab
          board={board}
          rowCount={rowCount}
          onCategoryCountChange={setCategoryCount}
          onRowCountChange={setRowCount}
          onCategoryName={setCategoryName}
          onClueText={setClueText}
          onClueImage={setClueImage}
          onRestoreBoard={restoreBoard}
          onClearBoard={clearBoard}
          teams={teams}
          onAddTeam={addTeam}
          onTeamName={setTeamName}
          onRemoveTeam={removeTeam}
          timerSeconds={timerSeconds}
          onTimerSecondsChange={setTimerSeconds}
          themeId={themeId}
          onThemeChange={setThemeId}
          onPlay={() => setActiveTab('arena')}
        />
      )}
      {activeTab === 'arena' && (
        <JpdArenaTab
          board={board}
          usedClueIds={usedClueIds}
          teams={teams}
          themeId={themeId}
          timerSeconds={timerSeconds}
          buzzes={room.code ? buzzes : null}
          onClueChange={handleClueChange}
          onAward={awardPoints}
          onNoAnswer={markUsed}
          onRestart={restartGame}
        />
      )}
      <UndoToast undo={undo} />
    </GameShell>
  )
}
