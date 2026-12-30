import { useRef, useState } from 'react'
import { useHostRoom, usePublishToRoom } from '../../rooms/hostRoom'
import { withRoomPlayers } from '../../rooms/views'
import GameShell from '../shared/GameShell'
import type { HowToPlayContent } from '../shared/HowToPlay'
import { useParticipants } from '../shared/useParticipants'
import { useSessionState } from '../shared/sessionStore'
import { useCloudSync } from '../shared/useCloudSync'
import type { GameTabDefinition } from '../shared/types'
import type { ColorThemeId, Participant, Winner } from '../shared/types'
import CustomizeGameTab from './CustomizeGameTab'
import PlayArenaTab from './PlayArenaTab'
import { DEFAULT_SPIN_SECONDS, type SpinSeconds } from './types'

interface RouletteRow {
  participants: Participant[]
  spin_seconds: SpinSeconds
  theme_id: ColorThemeId
}

// Two tabs per game: everything you set up lives in Customize Game, everything you
// play lives in Play Arena (the default — players land ready to spin).
const TABS: GameTabDefinition[] = [
  { id: 'customize', label: 'Customize Game' },
  { id: 'arena', label: 'Play Arena' },
]

// Opened from the "i" at the right of the game header.
const HOW_TO_PLAY: HowToPlayContent = {
  steps: [
    <>In <b>Customize Game</b>, type or paste everyone’s names, one per line.</>,
    <>Pick a <b>Spin time</b> and a color theme, then tap <b>Go to Play Arena</b>.</>,
    <>Put the wheel on the big screen and tap <b>Spin the Wheel</b>. Count down together as it slows!</>,
    <>Cheer for the winner, then tap <b>Spin Again</b>. Winners move to the winners list, so every spin finds someone new.</>,
    <>Winner stepped away? Tap <b>Withdraw</b> to put them back on the wheel.</>,
    <>Tap <b>Reset</b> on the winners list to bring everyone back for another round.</>,
  ],
  room: [
    <>Everyone who joins lands on the wheel by themselves, right beside any names you typed.</>,
    <>Phones show the spin, and the winner’s phone lights up with the good news.</>,
  ],
  cheer: 'Drumroll, please… may the luckiest name win! 🥁🍀',
}

interface RouletteGameProps {
  onExit: () => void
}

/**
 * Roulette — the platform's first fully playable game module. Composes shared
 * infrastructure (GameShell layout, participant model, theming, sound, confetti)
 * that later games (Would You Rather, Jeopardy) should reuse rather than
 * reimplement.
 */
export default function RouletteGame({ onExit }: RouletteGameProps) {
  const [activeTab, setActiveTab] = useState<string>('arena')
  // Roster, settings, and winners live in the session store: they survive leaving
  // the game and coming back, and only reset on a full page refresh.
  const roster = useParticipants('roulette:roster')
  const [spinSeconds, setSpinSeconds] = useSessionState<SpinSeconds>('roulette:spinSeconds', () => DEFAULT_SPIN_SECONDS)
  const [themeId, setThemeId] = useSessionState<ColorThemeId>('roulette:theme', () => 'colorful')
  const [spinning, setSpinning] = useState(false)
  const [winners, setWinners] = useSessionState<Winner[]>('roulette:winners', () => [])

  // Signed-in hosts: load a saved roster/settings on open, autosave changes after.
  useCloudSync<RouletteRow>(
    'roulette',
    { participants: roster.participants, spin_seconds: spinSeconds, theme_id: themeId },
    (row) => {
      roster.setText(row.participants.map((p) => p.name).join('\n'))
      setSpinSeconds(row.spin_seconds)
      setThemeId(row.theme_id)
    },
  )

  // Typed names plus everyone in the Brkout Room. Held still while the wheel turns:
  // a late joiner would shift the wedges under the pointer, so they land after the spin.
  const room = useHostRoom()
  const heldRef = useRef<Participant[]>([])
  if (!spinning) heldRef.current = withRoomPlayers(roster.participants, room.players)
  const everyone = heldRef.current

  // Winners come off the wheel: once someone wins they can't win again. The full
  // roster stays intact (Customize Game keeps everyone), so resetting the winners
  // list puts everybody back in play.
  const wonParticipantIds = new Set(winners.map((w) => w.participantId))
  const eligibleParticipants = everyone.filter((p) => !wonParticipantIds.has(p.id))

  const activeWinnerId = winners.length > 0 ? winners[winners.length - 1].participantId : null

  usePublishToRoom({
    game: 'roulette',
    count: everyone.length,
    spinning,
    winner: winners.at(-1)?.name ?? null,
    winners: winners.map((w) => w.name),
  })

  const handleSpinComplete = (winner: Participant) => {
    setSpinning(false)
    setWinners((current) => [...current, { id: crypto.randomUUID(), participantId: winner.id, name: winner.name, place: current.length + 1 }])
  }

  // "Withdraw" on the wheel's winner overlay: undo the most recent win, which puts
  // that participant back into the eligible pool (it's derived from winners).
  const handleWithdrawLastWinner = () => setWinners((current) => current.slice(0, -1))

  const handleResetWinners = () => setWinners([])

  // Leaving the arena mid-spin unmounts the wheel, so its transitionend (which
  // clears `spinning`) never fires — abort the spin instead of wedging the button.
  const handleTabChange = (id: string) => {
    if (id !== 'arena') setSpinning(false)
    setActiveTab(id)
  }

  return (
    <GameShell
      gameId="roulette"
      title="Roulette"
      tagline="Spin the wheel, crown a winner"
      tabs={TABS}
      activeTabId={activeTab}
      onTabChange={handleTabChange}
      onBack={onExit}
      howToPlay={HOW_TO_PLAY}
    >
      {activeTab === 'customize' && (
        <CustomizeGameTab
          roster={roster}
          playerCount={everyone.length}
          spinSeconds={spinSeconds}
          onSpinSecondsChange={setSpinSeconds}
          themeId={themeId}
          onThemeChange={setThemeId}
          onPlay={() => handleTabChange('arena')}
        />
      )}
      {activeTab === 'arena' && (
        <PlayArenaTab
          roster={everyone}
          eligibleParticipants={eligibleParticipants}
          wonParticipantIds={wonParticipantIds}
          winners={winners}
          activeWinnerId={activeWinnerId}
          spinSeconds={spinSeconds}
          themeId={themeId}
          spinning={spinning}
          onSpinStart={() => setSpinning(true)}
          onSpinComplete={handleSpinComplete}
          onWithdrawLastWinner={handleWithdrawLastWinner}
          onResetWinners={handleResetWinners}
        />
      )}
    </GameShell>
  )
}
