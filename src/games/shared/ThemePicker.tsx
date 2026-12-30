import OptionPicker from './OptionPicker'
import { COLOR_THEME_LIST } from './themes'
import type { ColorThemeId } from './types'

const OPTIONS = COLOR_THEME_LIST.map((t) => ({ value: t.id, label: t.label, swatches: t.colors.slice(0, 4) }))

export default function ThemePicker({ value, onChange }: { value: ColorThemeId; onChange: (value: ColorThemeId) => void }) {
  return <OptionPicker label="Color theme" value={value} options={OPTIONS} onChange={onChange} />
}
