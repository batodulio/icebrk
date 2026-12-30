import type { UseParticipantsResult } from '../shared/useParticipants'
import CustomizeLayout from '../shared/CustomizeLayout'
import OptionPicker from '../shared/OptionPicker'
import RosterEditor from '../shared/RosterEditor'
import ThemePicker from '../shared/ThemePicker'
import type { ColorThemeId } from '../shared/types'
import { SPIN_SECONDS_OPTIONS, type SpinSeconds } from './types'

interface CustomizeGameTabProps {
  roster: UseParticipantsResult
  /** Everyone on the wheel: typed names plus Brkout Room players. */
  playerCount: number
  spinSeconds: SpinSeconds
  onSpinSecondsChange: (value: SpinSeconds) => void
  themeId: ColorThemeId
  onThemeChange: (value: ColorThemeId) => void
  onPlay: () => void
}

/** Tab 1 — Customize Game: the shared roster editor plus the spin time and look. */
export default function CustomizeGameTab({ roster, playerCount, spinSeconds, onSpinSecondsChange, themeId, onThemeChange, onPlay }: CustomizeGameTabProps) {
  return (
    <CustomizeLayout
      ready={playerCount >= 2}
      summary={playerCount >= 2 ? `${playerCount} names on the wheel` : 'Add at least 2 names to spin'}
      onPlay={onPlay}
      settings={
        <>
          <OptionPicker
            label="Spin time" value={spinSeconds} onChange={onSpinSecondsChange}
            options={SPIN_SECONDS_OPTIONS.map((s) => ({ value: s, label: `${s} sec` }))}
          />
          <ThemePicker value={themeId} onChange={onThemeChange} />
        </>
      }
    >
      <RosterEditor roster={roster} />
    </CustomizeLayout>
  )
}
