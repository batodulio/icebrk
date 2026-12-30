import { useEffect, useRef, useState } from 'react'
import { GAME_CATALOG } from '../games/shared/gameCatalog'
import GameArt from './GameArt.jsx'
import Icon from './Icon.jsx'
import Mascot, { PlayerAvatar } from './Mascot.tsx'

const WHITE = '#fff', NAVY = '#0B1F42', SUN = '#FFD23F', ORANGE = '#FF7A1F', PURPLE = '#8338EC', GREEN = '#12B35B', BLUE = '#1A56C4', ICE = '#1E9BE6'

/** The two tabs every game has, with one lit up. */
const Tabs = ({ on, children }) => (
  <div className="st-screen">
    <div className="st-tabs">{['Customize Game', 'Play Arena'].map((t, i) => <span key={t} className={i === on ? 'is-on' : ''}>{t}</span>)}</div>
    <div className="st-screen-body">{children}</div>
  </div>
)

const CONFETTI = [SUN, ORANGE, WHITE, GREEN, ICE, SUN, WHITE, ORANGE, GREEN, ICE, SUN, WHITE, ORANGE, GREEN]

const SLIDES = [
  {
    bg: ICE, ink: NAVY, title: 'From awkward silence to “isa pa!”', body: 'Here’s how to run a whole game night from one screen. Tap to skip ahead, hold to pause.',
    art: <div className="st-break"><Mascot body={WHITE} mouth="laugh" squint /></div>,
  },
  {
    bg: NAVY, ink: WHITE, title: 'Pick your game', body: 'Trivia, bingo, big debates, wild hunts. All six are free, with starter questions already loaded.',
    art: <div className="st-pills">{GAME_CATALOG.map((g) => <span key={g.id} style={{ background: g.color, color: g.onColor }}>{g.title}</span>)}</div>,
  },
  {
    bg: PURPLE, ink: WHITE, title: 'Make it about your people', body: 'Every game has the same two tabs. In Customize Game, drop in names, inside jokes, even photos.',
    art: (
      <Tabs on={0}>
        <div className="st-names">{['Ana', 'Miguel', 'Tita Baby'].map((n) => <span key={n}><PlayerAvatar name={n} />{n}</span>)}</div>
      </Tabs>
    ),
  },
  {
    bg: ORANGE, ink: NAVY, title: 'Set the pace', body: 'Add a countdown for pressure, or go untimed for long kwento. Then choose a color theme.',
    art: (
      <div className="st-settings">
        <div className="st-clock">0:30</div>
        <div className="st-swatches">{[BLUE, ORANGE, ICE, GREEN, SUN, PURPLE].map((c) => <i key={c} style={{ background: c }} />)}</div>
      </div>
    ),
  },
  {
    bg: GREEN, ink: NAVY, title: 'Open a Brkout Room', body: 'One tap gives you a 4-character code. Friends enter it at IceBrk’s Join a room page with just a name.',
    art: <div className="st-code"><small>Room code</small><span>{'K7QX'.split('').map((c) => <b key={c}>{c}</b>)}</span></div>,
  },
  {
    bg: BLUE, ink: WHITE, title: 'Now every phone plays', body: 'Buzz in on Jeopardy, vote on the lie, mark your own bingo card. One code covers all six games.',
    art: (
      <div className="st-phones">
        <div className="st-phone"><b className="st-buzz">BUZZ</b></div>
        <div className="st-phone is-vote"><b>Adobo</b><b>Sinigang</b></div>
      </div>
    ),
  },
  {
    bg: ICE, ink: NAVY, title: 'Hit Play Arena', body: 'Put it on the projector or share your screen. Wheels spin, boards light up, scores climb.',
    art: <Tabs on={1}><div className="st-tile slot-roulette"><GameArt id="roulette" /></div></Tabs>,
  },
  {
    bg: PURPLE, ink: WHITE, title: 'Crown a winner', body: 'Confetti flies, the fanfare plays, and someone gets bragging rights until the next reunion.',
    art: (
      <div className="st-win">
        {CONFETTI.map((c, i) => <i key={i} style={{ background: c, '--a': `${i * 26}deg`, '--d': `${120 + (i % 3) * 34}px` }} />)}
        <Mascot body={SUN} chip={ORANGE} mouth="laugh" squint />
      </div>
    ),
  },
  {
    bg: SUN, ink: NAVY, title: 'Your turn to host', body: 'Create a free account and IceBrk remembers your setup for next time. Or jump in as a guest right now.',
    art: <div className="st-crew">{[[BLUE, ORANGE], [WHITE, GREEN], [GREEN, PURPLE], [PURPLE, WHITE], [ORANGE, BLUE], [ICE, WHITE]].map(([body, chip]) => <Mascot key={body} body={body} chip={chip} face={body === BLUE || body === PURPLE ? WHITE : undefined} mouth="laugh" squint />)}</div>,
    link: { href: '#games', label: 'Pick my first game' },
  },
]

