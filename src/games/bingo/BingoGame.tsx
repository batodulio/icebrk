import { useHostRoom, usePublishToRoom } from '../../rooms/hostRoom'
import { answerFor, hasLine } from '../../rooms/views'
import { useCallback, useState } from 'react'
import GameShell from '../shared/GameShell'
import type { HowToPlayContent } from '../shared/HowToPlay'
import { useSessionState } from '../shared/sessionStore'
import { useCloudSync } from '../shared/useCloudSync'
import type { ColorThemeId, GameTabDefinition } from '../shared/types'
import { soundManager } from '../shared/sound'
import BingoCustomizeTab from './BingoCustomizeTab'
import BingoArenaTab from './BingoArenaTab'
import {
  DEFAULT_AUTO_CALL,
  DEFAULT_CARD_COUNT,
  TOTAL_NUMBERS,
  cardForPlayer,
  generateCards,
  type AutoCallSeconds,
  type BingoCard,
} from './types'

interface BingoRow {
  card_count: number
  cards: BingoCard[]
  auto_call_seconds: AutoCallSeconds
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
    <>Playing on paper? In <b>Customize Game</b>, choose how many <b>Paper cards</b> you need, then tap <b>Print cards</b>.</>,
    <>Set a <b>Calling pace</b> for hands-free calling, or keep it on <b>I’ll tap</b>.</>,
    <>Tap <b>Go to Play Arena</b> and put the caller on the big screen.</>,
    <>Tap <b>Call First Number</b>, then <b>Call Next Number</b>. Players mark each one on their card. The ★ in the middle is free!</>,
    <>Five in a row across, down, or diagonally? Shout “BINGO!”</>,
    <>For paper cards, tap <b>📣 BINGO!</b> to celebrate, then check the card against the board.</>,
  ],
  room: [
    <>Every player gets their own card on their phone and taps numbers as you call them.</>,
    <>With five in a row their <b>BINGO!</b> button wakes up. IceBrk checks the card and puts the winner on the big screen.</>,
    <>Tap <b>Reset Game</b> to deal everyone a fresh card.</>,
  ],
  cheer: 'Cards ready, ears open… first to shout BINGO takes the glory! 📣🎉',
}

interface BingoGameProps {
  onExit: () => void
}

/**
 * Bingo — classic 75-ball caller. The app draws and tracks the numbers on the
 * projected screen; players mark the cards generated in Customize Game.
 */
export default function BingoGame({ onExit }: BingoGameProps) {
  const [activeTab, setActiveTab] = useState<string>('arena')
  // Session-persisted: survives navigating away and back, resets on page refresh.
  const [calledNumbers, setCalledNumbers] = useSessionState<number[]>('bng:called', () => [])
  // Names one game: a new one deals every Brkout Room player a new card.
  const [round, setRound] = useSessionState<string>('bng:round', () => crypto.randomUUID())
  const [cardCount, setCardCount] = useSessionState('bng:cardCount', () => DEFAULT_CARD_COUNT)
  const [cards, setCards] = useSessionState<BingoCard[]>('bng:cards', () => generateCards(DEFAULT_CARD_COUNT))
  const [autoCallSeconds, setAutoCallSeconds] = useSessionState<AutoCallSeconds>('bng:autoCall', () => DEFAULT_AUTO_CALL)
  const [themeId, setThemeId] = useSessionState<ColorThemeId>('bng:theme', () => 'colorful')

  // Signed-in hosts: load saved cards/settings on open, autosave changes after.
  useCloudSync<BingoRow>(
    'bingo',
    { card_count: cardCount, cards, auto_call_seconds: autoCallSeconds, theme_id: themeId },
    (row) => {
      setCardCount(row.card_count)
      setCards(row.cards)
      setAutoCallSeconds(row.auto_call_seconds)
      setThemeId(row.theme_id)
      setCalledNumbers([])
      setRound(crypto.randomUUID())
    },
  )

  // A claim counts once the player's card really has a line of called numbers.
  const room = useHostRoom()
  const called = new Set(calledNumbers)
  const winners = room.players
    .filter((p) => answerFor<boolean>(p, round) === true && hasLine(cardForPlayer(p.id, round), called))
    .sort((a, b) => (a.answeredAt ?? 0) - (b.answeredAt ?? 0))
    .map((p) => p.name)

  usePublishToRoom({ game: 'bingo', round, called: calledNumbers, winners })

  const draw = useCallback(() => {
    setCalledNumbers((current) => {
      if (current.length >= TOTAL_NUMBERS) return current
      const calledSet = new Set(current)
      const remaining: number[] = []
      for (let n = 1; n <= TOTAL_NUMBERS; n++) {
        if (!calledSet.has(n)) remaining.push(n)
      }
      const next = remaining[Math.floor(Math.random() * remaining.length)]
      return [...current, next]
    })
    soundManager.playDrawPop()
  }, [setCalledNumbers])

  const resetGame = useCallback(() => {
    setCalledNumbers([])
    setRound(crypto.randomUUID())
  }, [setCalledNumbers, setRound])

  const handleCardCountChange = (count: number) => {
    setCardCount(count)
    setCards(generateCards(count))
  }

  return (
    <GameShell
      gameId="bingo"
      title="Bingo"
      tagline="Mark the board, shout it out"
      tabs={TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
      onBack={onExit}
      howToPlay={HOW_TO_PLAY}
    >
      {activeTab === 'customize' && (
        <BingoCustomizeTab
          cards={cards}
          cardCount={cardCount}
          onCardCountChange={handleCardCountChange}
          onRegenerate={() => setCards(generateCards(cardCount))}
          autoCallSeconds={autoCallSeconds}
          onAutoCallChange={setAutoCallSeconds}
          themeId={themeId}
          onThemeChange={setThemeId}
          onPlay={() => setActiveTab('arena')}
        />
      )}
      {activeTab === 'arena' && (
        <BingoArenaTab
          calledNumbers={calledNumbers}
          themeId={themeId}
          autoCallSeconds={autoCallSeconds}
          winners={winners}
          onDraw={draw}
          onReset={resetGame}
        />
      )}
    </GameShell>
  )
}
