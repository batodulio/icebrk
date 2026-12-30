import Mascot from './Mascot.tsx'

const SUN = '#FFD23F', PURPLE = '#8338EC', GREEN = '#12B35B', BLUE = '#1A56C4', SKY = '#1E9BE6', WHITE = '#FFFFFF'

// Cast so that everyone stands out from the orange behind them and from their neighbors.
const PEOPLE = [
  { body: PURPLE, chip: SUN, face: WHITE, mouth: 'laugh', squint: true },
  { body: WHITE, chip: SKY, mouth: 'smile' },
  { body: GREEN, chip: SUN, mouth: 'wow' },
  { body: SUN, chip: PURPLE, mouth: 'laugh', squint: true },
  { body: SKY, chip: WHITE, mouth: 'smile', squint: true },
  { body: BLUE, chip: SUN, face: WHITE, mouth: 'wow' },
  { body: WHITE, chip: GREEN, mouth: 'laugh', squint: true },
]

/** The people at the party. They hop under the pointer. */
export default function Crowd() {
  return (
    <div className="lp-crowd" aria-hidden="true">
      {PEOPLE.map((look, i) => <span key={i} style={{ '--i': i }}><Mascot {...look} /></span>)}
    </div>
  )
}
