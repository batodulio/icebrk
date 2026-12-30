import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider.tsx'
import { soundManager } from '../games/shared/sound'
import Icon from './Icon.jsx'

const ROUND_SECONDS = 30

function HostTools() {
  const [left, setLeft] = useState(ROUND_SECONDS)
  const [running, setRunning] = useState(false)
  const [scores, setScores] = useState([3, 2])

  useEffect(() => {
    if (!running) return
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000)
    return () => clearInterval(id)
  }, [running])

  useEffect(() => {
    if (running && left === 0) {
      setRunning(false)
      soundManager.playTimerUp()
    }
  }, [running, left])

  const toggle = () => {
    soundManager.unlock()
    if (left === 0) setLeft(ROUND_SECONDS)
    setRunning((r) => !r)
  }
  const score = (team, by) => setScores((s) => s.map((v, i) => (i === team ? Math.max(0, v + by) : v)))

  return (
    <div className="lp-tools">
      <div className={`lp-timer${left <= 5 ? ' is-low' : ''}`}>
        <span className="lp-timer-fill" style={{ transform: `scaleX(${left / ROUND_SECONDS})` }} />
        <output role="timer" aria-label="Seconds left">{left === 0 ? 'Time!' : `0:${String(left).padStart(2, '0')}`}</output>
        <button type="button" className="lp-btn lp-btn-white lp-btn-sm" onClick={toggle}>
          {running ? 'Pause' : left === 0 ? 'Go again' : left < ROUND_SECONDS ? 'Resume' : 'Start timer'}
        </button>
      </div>
      {['Team Yelo', 'Team Init'].map((team, i) => (
        <div className="lp-score" key={team}>
          <span>{team}</span>
          <button type="button" aria-label={`Take a point from ${team}`} disabled={scores[i] === 0} onClick={() => score(i, -1)}><Icon name="minus" /></button>
          <output key={scores[i]} aria-label={`${team} score`}>{scores[i]}</output>
          <button type="button" aria-label={`Give ${team} a point`} onClick={() => score(i, 1)}><Icon name="plus" /></button>
        </div>
      ))}
    </div>
  )
}

function OwnQuestion() {
  const [a, setA] = useState('Karaoke with the boss')
  const [b, setB] = useState('Dance-off with HR')
  return (
    <div className="lp-own">
      <p>Would you rather</p>
      <label className="lp-own-a"><span className="lp-sr">First option</span>
        <textarea rows={2} maxLength={40} value={a} placeholder="Type something fun" onChange={(e) => setA(e.target.value)} />
      </label>
      <label className="lp-own-b"><span className="lp-sr">Second option</span>
        <textarea rows={2} maxLength={40} value={b} placeholder="Type its rival" onChange={(e) => setB(e.target.value)} />
      </label>
    </div>
  )
}

export default function ValueProps() {
  const { user } = useAuth()
  return (
    <section className="lp-why" id="why">
      <div className="wrap">
        <div className="lp-why-head">
          <h2>Everything you need, already built in</h2>
          <p className="lp-lede">Hosts focus on the people in the room. IceBrk handles the rest.</p>
        </div>

        <div className="lp-why-grid">
          <article className="lp-why-own">
            <div>
              <h3>Fully customizable</h3>
              <p>Swap in your own questions, your team&rsquo;s colors, your school&rsquo;s mascot. Go on, rewrite this one.</p>
            </div>
            <OwnQuestion />
          </article>

          <article className="lp-why-tools">
            <div>
              <h3>Built-in host tools</h3>
              <p>Timers, teams, and scores live right beside the game. These ones work.</p>
            </div>
            <HostTools />
          </article>

          <article className="lp-why-fast">
            <h3>Ready in minutes</h3>
            <p>Choose a game, drop in your group&rsquo;s details, and you&rsquo;re live.</p>
            <div className="lp-chat" aria-hidden="true">
              <span>Program starts in 5. May game ka ba?</span>
              <span>Already on the projector 😎</span>
            </div>
          </article>

          <article className="lp-why-save">
            <h3>Save it for next time</h3>
            <p>Pick a username and password, and IceBrk remembers your names, questions, boards, and colors in every game. Next game night, just hit play.</p>
            {!user && <Link className="lp-btn lp-btn-white" to="/login?new">Create a free account</Link>}
          </article>
        </div>
      </div>
    </section>
  )
}
