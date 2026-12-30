import { useHostRoom, usePublishToRoom } from '../../rooms/hostRoom'
import { answerFor, readStory, sameName, withRoomPlayers } from '../../rooms/views'
import { useState } from 'react'
import GameShell from '../shared/GameShell'
import type { HowToPlayContent } from '../shared/HowToPlay'
import { useParticipants } from '../shared/useParticipants'
import { useSessionState } from '../shared/sessionStore'
import { useCloudSync } from '../shared/useCloudSync'
import type { ColorThemeId, GameTabDefinition, Participant } from '../shared/types'
import TtlCustomizeTab from './TtlCustomizeTab'
import TtlArenaTab from './TtlArenaTab'
import { DEFAULT_TTL_TIMER, type TtlTimerSeconds, type TtlVerdict } from './types'

interface TwoTruthsRow {
  participants: Participant[]
  timer_seconds: TtlTimerSeconds
  theme_id: ColorThemeId
}

// Two tabs per game module: set up in Customize Game, play in Play Arena (default).
const TABS: GameTabDefinition[] = [
  { id: 'customize', label: 'Customize Game' },
  { id: 'arena', label: 'Play Arena' },
]

// Opened from the "i" at the right of the game header.
const HOW_TO_PLAY: HowToPlayContent = {
  steps: [
    <>In <b>Customize Game</b>, add everyone’s names, one per line. Each person gets one turn in the spotlight.</>,
    <>Add a <b>Guessing timer</b> if you like, then tap <b>Go to Play Arena</b>.</>,
    <>The spotlight shows whose turn it is. They share two truths and one lie about themselves, in any order.</>,
    <>The room talks it over and votes on the lie. Tap <b>Start Timer</b> if you set one.</>,
    <>Tap <b>They Fooled Us!</b> or <b>We Caught the Lie!</b>, then <b>Next Player →</b>.</>,
    <>Once everyone has had a turn, the <b>Bluff Masters</b> list crowns the sneakiest storytellers! 😱</>,
  ],
  room: [
    <>Everyone who joins gets a turn, and can write their three statements while they wait. The lie stays secret.</>,
    <>On their turn, the statements go up on the big screen and the room votes by phone.</>,
    <>Tap <b>Reveal the Lie</b> to show the votes. IceBrk calls it: fool at least half the voters and you’re a Bluff Master.</>,
  ],
  cheer: "Put on your best poker face and keep 'em guessing! 🃏😏",
}

interface TwoTruthsGameProps {
  onExit: () => void
}

/**
 * Two Truths & a Lie — spotlight icebreaker. Each player tells two truths and one
 * lie out loud; the room votes; the host records whether the storyteller fooled
 * everyone. Best bluffers get the glory at the end.
 */
export default function TwoTruthsGame({ onExit }: TwoTruthsGameProps) {
  const [activeTab, setActiveTab] = useState<string>('arena')
  // Session-persisted: survives navigating away and back, resets on page refresh.
  const roster = useParticipants('ttl:roster')
  const [turnIndex, setTurnIndex] = useSessionState('ttl:turnIndex', () => 0)
  const [results, setResults] = useSessionState<Record<string, TtlVerdict>>('ttl:results', () => ({}))
  // Tells replays apart, so votes from the last game stay there.
  const [run, setRun] = useSessionState('ttl:run', () => 1)
  const [timerSeconds, setTimerSeconds] = useSessionState<TtlTimerSeconds>('ttl:timer', () => DEFAULT_TTL_TIMER)
  const [themeId, setThemeId] = useSessionState<ColorThemeId>('ttl:theme', () => 'colorful')

  // Signed-in hosts: load a saved roster/settings on open, autosave changes after.
  useCloudSync<TwoTruthsRow>(
    'two-truths-and-a-lie',
    { participants: roster.participants, timer_seconds: timerSeconds, theme_id: themeId },
    (row) => {
      roster.setText(row.participants.map((p) => p.name).join('\n'))
      setTimerSeconds(row.timer_seconds)
      setThemeId(row.theme_id)
      setResults({})
      setTurnIndex(0)
    },
  )

  const room = useHostRoom()
  const players = withRoomPlayers(roster.participants, room.players)
  // Roster edits can shrink the list mid-game — clamp instead of storing a stale index.
  const safeIndex = players.length > 0 ? Math.min(turnIndex, players.length - 1) : 0

  const teller = players[safeIndex] ?? null
  const verdict = teller ? (results[teller.id] ?? null) : null
  const round = `${run}:${teller?.id ?? ''}`
  const tellerPhone = room.players.find((p) => teller && sameName(p.name, teller.name))
  const story = readStory(tellerPhone?.profile ?? null)
  // votes[i] holds the names who think statement i is the lie.
  const votes = [0, 1, 2].map((i) =>
    room.players.filter((p) => p !== tellerPhone && teller && answerFor<number>(p, round) === i).map((p) => p.name),
  )

  usePublishToRoom({
    game: 'two-truths-and-a-lie',
    round,
    teller: teller?.name ?? null,
    statements: story?.statements ?? null,
    lie: verdict && story ? story.lie : null,
    verdict,
  })

  const recordVerdict = (playerId: string, verdict: TtlVerdict) => {
    setResults((current) => ({ ...current, [playerId]: verdict }))
  }

  // Advance to the next player still waiting for a turn, scanning forward first so
  // the queue plays top to bottom even if someone was skipped or added late.
  const nextTurn = () => {
    const after = players.findIndex((p, i) => i > safeIndex && !results[p.id])
    if (after !== -1) {
      setTurnIndex(after)
      return
    }
    const anywhere = players.findIndex((p) => !results[p.id])
    if (anywhere !== -1) setTurnIndex(anywhere)
  }

  const playAgain = () => {
    setRun((n) => n + 1)
    setResults({})
    setTurnIndex(0)
  }

  return (
    <GameShell
      gameId="two-truths-and-a-lie"
      title="Two Truths & a Lie"
      tagline="Guess what's real"
      tabs={TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
      onBack={onExit}
      howToPlay={HOW_TO_PLAY}
    >
      {activeTab === 'customize' && (
        <TtlCustomizeTab
          roster={roster}
          playerCount={players.length}
          timerSeconds={timerSeconds}
          onTimerSecondsChange={setTimerSeconds}
          themeId={themeId}
          onThemeChange={setThemeId}
          onPlay={() => setActiveTab('arena')}
        />
      )}
      {activeTab === 'arena' && (
        <TtlArenaTab
          players={players}
          results={results}
          currentIndex={safeIndex}
          themeId={themeId}
          timerSeconds={timerSeconds}
          story={story}
          votes={room.code ? votes : null}
          onVerdict={recordVerdict}
          onNext={nextTurn}
          onPlayAgain={playAgain}
        />
      )}
    </GameShell>
  )
}
