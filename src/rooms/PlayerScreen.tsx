import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { PlayerAvatar } from '../components/Mascot'
import { BINGO_LETTERS, callLabel, cardForPlayer } from '../games/bingo/types'
import { GAME_CATALOG } from '../games/shared/gameCatalog'
import type { Me } from './roomClient'
import { usePlayerRoom, type PlayerRoom, type Seat } from './usePlayerRoom'
import { answerFor, hasLine, readStory, sameName, type RoomView, type TtlStory } from './views'

type ViewOf<G> = Extract<RoomView, { game: G }>
interface PlayProps<G> {
  view: ViewOf<G>
  me: Me
  room: PlayerRoom
}

const list = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

function Moment({ face, mouth, title, children }: { face: string; mouth?: 'smile' | 'laugh' | 'wow'; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="play-moment">
      <PlayerAvatar name={face} mouth={mouth} />
      <h2>{title}</h2>
      {children}
    </div>
  )
}

function Roulette({ view, me }: PlayProps<'roulette'>) {
  if (view.spinning) return <Moment face={me.name} mouth="wow" title="It’s spinning!"><p>Eyes on the big screen.</p></Moment>
  if (view.winner && sameName(view.winner, me.name)) return <Moment face={me.name} mouth="laugh" title="It’s you! You won!"><p>Take a bow, {me.name}.</p></Moment>
  if (view.winner) {
    const won = view.winners.some((w) => sameName(w, me.name))
    return (
      <Moment face={view.winner} mouth="laugh" title={`${view.winner} won!`}>
        <p>{won ? 'You’ve had your win. Cheer on the rest!' : 'You’re still on the wheel. The next spin could be yours.'}</p>
      </Moment>
    )
  }
  return <Moment face={me.name} title="You’re on the wheel"><p>{view.count} {view.count === 1 ? 'name' : 'names'} so far. Watch the big screen for the spin.</p></Moment>
}

function WouldYouRather({ view, me, room }: PlayProps<'would-you-rather'>) {
  const vote = answerFor<'a' | 'b'>(me, view.round)
  if (!view.round) return <Moment face={me.name} title="Get ready to choose"><p>Your host is picking the first question.</p></Moment>
  return (
    <div className="play-stack">
      <h2>Would you rather…</h2>
      {(['a', 'b'] as const).map((side) => (
        <button
          key={side} type="button" aria-pressed={vote === side} onClick={() => void room.sendAnswer(view.round, side)}
          className={`play-side side-${side}${vote && vote !== side ? ' is-quiet' : ''}`}
        >
          <small>{side === 'a' ? view.labelA : view.labelB}</small>
          {view[side]}
        </button>
      ))}
      <p className="play-note">
        {view.pick
          ? vote === view.pick ? 'Your side won the room!' : vote ? 'The other side took this one.' : 'This one’s decided. Next one’s yours.'
          : vote ? 'Vote’s in. Now go defend it!' : 'Tap your side.'}
      </p>
    </div>
  )
}

function Jeopardy({ view, me, room }: PlayProps<'jeopardy'>) {
  const team = view.teams.find((t) => t.id === me.profile?.team)
  const { clue } = view
  const [armed, setArmed] = useState(false)
  const armAt = clue?.armAt ?? 0
  const { now } = room

  useEffect(() => {
    const wait = armAt - now()
    setArmed(armAt > 0 && wait <= 0)
    if (armAt === 0 || wait <= 0) return
    const t = window.setTimeout(() => setArmed(true), wait)
    return () => window.clearTimeout(t)
  }, [armAt, now])

  if (!team) {
    return (
      <div className="play-stack">
        <h2>Pick your team</h2>
        {view.teams.map((t) => (
          <button key={t.id} type="button" className="play-choice" onClick={() => void room.sendProfile({ team: t.id })}>{t.name}</button>
        ))}
      </div>
    )
  }

  if (clue) {
    const buzzed = answerFor<boolean>(me, clue.round)
    return (
      <div className="play-stack play-center">
        <p className="play-clue-head">{clue.category} for {clue.points}</p>
        <h2 className="play-question">{clue.question}</h2>
        {clue.hasPicture && <p className="play-note">The picture is on the big screen.</p>}
        {clue.answer !== null ? (
          <p className="play-answer">{clue.answer}</p>
        ) : (
          <button type="button" className={`play-buzzer${buzzed ? ' is-in' : ''}`} disabled={!armed || Boolean(buzzed)} onClick={() => void room.sendAnswer(clue.round, true)}>
            {buzzed ? 'You’re in!' : armed ? 'BUZZ' : 'Read it…'}
          </button>
        )}
        <p className="play-note">
          {clue.answer !== null ? 'Watch the board for the points.' : buzzed ? 'Check the big screen to see who was first.' : armed ? `Know it? Buzz for ${team.name}.` : 'Everyone’s buzzer unlocks together.'}
        </p>
      </div>
    )
  }

  return (
    <div className="play-stack">
      <Moment face={me.name} title={team.name}><p>Your buzzer lights up when a question opens.</p></Moment>
      <ul className="play-scores">
        {[...view.teams].sort((a, b) => b.score - a.score).map((t) => <li key={t.id} className={t.id === team.id ? 'is-mine' : ''}><span>{t.name}</span><b>{t.score}</b></li>)}
      </ul>
      <button type="button" className="play-link" onClick={() => void room.sendProfile({ team: undefined })}>Switch teams</button>
    </div>
  )
}

