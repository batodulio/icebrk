// Drawn scenes for the library tiles. Each one shows the game's own mechanic and
// has a single hover/roll reaction, driven from landing.css by the tile's state.

function wedge(i, n, r) {
  const at = (k) => {
    const a = (k / n) * Math.PI * 2 - Math.PI / 2
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`
  }
  return `M0 0L${at(i)}A${r} ${r} 0 0 1 ${at(i + 1)}Z`
}

const WHEEL = ['#FF7A1F', '#FFD23F', '#8338EC', '#FFFFFF', '#12B35B', '#FFD23F', '#1A56C4', '#FFFFFF']

function Roulette() {
  return (
    <svg viewBox="0 0 300 300">
      <g transform="translate(150 156)">
        <g className="art-wheel">
          <circle r="138" fill="#0B1F42" />
          {WHEEL.map((c, i) => <path key={i} d={wedge(i, 8, 124)} fill={c} />)}
          {WHEEL.map((_, i) => {
            const a = (i / 8) * Math.PI * 2 - Math.PI / 2
            return <circle key={i} cx={Math.cos(a) * 131} cy={Math.sin(a) * 131} r="4" fill="#fff" />
          })}
        </g>
        <circle r="24" fill="#fff" />
        <circle cx="-7" cy="-3" r="3" fill="#14315C" /><circle cx="7" cy="-3" r="3" fill="#14315C" />
        <path d="M-8 5Q0 13 8 5" fill="none" stroke="#14315C" strokeWidth="3.500" strokeLinecap="round" />
        <path className="art-pointer" d="M-15 -152H15L0 -116Z" fill="#fff" stroke="#fff" strokeWidth="8" strokeLinejoin="round" />
      </g>
    </svg>
  )
}

function WouldYouRather() {
  return (
    <div className="art-wyr">
      <span className="art-bubble art-a">Adobo every day</span>
      <span className="art-bubble art-b">Sinigang every day</span>
    </div>
  )
}

function Jeopardy() {
  return (
    <div className="art-jpd">
      {[100, 200, 300, 400].flatMap((v) => [0, 1, 2, 3].map((c) => (
        <span key={`${v}-${c}`} className={v === 200 && c === 1 ? 'is-flip' : v === 100 && c === 2 ? 'is-done' : ''}>{v}</span>
      )))}
    </div>
  )
}

const CARD = [[4, 22, 38, 51, 67], [11, 17, 44, 58, 73], [2, 29, null, 49, 61], [15, 20, 33, 55, 70], [7, 26, 41, 60, 64]]

function Bingo() {
  return (
    <div className="art-bingo">
      {'BINGO'.split('').map((l) => <b key={l}>{l}</b>)}
      {CARD.flatMap((row, r) => row.map((n, c) => (
        <span key={`${r}-${c}`} className={r === c ? 'is-hit' : ''} style={r === c ? { '--i': r } : undefined}>{n}</span>
      )))}
    </div>
  )
}

function TwoTruths() {
  return (
    <div className="art-ttl">
      <span className="art-bubble">I sing in a band</span>
      <span className="art-bubble is-lie">I have met a president</span>
      <span className="art-bubble">I have three cats</span>
    </div>
  )
}

function ScavengerHunt() {
  return (
    <svg viewBox="0 0 340 220">
      <g transform="rotate(-4 150 110)">
        <rect x="26" y="14" width="230" height="184" rx="22" fill="#fff" />
        {['Something yellow', 'A handwritten note', 'Something borrowed'].map((t, i) => (
          <g key={t} transform={`translate(46 ${34 + i * 50})`}>
            <rect width="30" height="30" rx="9" fill={i < 2 ? '#14315C' : '#CFEBFC'} />
            <path className={i === 2 ? 'art-tick is-late' : 'art-tick'} d="M8 16l5 5 9-11" fill="none" stroke={i < 2 ? '#FFD23F' : '#14315C'}
              strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            <text x="44" y="21" fontFamily="var(--font-body)" fontWeight="600" fontSize="15" fill="#14315C">{t}</text>
          </g>
        ))}
      </g>
      <g className="art-glass">
        <path d="M282 152l34 38" stroke="#14315C" strokeWidth="18" strokeLinecap="round" />
        <circle cx="252" cy="118" r="42" fill="#CFEBFC" fillOpacity=".55" stroke="#14315C" strokeWidth="12" />
        <path d="M228 108q8-16 24-16" fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      </g>
    </svg>
  )
}

const ART = {
  roulette: Roulette,
  'would-you-rather': WouldYouRather,
  jeopardy: Jeopardy,
  bingo: Bingo,
  'two-truths-and-a-lie': TwoTruths,
  'scavenger-hunt': ScavengerHunt,
}

export default function GameArt({ id }) {
  const Art = ART[id]
  return Art ? <div className="lp-art" aria-hidden="true"><Art /></div> : null
}
