import { useHostRoom, usePublishToRoom } from '../../rooms/hostRoom'
import { answerFor } from '../../rooms/views'
import UndoToast from '../shared/UndoToast'
import { useUndo } from '../shared/useUndo'
import { useState } from 'react'
import GameShell from '../shared/GameShell'
import type { HowToPlayContent } from '../shared/HowToPlay'
import { useSessionState } from '../shared/sessionStore'
import { useCloudSync } from '../shared/useCloudSync'
import type { ColorThemeId, GameTabDefinition } from '../shared/types'
import SchCustomizeTab from './SchCustomizeTab'
import SchArenaTab from './SchArenaTab'
import { DEFAULT_HUNT_MINUTES, MAX_ITEMS, buildStarterItems, createItem, type HuntItem, type HuntMinutes } from './types'

interface ScavengerHuntRow {
  items: HuntItem[]
  hunt_minutes: HuntMinutes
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
    <>In <b>Customize Game</b>, build your hunt list or play the starter list. Paste a whole list to add it in one go.</>,
    <>Set the <b>Hunt timer</b>, then tap <b>Go to Play Arena</b> and put the board on the big screen.</>,
    <>Tap <b>Start the Hunt</b> and send everyone searching, solo or in teams!</>,
    <>When someone brings an item back or shows a photo of it, tap it to check it off.</>,
    <>Find every item before time’s up to win the big celebration! 🎉</>,
  ],
  room: [
    <>The list goes to every phone. Hunters tap what they find, and their faces pop up on that item.</>,
    <>Ask to see it, then tap the item to confirm it for everyone.</>,
    <>The top hunters show under the board. Tap <b>Reset Hunt</b> to start a fresh race.</>,
  ],
  cheer: 'Ready, set, hunt! Move fast, look everywhere, and bring it home! 🏃💨',
}

interface ScavengerHuntGameProps {
  onExit: () => void
}

/**
 * Scavenger Hunt — the projected screen is the shared hunt board. The room races
 * to bring items in; the host taps them found before the countdown runs out.
 */
export default function ScavengerHuntGame({ onExit }: ScavengerHuntGameProps) {
  const [activeTab, setActiveTab] = useState<string>('arena')
  // Session-persisted: survives navigating away and back, resets on page refresh.
  const [items, setItems] = useSessionState<HuntItem[]>('sch:items', buildStarterItems)
  const [foundIds, setFoundIds] = useSessionState<Set<string>>('sch:found', () => new Set())
  // Names one hunt: a new one clears every phone's checklist.
  const [round, setRound] = useSessionState<string>('sch:round', () => crypto.randomUUID())
  const [minutes, setMinutes] = useSessionState<HuntMinutes>('sch:minutes', () => DEFAULT_HUNT_MINUTES)
  const [themeId, setThemeId] = useSessionState<ColorThemeId>('sch:theme', () => 'colorful')

  // Signed-in hosts: load saved items/settings on open, autosave changes after.
  useCloudSync<ScavengerHuntRow>(
    'scavenger-hunt',
    { items, hunt_minutes: minutes, theme_id: themeId },
    (row) => {
      setItems(row.items)
      setMinutes(row.hunt_minutes)
      setThemeId(row.theme_id)
      setFoundIds(new Set())
      setRound(crypto.randomUUID())
    },
  )

  const room = useHostRoom()
  const hunters = room.players
    .map((p) => {
      const claimed = answerFor<unknown>(p, round)
      return { name: p.name, found: Array.isArray(claimed) ? items.filter((i) => claimed.includes(i.id)).map((i) => i.id) : [] }
    })
    .filter((h) => h.found.length > 0)

  usePublishToRoom({ game: 'scavenger-hunt', round, items, found: items.filter((i) => foundIds.has(i.id)).map((i) => i.id) })

  const undo = useUndo()
  /** Call before replacing the list: offers to put everything back as it is now. */
  const offerListBack = (message: string) =>
    undo.offer({
      message,
      undo: () => {
        setItems(items)
        setFoundIds(foundIds)
      },
    })

  const addItems = (texts: string[]) => {
    setItems((current) => [...current, ...texts.map(createItem)].slice(0, MAX_ITEMS))
  }

  const updateItem = (id: string, text: string) => {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, text } : item)))
  }

  const removeItem = (id: string) => {
    offerListBack('Item removed.')
    setItems((current) => current.filter((item) => item.id !== id))
    setFoundIds((current) => {
      if (!current.has(id)) return current
      const next = new Set(current)
      next.delete(id)
      return next
    })
  }

  const restoreItems = () => {
    offerListBack('Starter list is in.')
    setItems(buildStarterItems())
    setFoundIds(new Set())
  }

  const clearItems = () => {
    offerListBack('List cleared.')
    setItems([])
    setFoundIds(new Set())
  }

  const toggleFound = (itemId: string) => {
    setFoundIds((current) => {
      const next = new Set(current)
      if (next.has(itemId)) {
        next.delete(itemId)
      } else {
        next.add(itemId)
      }
      return next
    })
  }

  const resetHunt = () => {
    setRound(crypto.randomUUID())
    setFoundIds(new Set())
  }

  return (
    <GameShell
      gameId="scavenger-hunt"
      title="Scavenger Hunt"
      tagline="Find it, snap it, win it"
      tabs={TABS}
      activeTabId={activeTab}
      onTabChange={setActiveTab}
      onBack={onExit}
      howToPlay={HOW_TO_PLAY}
    >
      {activeTab === 'customize' && (
        <SchCustomizeTab
          items={items}
          onAdd={addItems}
          onUpdate={updateItem}
          onRemove={removeItem}
          onRestore={restoreItems}
          onClear={clearItems}
          minutes={minutes}
          onMinutesChange={setMinutes}
          themeId={themeId}
          onThemeChange={setThemeId}
          onPlay={() => setActiveTab('arena')}
        />
      )}
      {activeTab === 'arena' && (
        <SchArenaTab
          items={items}
          foundIds={foundIds}
          themeId={themeId}
          minutes={minutes}
          hunters={hunters}
          onToggleFound={toggleFound}
          onReset={resetHunt}
        />
      )}
      <UndoToast undo={undo} />
    </GameShell>
  )
}
