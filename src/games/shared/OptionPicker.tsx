import { useId } from 'react'

interface OptionPickerProps<V extends string | number> {
  label: string
  value: V
  options: { value: V; label: string; /** Color dots shown before the label. */ swatches?: string[] }[]
  onChange: (value: V) => void
}

/** Shared game setting: every choice in view, one tap to change it. */
export default function OptionPicker<V extends string | number>({ label, value, options, onChange }: OptionPickerProps<V>) {
  const name = useId()
  return (
    <fieldset className="option-picker">
      <legend>{label}</legend>
      <div>
        {options.map((o) => (
          <label key={o.value}>
            <input type="radio" name={name} value={o.value} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.swatches && <span className="option-swatches" aria-hidden="true">{o.swatches.map((c) => <i key={c} style={{ background: c }} />)}</span>}
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