const marksKey = (round: string) => `icebrk_marks_${round}`
function loadMarks(round: string): Set<number> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(marksKey(round)) ?? '[]') as number[])
  } catch {
    return new Set()
  }
}

function Bingo({ view, me, room }: PlayProps<'bingo'>) {
  const [marks, setMarks] = useState(() => loadMarks(view.round))
  const [nudge, setNudge] = useState<number | null>(null)
  const card = cardForPlayer(me.id, view.round)
  const called = new Set(view.called)
  const latest = view.called.at(-1)
  const claimed = answerFor<boolean>(me, view.round)
  const won = view.winners.some((w) => sameName(w, me.name))
  const line = hasLine(card, marks)

  const toggle = (n: number) => {
    if (!called.has(n)) return setNudge(n)
    setNudge(null)
    const next = new Set(marks)
    if (next.has(n)) next.delete(n)
    else next.add(n)
    setMarks(next)
    try {
      sessionStorage.setItem(marksKey(view.round), JSON.stringify([...next]))
    } catch {
      /* the marks last until this page closes */
    }
  }

  return (
    <div className="play-stack play-center">
      <p className="play-ball" aria-live="polite">{latest === undefined ? 'First number coming up' : <>Latest call <b>{callLabel(latest)}</b></>}</p>
      <div className="play-bingo" role="group" aria-label="Your bingo card">
        {BINGO_LETTERS.map((l) => <b key={l} aria-hidden="true">{l}</b>)}
        {card.rows.flatMap((row, r) => row.map((cell, c) => cell === 'FREE' ? (
          <span key={`${r}-${c}`} className="is-free">Free</span>
        ) : (
          <button key={cell} type="button" aria-pressed={marks.has(cell)} onClick={() => toggle(cell)} aria-label={callLabel(cell)}>{cell}</button>
        )))}
      </div>
      {won ? <p className="play-answer">BINGO! It’s official.</p> : (
        <button type="button" className="btn play-big" disabled={!line || Boolean(claimed)} onClick={() => void room.sendAnswer(view.round, true)}>{claimed ? 'Checking your card…' : 'BINGO!'}</button>
      )}
      <p className="play-note" role="status">
        {nudge !== null ? `${callLabel(nudge)} is still in the drum. Mark it once it’s called.`
          : won ? 'Go collect your bragging rights.' : line ? 'Five in a row! Tap it and shout it.' : 'Tap each number as it’s called. Five in a row wins.'}
      </p>
      {view.winners.length > 0 && !won && <p className="play-note"><b>{list(view.winners)}</b> got a BINGO!</p>}
    </div>
  )
}

const ORDINALS = ['First', 'Second', 'Third']

function StoryForm({ saved, onSave }: { saved: TtlStory | null; onSave: (story: TtlStory) => Promise<boolean> }) {
  const [statements, setStatements] = useState(saved?.statements ?? ['', '', ''])
  const [lie, setLie] = useState<number | null>(saved?.lie ?? null)
  const [open, setOpen] = useState(!saved)
  const ready = lie !== null && statements.every((s) => s.trim())

  if (!open) {
    return (
      <div className="play-story-done">
        <p>Your story is ready. The lie stays between us.</p>
        <button type="button" className="play-link" onClick={() => setOpen(true)}>Edit it</button>
      </div>
    )
  }
  return (
    <form className="play-story" onSubmit={async (e) => {
      e.preventDefault()
      if (lie !== null && ready && (await onSave({ statements: statements.map((s) => s.trim()), lie }))) setOpen(false)
    }}>
      <h3>Write two truths and a lie</h3>
      {statements.map((text, i) => (
        <div key={i} className={lie === i ? 'is-lie' : ''}>
          <input value={text} maxLength={120} placeholder={['I sing in a band', 'I have three cats', 'I once met a president'][i]} aria-label={`Statement ${i + 1}`}
            onChange={(e) => setStatements(statements.map((s, k) => (k === i ? e.target.value : s)))} />
          <label><input type="radio" name="lie" checked={lie === i} onChange={() => setLie(i)} /> {lie === i ? 'The lie' : 'Lie?'}</label>
        </div>
      ))}
      <button type="submit" className="btn play-big" disabled={!ready}>Save my story</button>
      <p className="play-note">Mix up the order and tap which one is the lie. Only you can see it.</p>
    </form>
  )
}