/** The slide's picture. It lands first, then plays its one little reaction. */
function Art({ children }) {
  const [hot, setHot] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setHot(true), 800)
    return () => clearTimeout(t)
  }, [])
  return <div className={`lp-story-art${hot ? ' is-hot' : ''}`} aria-hidden="true">{children}</div>
}

const HOLD_MS = 250
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The "How to play" ring, and the full-screen reel it opens: tap to move, hold to pause, swipe down to close. */
export default function HowToPlayReel() {
  // Which slide is showing; null while closed.
  const [at, setAt] = useState(null)
  const [seen, setSeen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [still] = useState(reducedMotion)
  const dialogRef = useRef(null)
  const press = useRef(null)
  const open = at !== null
  const last = at === SLIDES.length - 1

  useEffect(() => {
    if (open) dialogRef.current?.showModal()
    else dialogRef.current?.close()
  }, [open])

  // A reel left in a background tab waits there.
  useEffect(() => {
    if (!open) return
    const onHide = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [open])

  const show = (slide) => {
    setPaused(false)
    setSeen(true)
    setAt(slide)
  }
  const close = () => setAt(null)
  const next = () => (last ? close() : show(at + 1))
  const back = () => show(Math.max(at - 1, 0))

  const onKeyDown = (e) => {
    if (e.key === 'ArrowRight') next()
    else if (e.key === 'ArrowLeft') back()
  }

  // One gesture area covers the card: short press moves, long press only pauses.
  const onPointerDown = (e) => {
    if (e.target.closest('a, button')) return
    press.current = { x: e.clientX, y: e.clientY, at: e.timeStamp }
    setPaused(true)
  }
  const onPointerUp = (e) => {
    const start = press.current
    press.current = null
    if (!start) return
    setPaused(false)
    const dx = e.clientX - start.x
    const dy = e.clientY - start.y
    if (dy > 90 && dy > Math.abs(dx)) return close()
    if (Math.abs(dx) > 50) return dx < 0 ? next() : back()
    if (e.timeStamp - start.at > HOLD_MS) return
    const box = e.currentTarget.getBoundingClientRect()
    if (e.clientX < box.left + box.width * 0.33) back()
    else next()
  }
  const onPointerCancel = () => {
    press.current = null
    setPaused(false)
  }

  const slide = open ? SLIDES[at] : null
  const cover = <Mascot body={GREEN} chip={SUN} mouth="laugh" squint />

  return (
    <>
      <button type="button" className={`lp-reel-open${seen ? ' is-seen' : ''}`} onClick={() => show(0)}>
        <span className="lp-ring"><span>{cover}</span></span>
        <span><strong>How to play</strong>Watch the one-minute tour</span>
      </button>

      <dialog ref={dialogRef} className="lp-story" aria-label="How to play IceBrk" onClose={close} onKeyDown={onKeyDown}
        onClick={(e) => e.target === e.currentTarget && close()}>
        {slide && (
          <div className="lp-story-stage">
            <button type="button" className="lp-story-step is-back" onClick={back} aria-label="Previous"><Icon name="arrow" size={26} /></button>
            <div className={`lp-story-card${paused ? ' is-paused' : ''}`} style={{ background: slide.bg, color: slide.ink }}
              onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onContextMenu={(e) => e.preventDefault()}>
              <div className="lp-story-bars" aria-hidden="true">
                {SLIDES.map((_, i) => (
                  <i key={i} className={i < at ? 'is-done' : ''}>
                    {/* The last slide waits for the host instead of closing on them. */}
                    {i === at && <b className={still ? '' : 'is-running'} onAnimationEnd={last ? undefined : next} />}
                  </i>
                ))}
              </div>
              <div className="lp-story-head">
                <span className="lp-story-face">{cover}</span>
                <strong>How to play</strong>
                <button type="button" onClick={close} aria-label="Close"><Icon name="close" size={24} /></button>
              </div>
              <Art key={`art${at}`}>{slide.art}</Art>
              <div className="lp-story-text" key={`text${at}`} aria-live="polite">
                <h2>{slide.title}</h2>
                <p>{slide.body}</p>
              </div>
              {slide.link && <a className="lp-btn lp-story-link" href={slide.link.href} onClick={close}>{slide.link.label}</a>}
            </div>
            <button type="button" className="lp-story-step" onClick={next} aria-label="Next"><Icon name="arrow" size={26} /></button>
          </div>
        )}
      </dialog>
    </>
  )
}
