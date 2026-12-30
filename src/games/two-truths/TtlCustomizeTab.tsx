import type { UseParticipantsResult } from '../shared/useParticipants'
import CustomizeLayout from '../shared/CustomizeLayout'
import OptionPicker from '../shared/OptionPicker'
import RosterEditor from '../shared/RosterEditor'
import ThemePicker from '../shared/ThemePicker'
import type { ColorThemeId } from '../shared/types'
import { TTL_TIMER_OPTIONS, type TtlTimerSeconds } from './types'

interface TtlCustomizeTabProps {
  roster: UseParticipantsResult
  /** Everyone with a turn: typed names plus Brkout Room players. */
  playerCount: number
  timerSeconds: TtlTimerSeconds
  onTimerSecondsChange: (value: TtlTimerSeconds) => void
  themeId: ColorThemeId
  onThemeChange: (value: ColorThemeId) => void
  onPlay: () => void
}

/** Tab 1 — Customize Game: who's playing (each person gets one spotlight turn), the guessing timer, and the look. */
export default function TtlCustomizeTab({ roster, playerCount, timerSeconds, onTimerSecondsChange, themeId, onThemeChange, onPlay }: TtlCustomizeTabProps) {
  return (
    <CustomizeLayout
      ready={playerCount >= 2}
      summary={playerCount >= 2 ? `${playerCount} storytellers ready` : 'Add at least 2 storytellers'}
      onPlay={onPlay}
      settings={
        <>
          <OptionPicker
            label="Guessing timer" value={timerSeconds} onChange={onTimerSecondsChange}
            options={TTL_TIMER_OPTIONS.map((s) => ({ value: s, label: s === 0 ? 'Untimed' : `${s} sec` }))}
          />
          <ThemePicker value={themeId} onChange={onThemeChange} />
        </>
      }
    >
      <RosterEditor roster={roster} />
    </CustomizeLayout>
  )
}
