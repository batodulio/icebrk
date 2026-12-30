import { useEffect, useRef, useState } from 'react'
import { PlayerAvatar } from '../components/Mascot'
import type { GameModuleId } from '../games/shared/types'
import { closeHostRoom, openHostRoom, removeRoomPlayer, useHostRoom } from './hostRoom'
import './rooms.css'

// What a phone adds to each game, in the invitation's own words.
const PITCH: Record<GameModuleId, string> = {
  roulette: 'Everyone who joins lands on the wheel by themselves.',
  'would-you-rather': 'Everyone votes from their phone, and the tally lands on the cards.',
  jeopardy: 'Every phone turns into a buzzer, and the first tap wins the floor.',
  bingo: 'Every player gets their own card, and IceBrk checks each BINGO for you.',
  'two-truths-and-a-lie': 'Players write their stories on their phones, and the room votes on the lie.',
  'scavenger-hunt': 'Hunters check off their finds, and the board shows who’s ahead.',
}

const AVATARS_SHOWN = 8

/** The Brkout Room strip at the top of every game: an invitation to open one, then the code and who's in. */
export default function RoomBar({ gameId }: { gameId: GameModuleId }) {
  const { code, players, opening, offline, notice } = useHostRoom()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [copied, setCopied] = useState(false)
  const [closing, setClosing] = useState(false)

  useEffect(() => {
    if (!copied) return
    const t = window.setTimeout(() => setCopied(false), 2000)
    return () => window.clearTimeout(t)
  }, [copied])

  if (!code) {
    return (
      <section className="room-bar" aria-label="Brkout Room">
        <div className="room-pitch">
          <strong>Play from every phone</strong>
          <p role="status">{notice ?? PITCH[gameId]}</p>
        </div>
        <button type="button" className="btn btn-blue" onClick={() => void openHostRoom()} disabled={opening}>
          {opening ? 'Opening…' : 'Open a Brkout Room'}
        </button>
      </section>
    )
  }

  const joinPath = `${window.location.host}/join`
  const joinUrl = `${window.location.origin}/join/${code}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(joinUrl)
      setCopied(true)
    } catch {
      window.prompt('Copy this link:', joinUrl)
    }
  }

  const count = players.length === 1 ? '1 player in' : `${players.length} players in`

  return (
    <section className="room-bar is-open" aria-label="Brkout Room">
      <button type="button" className="room-code" onClick={() => dialogRef.current?.showModal()} aria-label={`Room code ${code.split('').join(' ')}. Show it full screen.`}>
        {code}
      </button>
      <div className="room-pitch">
        <strong>Join at {joinPath}</strong>
        <p role="status">{offline ? 'Reconnecting to the room…' : players.length === 0 ? 'Waiting for the first player…' : count}</p>
      </div>
      <div className="room-faces" aria-hidden="true">
        {players.slice(-AVATARS_SHOWN).map((p) => <span key={p.id} title={p.name}><PlayerAvatar name={p.name} /></span>)}
        {players.length > AVATARS_SHOWN && <b>+{players.length - AVATARS_SHOWN}</b>}
      </div>
      <div className="room-actions">
        <button type="button" className="room-btn" onClick={() => void copy()}>{copied ? 'Copied!' : 'Copy link'}</button>
        <button type="button" className="room-btn" onClick={() => dialogRef.current?.showModal()}>Show code big</button>
      </div>

      <dialog
        ref={dialogRef} className="room-dialog" aria-label="Brkout Room" onClose={() => setClosing(false)}
        onClick={(e) => e.target === e.currentTarget && dialogRef.current?.close()}
      >
        <div className="room-dialog-card">
          <button type="button" className="how-to-play-close" onClick={() => dialogRef.current?.close()} aria-label="Back to the game">×</button>
          <p className="room-dialog-lead">On your phone, go to <strong>{joinPath}</strong> and enter</p>
          <p className="room-dialog-code">{code}</p>
          {players.length > 0 ? (
            <ul className="room-people">
              {players.map((p) => (
                <li key={p.id}>
                  <PlayerAvatar name={p.name} />
                  <span>{p.name}</span>
                  <button type="button" className="participant-remove" onClick={() => removeRoomPlayer(p.id)} aria-label={`Remove ${p.name} from the room`}>×</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="room-dialog-wait">Players show up here the moment they join.</p>
          )}
          <div className="room-dialog-foot">
            <span>This room follows you to every game, code and all.</span>
            {closing ? (
              <>
                <button type="button" className="room-btn is-danger" onClick={closeHostRoom}>Close it for everyone</button>
                <button type="button" className="room-btn" onClick={() => setClosing(false)}>Keep it open</button>
              </>
            ) : (
              <button type="button" className="room-btn" onClick={() => setClosing(true)}>Close room</button>
            )}
          </div>
        </div>
      </dialog>
    </section>
  )
}
