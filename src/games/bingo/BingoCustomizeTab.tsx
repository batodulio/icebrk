import CustomizeLayout from '../shared/CustomizeLayout'
import OptionPicker from '../shared/OptionPicker'
import ThemePicker from '../shared/ThemePicker'
import { COLOR_THEMES, wedgeTextColor } from '../shared/themes'
import type { ColorThemeId } from '../shared/types'
import { AUTO_CALL_OPTIONS, BINGO_LETTERS, CARD_COUNT_OPTIONS, type AutoCallSeconds, type BingoCard } from './types'

interface BingoCustomizeTabProps {
  cards: BingoCard[]
  cardCount: number
  onCardCountChange: (count: number) => void
  onRegenerate: () => void
  autoCallSeconds: AutoCallSeconds
  onAutoCallChange: (value: AutoCallSeconds) => void
  themeId: ColorThemeId
  onThemeChange: (value: ColorThemeId) => void
  onPlay: () => void
}

/**
 * Tab 1 — Customize Game: generate player cards (print or screenshot them for the
 * room) and set the calling pace + look.
 */
export default function BingoCustomizeTab({
  cards,
  cardCount,
  onCardCountChange,
  onRegenerate,
  autoCallSeconds,
  onAutoCallChange,
  themeId,
  onThemeChange,
  onPlay,
}: BingoCustomizeTabProps) {
  const theme = COLOR_THEMES[themeId]

  return (
    <CustomizeLayout
      ready
      summary="Ready to call numbers"
      onPlay={onPlay}
      settings={
        <>
          <OptionPicker
            label="Calling pace" value={autoCallSeconds} onChange={onAutoCallChange}
            options={AUTO_CALL_OPTIONS.map((s) => ({ value: s, label: s === 0 ? 'I’ll tap' : `Every ${s} sec` }))}
          />
          <OptionPicker
            label="Paper cards" value={cardCount} onChange={onCardCountChange}
            options={CARD_COUNT_OPTIONS.map((n) => ({ value: n, label: String(n) }))}
          />
          <ThemePicker value={themeId} onChange={onThemeChange} />
        </>
      }
    >
      <div className="customize-card bng-print">
        <div className="customize-card-head">
          <h3>Paper cards</h3>
          <span className="participant-count-badge">{cards.length} cards</span>
        </div>
        <p className="customize-card-hint">
          For players going without a phone. Print these, or send a screenshot to the group.
        </p>
        <div className="customize-card-actions">
          <button type="button" className="btn btn-primary" onClick={onRegenerate}>
            Deal fresh cards
          </button>
          <button type="button" className="btn btn-sky" onClick={() => window.print()}>
            Print cards
          </button>
        </div>
        <div className="bng-card-grid">
          {cards.map((card, cardIndex) => (
            <div className="bng-card" key={card.id}>
              <div className="bng-card-title">Card {cardIndex + 1}</div>
              <div className="bng-card-table">
                {BINGO_LETTERS.map((letter, i) => (
                  <div className="bng-card-letter" key={letter} style={{ background: theme.colors[i % theme.colors.length], color: wedgeTextColor(theme, theme.colors[i % theme.colors.length]) }}>
                    {letter}
                  </div>
                ))}
                {card.rows.map((row, r) =>
                  row.map((cell, c) => (
                    <div className={`bng-card-cell ${cell === 'FREE' ? 'free' : ''}`} key={`${r}-${c}`}>
                      {cell === 'FREE' ? '★' : cell}
                    </div>
                  )),
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </CustomizeLayout>
  )
}
