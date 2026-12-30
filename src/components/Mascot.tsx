import type { CSSProperties, ReactNode } from 'react'

// The two shapes of the IceBrk mark, straight from "IceBrk Logo/SVG/IceBrk-mark.svg".
// CHIP is drawn where it fits the block; CSS moves it to its broken-off logo pose.
const BODY = 'M20 76C20 43.5 43.5 20 76 20L128 20C133.8 20 137 24.1 135.6 29.7L131.9 44.2C130.8 48.7 133 53.4 137.2 55.4L152.8 62.6C157 64.6 161 69.2 162.4 73.6L167.6 90.4C169 94.8 173.4 97.7 178 97.4L200 95.7C205.8 95.3 210 99.2 210 105L210 152.5C210 185.8 185.6 210 152 210L100 210C91.9 210 80.6 212.4 73.3 215.8L34.6 233.4C26.1 237.2 20 233.3 20 224Z'
const CHIP = 'M135.6 29.7C137 24.1 142.2 20 148 20L174 20C194.9 20 210 35.8 210 57.5L210 85C210 90.8 205.8 95.3 200 95.7L178 97.4C173.4 97.7 169 94.8 167.6 90.4L162.4 73.6C161 69.2 157 64.6 152.8 62.6L137.2 55.4C133 53.4 130.8 48.7 131.9 44.2Z'

const MOUTHS = {
  smile: <path className="mascot-line" d="M80 152C91 181 133 181 144 152" />,
  laugh: <path className="mascot-fill" d="M76 148Q112 158 148 148C148 200 76 200 76 148Z" />,
  wow: <ellipse className="mascot-fill" cx="112" cy="164" rx="14" ry="17" />,
}

export interface MascotLook {
  body?: string
  chip?: string
  /** Feature color; white on the dark bodies. */
  face?: string
  mouth?: keyof typeof MOUTHS
  squint?: boolean
}

interface MascotProps extends MascotLook {
  className?: string
  children?: ReactNode
}

/** The logo as a character: same geometry, with a face that can react. */
export default function Mascot({ body = '#1E9BE6', chip = '#FF7657', face = '#14315C', mouth = 'smile', squint = false, className = '', children }: MascotProps) {
  return (
    <svg className={`mascot ${className}`} viewBox="0 0 236 252" aria-hidden="true" focusable="false" style={{ '--face': face } as CSSProperties}>
      <g transform="translate(-8 8)">
        <g className="mascot-body">
          <path d={BODY} fill={body} />
          <g className="mascot-face">
            <g className="mascot-eyes">
              {squint ? (
                <>
                  <path className="mascot-line" d="M68 126Q82 108 96 126" />
                  <path className="mascot-line" d="M128 126Q142 108 156 126" />
                </>
              ) : (
                <>
                  <circle className="mascot-fill mascot-eye" cx="82" cy="122" r="11" />
                  <circle className="mascot-fill mascot-eye" cx="142" cy="122" r="11" />
                </>
              )}
            </g>
            {MOUTHS[mouth]}
          </g>
        </g>
        <path className="mascot-chip" d={CHIP} fill={chip} />
        {children}
      </g>
    </svg>
  )
}

const PEOPLE: MascotLook[] = [
  { body: 'var(--energy-orange)', chip: 'var(--sunshine)' },
  { body: 'var(--purple)', chip: 'var(--sunshine)', face: '#fff' },
  { body: 'var(--vitality-green)', chip: 'var(--sunshine)' },
  { body: 'var(--sunshine)', chip: 'var(--energy-orange)' },
  { body: 'var(--sky-blue)', chip: 'var(--energy-orange)' },
  { body: 'var(--ib-blue)', chip: 'var(--energy-orange)', face: '#fff' },
]
const MOODS: (keyof typeof MOUTHS)[] = ['smile', 'laugh', 'wow']

/** A player's own IceBrk character. The name decides the look, so it stays theirs in every game. */
export function PlayerAvatar({ name, mouth }: { name: string; mouth?: keyof typeof MOUTHS }) {
  let hash = 7
  for (const ch of name.trim().toLowerCase()) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0
  const mood = mouth ?? MOODS[(hash >>> 4) % MOODS.length]
  return <Mascot {...PEOPLE[hash % PEOPLE.length]} mouth={mood} squint={mood === 'laugh' || (hash >>> 7) % 3 === 0} className="player-avatar" />
}