function TwoTruths({ view, me, room }: PlayProps<'two-truths-and-a-lie'>) {
  const story = readStory(me.profile)
  const form = <StoryForm key={JSON.stringify(story)} saved={story} onSave={(s) => room.sendProfile({ story: s })} />
  if (view.teller === null) return <div className="play-stack"><Moment face={me.name} title="Storytime is coming" />{form}</div>

  if (sameName(view.teller, me.name)) {
    return (
      <div className="play-stack">
        <Moment face={me.name} mouth={view.verdict === 'fooled' ? 'laugh' : 'smile'} title={view.verdict === 'fooled' ? 'You fooled them!' : view.verdict === 'caught' ? 'They caught it!' : 'You’re in the spotlight'}>
          <p>{view.verdict ? 'What a story.' : story ? 'Read your three out loud with a straight face.' : 'Write yours here and it goes up on the big screen.'}</p>
        </Moment>
        {!view.verdict && form}
      </div>
    )
  }

  const vote = answerFor<number>(me, view.round)
  const done = view.verdict !== null
  return (
    <div className="play-stack">
      <h2>{done ? (view.verdict === 'fooled' ? `${view.teller} fooled the room!` : `${view.teller} got caught!`) : `Which one is ${view.teller}’s lie?`}</h2>
      {[0, 1, 2].map((i) => (
        <button key={i} type="button" className={`play-choice${view.lie === i ? ' is-lie' : ''}`} aria-pressed={vote === i} disabled={done} onClick={() => void room.sendAnswer(view.round, i)}>
          {view.statements?.[i] ?? `${ORDINALS[i]} statement`}
          {view.lie === i && <small>The lie</small>}
        </button>
      ))}
      <p className="play-note">
        {done ? (view.lie === null || vote === null ? 'On to the next storyteller.' : vote === view.lie ? 'You spotted it. Nice eye!' : 'That one was true. Sneaky!') : vote === null ? 'Tap the one you’re suspicious of.' : 'Vote’s in. Change it any time before the reveal.'}
      </p>
      {!done && !story && form}
    </div>
  )
}

function ScavengerHunt({ view, me, room }: PlayProps<'scavenger-hunt'>) {
  const found = answerFor<string[]>(me, view.round) ?? []
  const mine = view.items.filter((i) => found.includes(i.id)).length
  const toggle = (id: string) => void room.sendAnswer(view.round, found.includes(id) ? found.filter((f) => f !== id) : [...found, id])
  if (view.items.length === 0) return <Moment face={me.name} title="The hunt starts soon"><p>Your host is writing the list.</p></Moment>
  return (
    <div className="play-stack">
      <h2>{mine === view.items.length ? 'You found everything!' : `${mine} of ${view.items.length} found`}</h2>
      {view.items.map((item) => (
        <button key={item.id} type="button" className="play-choice play-find" aria-pressed={found.includes(item.id)} onClick={() => toggle(item.id)}>
          {item.text}
          {view.found.includes(item.id) && <small>Confirmed</small>}
        </button>
      ))}
      <p className="play-note">Found one? Tap it, then show your host.</p>
    </div>
  )
}

function Game({ view, me, room }: { view: RoomView; me: Me; room: PlayerRoom }) {
  switch (view.game) {
    case 'roulette': return <Roulette view={view} me={me} room={room} />
    case 'would-you-rather': return <WouldYouRather view={view} me={me} room={room} />
    case 'jeopardy': return <Jeopardy view={view} me={me} room={room} />
    // Keyed so a fresh game starts with a fresh card.
    case 'bingo': return <Bingo key={view.round} view={view} me={me} room={room} />
    case 'two-truths-and-a-lie': return <TwoTruths view={view} me={me} room={room} />
    case 'scavenger-hunt': return <ScavengerHunt view={view} me={me} room={room} />
    default: return <Moment face={me.name} mouth="laugh" title={`You’re in, ${me.name}!`}><p>Your host is picking the game. It will show up right here.</p></Moment>
  }
}

/** One player's phone, for as long as they're in the room. */
export default function PlayerScreen({ seat, onEnded, onLeave }: { seat: Seat; onEnded: () => void; onLeave: () => void }) {
  const room = usePlayerRoom(seat, onEnded)
  const { view, me, offline } = room
  const [leaving, setLeaving] = useState(false)
  const game = GAME_CATALOG.find((g) => g.id === view?.game)

  return (
    <div className="play-page" style={{ '--game': game?.color ?? 'var(--sky-blue)', '--on-game': game?.onColor ?? 'var(--ink)' } as CSSProperties}>
      <header className="play-head">
        {me && <PlayerAvatar name={me.name} mouth="smile" />}
        <div>
          <strong>{me?.name ?? 'Joining…'}</strong>
          <span>{game?.title ?? 'Brkout Room'} · {seat.code}</span>
        </div>
        {leaving ? (
          <>
            <button type="button" onClick={onLeave}>Leave</button>
            <button type="button" onClick={() => setLeaving(false)}>Stay</button>
          </>
        ) : (
          <button type="button" onClick={() => setLeaving(true)}>Leave room</button>
        )}
      </header>
      {offline && <p className="play-offline" role="status">Reconnecting… your last tap may need another go.</p>}
      <main className="play-main">{view && me ? <Game view={view} me={me} room={room} /> : <p className="play-note">Finding your room…</p>}</main>
    </div>
  )
}
