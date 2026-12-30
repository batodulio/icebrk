import type { ReactNode } from 'react'

interface CustomizeLayoutProps {
  /** The game's OptionPickers. */
  settings: ReactNode
  /** One line on where the setup stands, e.g. "20 questions ready". */
  summary: string
  /** False while the game still needs something, which `summary` then says. */
  ready: boolean
  onPlay: () => void
  /** What the host writes: names, questions, boards. */
  children: ReactNode
}

/**
 * Shared Customize Game tab: content on the left, settings beside it, and the way
 * into the arena always in reach (it sticks to the bottom of a phone's screen).
 */
export default function CustomizeLayout({ settings, summary, ready, onPlay, children }: CustomizeLayoutProps) {
  return (
    <div className="customize-tab">
      <div className="customize-main">{children}</div>
      <aside className="customize-side" aria-label="Game settings">
        <div className="customize-settings">
          <h3 className="customize-settings-title">Game settings</h3>
          {settings}
        </div>
        <div className="customize-go">
          <p role="status">{summary}</p>
          <button type="button" className="btn btn-primary" disabled={!ready} onClick={onPlay}>Go to Play Arena</button>
        </div>
      </aside>
    </div>
  )
}
