import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthProvider'
import CrackEdge from '../../components/CrackEdge.jsx'
import Mascot, { type MascotLook } from '../../components/Mascot'
import RoomBar from '../../rooms/RoomBar'
import { GAME_CATALOG } from './gameCatalog'
import HowToPlay, { type HowToPlayContent } from './HowToPlay'
import type { GameModuleId, GameTabDefinition } from './types'
import { useSaveStatus, type SaveStatus } from './useCloudSync'

interface GameShellProps {
  /** Picks the page's color and turns on the save status. Pages that aren't a game leave it out. */
  gameId?: GameModuleId
  title: string
  tagline: string
  tabs: GameTabDefinition[]
  activeTabId: string
  onTabChange: (id: string) => void
  onBack: () => void
  /** When given, an "i" button at the right of the header opens these instructions. */
  howToPlay?: HowToPlayContent
  children: ReactNode
}

// Three players waiting on top of the tabs. Whoever would blend into the
// game's own color sits this one out.
const CREW: (MascotLook & { body: string })[] = [
  { body: 'var(--sunshine)', chip: 'var(--white)', mouth: 'laugh', squint: true },
  { body: 'var(--energy-orange)', chip: 'var(--sunshine)', mouth: 'smile' },
  { body: 'var(--purple)', chip: 'var(--sunshine)', face: '#fff', mouth: 'wow' },
  { body: 'var(--vitality-green)', chip: 'var(--white)', mouth: 'smile', squint: true },
]

const SAVE_MESSAGES: Record<SaveStatus, string> = {
  idle: '',
  loading: 'Loading your setup…',
  'load-failed': 'Couldn’t load your saved setup. Trying again…',
  saving: 'Saving…',
  saved: 'Setup saved',
  'save-failed': 'Couldn’t save. Trying again…',
  expired: '',
}

function SaveStatusLine({ gameId }: { gameId: GameModuleId }) {
  const { user, loading } = useAuth()
  const status = useSaveStatus()
  if (loading) return null
  const logIn = `/login?next=/${gameId}`
  if (!user) return <p className="save-status"><Link to={logIn}>Log in to save this setup</Link></p>
  return (
    <p className="save-status" role="status">
      {status === 'expired' ? 'Your login has expired. Refresh and log in to keep saving.' : SAVE_MESSAGES[status]}
    </p>
  )
}

/**
 * Shared page chrome for every game module: a band in the game's own color with
 * the back link, save status, title, and tab strip (Customize Game / Play
 * Arena), then the game on white below it. Game modules own their tab state and
 * content; this only renders what surrounds them.
 */
export default function GameShell({ gameId, title, tagline, tabs, activeTabId, onTabChange, onBack, howToPlay, children }: GameShellProps) {
  const game = GAME_CATALOG.find((g) => g.id === gameId)
  const color = game?.color ?? 'var(--sky-blue)'
  const crew = CREW.filter((c) => c.body !== color).slice(0, 3).map((c) => (c.chip === color ? { ...c, chip: 'var(--white)' } : c))

  return (
    <div className="game-shell" style={{ '--game': color, '--on-game': game?.onColor ?? 'var(--ink)' } as CSSProperties}>
      <header className="game-band">
        <div className="wrap">
          <div className="game-band-top">
            <button type="button" className="game-shell-back" onClick={onBack}>
              <span aria-hidden="true">←</span> All games
            </button>
            {gameId && <SaveStatusLine gameId={gameId} />}
          </div>

          <div className="game-shell-header">
            <div className="game-shell-heading">
              <h1 className="game-shell-title">{title}</h1>
              <p className="game-shell-tagline">{tagline}</p>
            </div>
            {tabs.length > 0 && (
              <div className="game-crew" aria-hidden="true">
                {crew.map((look) => <Mascot key={look.body} {...look} />)}
              </div>
            )}
            {howToPlay && <HowToPlay gameTitle={title} steps={howToPlay.steps} room={howToPlay.room} cheer={howToPlay.cheer} />}
          </div>

          {tabs.length > 0 && (
            <div className="game-tabs" role="tablist">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={tab.id === activeTabId}
                  className={`game-tab ${tab.id === activeTabId ? 'active' : ''}`}
                  onClick={() => onTabChange(tab.id)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <CrackEdge color="var(--white)" />
      </header>

      <div className="wrap game-shell-body">
        {gameId && <RoomBar gameId={gameId} />}
        {children}
      </div>
    </div>
  )
}
