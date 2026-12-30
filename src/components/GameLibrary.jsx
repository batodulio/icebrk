import { useState } from 'react'
import { Link } from 'react-router-dom'
import { GAME_CATALOG } from '../games/shared/gameCatalog'
import GameArt from './GameArt.jsx'
import Icon from './Icon.jsx'
import Mascot from './Mascot.tsx'

const VIBES = [
  { id: 'all', label: 'Everything' },
  { id: 'talk', label: 'Get talking', games: ['would-you-rather', 'two-truths-and-a-lie'] },
  { id: 'compete', label: 'Get competitive', games: ['jeopardy', 'bingo'] },
  { id: 'move', label: 'Get moving', games: ['scavenger-hunt', 'would-you-rather'] },
  { id: 'luck', label: 'Leave it to luck', games: ['roulette', 'bingo'] },
]

const gamesFor = (vibe) => {
  const ids = VIBES.find((v) => v.id === vibe).games
  return ids ? GAME_CATALOG.filter((g) => ids.includes(g.id)) : GAME_CATALOG
}

export default function GameLibrary() {
  const [vibe, setVibe] = useState('all')
  const matching = gamesFor(vibe)

  return (
    <section id="games" className="lp-games">
      <div className="wrap">
        <div className="lp-games-head">
          <h2>Choose the vibe</h2>
          <p>Six games, all free and playable right now.</p>
        </div>

        <div className="lp-games-bar">
          <div className="lp-vibes" role="group" aria-label="Filter games by vibe">
            {VIBES.map((v) => (
              <button key={v.id} type="button" aria-pressed={vibe === v.id} onClick={() => setVibe(v.id)}>
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <ul className="lp-tiles">
          {GAME_CATALOG.map((g) => {
            const dim = !matching.includes(g)
            return (
              <li key={g.id} className={`lp-tile-slot slot-${g.id}`} style={{ '--tile': g.color, '--on-tile': g.onColor }}>
                <Link to={`/${g.id}`} className={`lp-tile${dim ? ' is-dim' : ''}`}>
                  <GameArt id={g.id} />
                  <span className="lp-tile-text">
                    <strong>{g.title}</strong>
                    <span>{g.tagline}</span>
                  </span>
                  <span className="lp-tile-go"><Icon name="arrow" /></span>
                </Link>
              </li>
            )
          })}
          <li className="lp-tile-slot slot-suggest">
            <Link to="/suggest-a-game" className="lp-tile">
              <Mascot mouth="wow" className="lp-suggest-mascot" />
              <span className="lp-tile-text">
                <strong>Your game here</strong>
                <span>Got an idea? We&rsquo;re building the library together.</span>
              </span>
              <span className="lp-tile-go"><Icon name="arrow" /></span>
            </Link>
          </li>
        </ul>
      </div>
    </section>
  )
}
