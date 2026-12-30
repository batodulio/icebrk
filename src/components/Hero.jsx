import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { STARTER_QUESTIONS } from '../games/would-you-rather/types'
import CrackEdge from './CrackEdge.jsx'
import HowToPlayReel from './HowToPlayReel.jsx'
import Mascot from './Mascot.tsx'

// The real Would You Rather starter deck, minus the pairs too long for the bubble.
const QUESTIONS = STARTER_QUESTIONS.filter(([a, b]) => a.length + b.length <= 46)

const SHARDS = [
  { d: 'M0 0l14 4-6 12z', x: -120, y: -60, r: -200, c: '#8338EC' },
  { d: 'M0 0l18-3-4 15z', x: -56, y: -104, r: 160, c: '#FF7A1F' },
  { d: 'M0 0l10 10-14 4z', x: 20, y: -112, r: 240, c: '#FFD23F' },
  { d: 'M0 0l16 6-10 10z', x: 88, y: -34, r: -160, c: '#fff' },
  { d: 'M0 0l12-6 2 15z', x: 92, y: 60, r: 200, c: '#12B35B' },
  { d: 'M0 0l9 3-5 9z', x: -84, y: 24, r: 120, c: '#FF7A1F' },
  { d: 'M0 0l13 2-8 12z', x: 40, y: 104, r: -240, c: '#fff' },
]

export default function Hero() {
  // 0 = still just smiling; every tap after that breaks the ice again.
  const [taps, setTaps] = useState(0)
  const [question, setQuestion] = useState(null)
  const stageRef = useRef(null)

  const breakIce = () => {
    setTaps((n) => n + 1)
    setQuestion((prev) => {
      const pool = QUESTIONS.filter((q) => q !== prev)
      return pool[Math.floor(Math.random() * pool.length)]
    })
  }

  // The eyes follow the pointer around the hero.
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || !window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return
    let frame = 0
    const onMove = (e) => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const box = stage.getBoundingClientRect()
        const dx = e.clientX - (box.left + box.width / 2)
        const dy = e.clientY - (box.top + box.height / 2)
        const reach = Math.min(1, Math.hypot(dx, dy) / 300)
        const angle = Math.atan2(dy, dx)
        stage.style.setProperty('--look-x', `${Math.cos(angle) * reach * 9}px`)
        stage.style.setProperty('--look-y', `${Math.sin(angle) * reach * 7}px`)
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [])

  return (
    <section className="lp-hero" id="top">
      <div className="wrap lp-hero-inner">
        <div className="lp-hero-copy">
          <h1>Bonding made simple.</h1>
          <p>
            Pick a game, customize it to your group, and watch the room come alive.
            Just instant connection, no pakulo.
          </p>
          <div className="lp-actions">
            <a href="#games" className="lp-btn lp-btn-navy">Browse games</a>
            <Link to="/join" className="lp-btn lp-btn-white">Join a room</Link>
          </div>
          <HowToPlayReel />
        </div>

        <div className="lp-ice">
          <button
            type="button" ref={stageRef} onClick={breakIce}
            className={`lp-ice-btn${question ? ' is-asking' : ''}`}
            aria-label={question ? 'Break the ice again for another question' : 'Break the ice for a question'}
          >
            {/* Remounting on each tap replays the break. */}
            <Mascot key={taps} body="#fff">
              {SHARDS.map((s, i) => (
                <g key={i} transform="translate(160 66)">
                  <path className="lp-shard" d={s.d} fill={s.c}
                    style={{ '--x': `${s.x}px`, '--y': `${s.y}px`, '--r': `${s.r}deg` }} />
                </g>
              ))}
            </Mascot>
            {question && (
              <span className="lp-ice-question" key={`q${taps}`} aria-hidden="true">
                <small>Would you rather</small>
                <span>{question[0]}</span>
                <small>or</small>
                <span>{question[1]}?</span>
              </span>
            )}
          </button>
          <p className="lp-ice-hint">
            {question ? (
              <>Tap for another, or <Link to="/would-you-rather">play the full deck</Link></>
            ) : (
              'Tap the ice. It has a question for you.'
            )}
          </p>
          <p className="lp-sr" aria-live="polite">
            {question ? `Would you rather: ${question[0]}, or ${question[1]}?` : ''}
          </p>
        </div>
      </div>
      <CrackEdge color="#fff" />
    </section>
  )
}
