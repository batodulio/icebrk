import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import logo from '../assets/icebrk-logo.svg'
import { PlayerAvatar } from '../components/Mascot'
import PlayerScreen from './PlayerScreen'
import { CODE_LENGTH, NAME_MAX, RoomError, joinRoom, leaveRoom, tidyCode } from './roomClient'
import { loadSeat, saveSeat, type Seat } from './usePlayerRoom'
import './rooms.css'

function joinMessage(error: unknown, name: string): string {
  switch (error instanceof RoomError ? error.status : 0) {
    case 400: return `Names can be up to ${NAME_MAX} characters.`
    case 403: return 'This room is full. Ask your host to free up a seat.'
    case 404: return 'We couldn’t find that room. Check the code on your host’s screen.'
    case 409: return `There’s already a ${name} in this room. Add an initial to yours.`
    case 429: return 'That’s a lot of tries. Wait a few minutes, then try again.'
    default: return 'We couldn’t reach the room. Check your connection and try again.'
  }
}

/** /join and /join/:code. Enter the code and a name, then play from here. */
export default function JoinPage() {
  const navigate = useNavigate()
  const urlCode = tidyCode(useParams().code ?? '')
  const [seat, setSeat] = useState<Seat | null>(() => {
    const saved = loadSeat()
    return saved && (!urlCode || urlCode === saved.code) ? saved : null
  })
  const [code, setCode] = useState(urlCode)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ready = code.length === CODE_LENGTH && name.trim().length > 0

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setError(null)
    try {
      const { key } = await joinRoom(code, name.trim())
      const next = { code, key }
      saveSeat(next)
      setSeat(next)
      navigate(`/join/${code}`, { replace: true })
    } catch (caught) {
      setError(joinMessage(caught, name.trim()))
    } finally {
      setBusy(false)
    }
  }

  const stand = (message: string | null) => {
    saveSeat(null)
    setSeat(null)
    setCode('')
    setError(message)
    navigate('/join', { replace: true })
  }

  if (seat) {
    return (
      <PlayerScreen
        key={seat.key}
        seat={seat}
        onEnded={() => stand('That room has wrapped up. Got a new code?')}
        onLeave={() => {
          void leaveRoom(seat.code, seat.key).catch(() => {})
          stand(null)
        }}
      />
    )
  }

  return (
    <div className="join-page">
      <Link to="/" className="join-logo" aria-label="IceBrk home"><img src={logo} alt="" width="124" height="36" /></Link>
      <main className="join-card">
        <div className="join-face" aria-hidden="true"><PlayerAvatar name={name.trim() || 'you'} mouth={ready ? 'laugh' : 'smile'} /></div>
        <h1>Join the Brkout Room</h1>
        <form onSubmit={submit}>
          <label htmlFor="join-code">Room code</label>
          <input
            id="join-code" className="join-code" value={code} placeholder="K7QX" autoFocus={!urlCode}
            autoComplete="off" autoCapitalize="characters" autoCorrect="off" spellCheck={false}
            onChange={(e) => setCode(tidyCode(e.target.value))} aria-describedby="join-code-hint"
          />
          <p id="join-code-hint">{CODE_LENGTH} letters and numbers, from your host&rsquo;s screen</p>
          <label htmlFor="join-name">Your name</label>
          <input
            id="join-name" value={name} maxLength={NAME_MAX} placeholder="Ana" autoFocus={Boolean(urlCode)}
            autoComplete="given-name" onChange={(e) => setName(e.target.value)}
          />
          {error && <p className="join-error" role="alert">{error}</p>}
          <button type="submit" className="btn btn-primary" disabled={!ready || busy}>{busy ? 'Joining…' : 'Join the game'}</button>
        </form>
      </main>
      <p className="join-foot">Hosting tonight? <Link to="/">Pick a game</Link> and open your own room.</p>
    </div>
  )
}
