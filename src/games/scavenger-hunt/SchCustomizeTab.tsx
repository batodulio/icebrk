import { useState } from 'react'
import CustomizeLayout from '../shared/CustomizeLayout'
import OptionPicker from '../shared/OptionPicker'
import ThemePicker from '../shared/ThemePicker'
import { parseNamesFromText } from '../shared/participants'
import type { ColorThemeId } from '../shared/types'
import { HUNT_MINUTES_OPTIONS, MAX_ITEMS, type HuntItem, type HuntMinutes } from './types'

interface SchCustomizeTabProps {
  items: HuntItem[]
  /** Adds one item, or several when a list is pasted. */
  onAdd: (texts: string[]) => void
  onUpdate: (id: string, text: string) => void
  onRemove: (id: string) => void
  onRestore: () => void
  onClear: () => void
  minutes: HuntMinutes
  onMinutesChange: (value: HuntMinutes) => void
  themeId: ColorThemeId
  onThemeChange: (value: ColorThemeId) => void
  onPlay: () => void
}

/**
 * Tab 1 — Customize Game: build the hunt list (starter items included, everything
 * editable) and set the countdown + look.
 */
export default function SchCustomizeTab({
  items,
  onAdd,
  onUpdate,
  onRemove,
  onRestore,
  onClear,
  minutes,
  onMinutesChange,
  themeId,
  onThemeChange,
  onPlay,
}: SchCustomizeTabProps) {
  const [draft, setDraft] = useState('')

  const isFull = items.length >= MAX_ITEMS
  const canAdd = !isFull && draft.trim().length > 0

  const commitDraft = () => {
    if (!canAdd) return
    onAdd([draft.trim()])
    setDraft('')
  }

  return (
    <CustomizeLayout
      ready={items.length > 0}
      summary={items.length > 0 ? `${items.length} ${items.length === 1 ? 'thing' : 'things'} to find` : 'Add something to find'}
      onPlay={onPlay}
      settings={
        <>
          <OptionPicker
            label="Hunt timer" value={minutes} onChange={onMinutesChange}
            options={HUNT_MINUTES_OPTIONS.map((m) => ({ value: m, label: m === 0 ? 'Untimed' : `${m} min` }))}
          />
          <ThemePicker value={themeId} onChange={onThemeChange} />
        </>
      }
    >
      <div className="customize-card">
        <div className="customize-card-head">
          <h3>Hunt list</h3>
          <span className="participant-count-badge">
            {items.length} / {MAX_ITEMS}
          </span>
        </div>
        <p className="customize-card-hint">
          What should the room go find? The starter list works indoors anywhere. Pasting a list adds every line.
        </p>
        <div className="wyr-add-row">
          <input
            className="wyr-add-input"
            placeholder="Something that sparks joy…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            aria-label="New hunt item"
            onKeyDown={(e) => e.key === 'Enter' && commitDraft()}
            onPaste={(e) => {
              const lines = parseNamesFromText(e.clipboardData.getData('text'))
              if (lines.length < 2) return
              e.preventDefault()
              onAdd(lines)
            }}
            disabled={isFull}
          />
        </div>
        <div className="customize-card-actions">
          <button type="button" className="btn btn-primary" onClick={commitDraft} disabled={!canAdd}>
            Add item
          </button>
          <button type="button" className="wyr-restore-btn" onClick={onRestore}>
            Use the starter list
          </button>
          <button type="button" className="wyr-clear-btn" onClick={onClear} disabled={items.length === 0}>
            Clear list
          </button>
          {isFull && <span className="customize-notice">The list holds {MAX_ITEMS}. Remove one to add another.</span>}
        </div>
      </div>

      <div className="wyr-question-list">
        {items.map((item, i) => (
          <div className="wyr-question-row" key={item.id}>
            <span className="wyr-q-num">{i + 1}</span>
            <input
              className="wyr-q-input"
              value={item.text}
              onChange={(e) => onUpdate(item.id, e.target.value)}
              aria-label={`Hunt item ${i + 1}`}
            />
            <button type="button" className="participant-remove" onClick={() => onRemove(item.id)} aria-label={`Remove item ${i + 1}`}>
              ×
            </button>
          </div>
        ))}
        {items.length === 0 && <p className="participant-empty">The hunt list is empty. Add items above or restore the starter list.</p>}
      </div>
    </CustomizeLayout>
  )
}
