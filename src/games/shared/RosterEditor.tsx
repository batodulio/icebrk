import { PlayerAvatar } from '../../components/Mascot'
import { useHostRoom } from '../../rooms/hostRoom'
import { sameName } from '../../rooms/views'
import type { UseParticipantsResult } from './useParticipants'

interface RosterEditorProps {
  roster: UseParticipantsResult
}

/**
 * Shared "who's playing" editor. The textarea is the roster: every keystroke and
 * paste syncs the participant list instantly — no add button. The players beside
 * it mirror the list; removing one also deletes its line from the textarea.
 * Players in a Brkout Room join by themselves and are listed after the typed names.
 */
export default function RosterEditor({ roster }: RosterEditorProps) {
  const { players } = useHostRoom()
  const joined = players.filter((p) => !roster.participants.some((r) => sameName(r.name, p.name)))
  const twice = roster.participants.find((p, i) => roster.participants.findIndex((q) => sameName(q.name, p.name)) < i)

  return (
    <div className="customize-card roster-card">
      <div className="customize-card-head">
        <h3>Who’s playing?</h3>
        <span className="participant-count-badge">
          {roster.count} / {roster.max}
        </span>
      </div>
      <div className="roster-split">
        <div>
          <label className="customize-card-hint" htmlFor="roster-names">Type or paste names, one per line.</label>
          <textarea
            id="roster-names"
            className="paste-textarea"
            placeholder={'John\nSarah\nMichael\nAshley'}
            value={roster.text}
            onChange={(e) => roster.setText(e.target.value)}
            rows={9}
            spellCheck={false}
          />
          {roster.overflow > 0 && (
            <p className="customize-notice">
              This game seats {roster.max}. The last {roster.overflow} name{roster.overflow > 1 ? 's' : ''} will sit this one out.
            </p>
          )}
          {twice && <p className="customize-notice">{twice.name} is on the list twice. Add an initial to tell them apart.</p>}
        </div>

        <div className="participant-grid">
          {roster.participants.map((p) => (
            <div className="participant-card" key={p.id}>
              <PlayerAvatar name={p.name} />
              <span className="participant-name-label">{p.name}</span>
              <button type="button" className="participant-remove" onClick={() => roster.remove(p.id)} aria-label={`Remove ${p.name}`}>
                ×
              </button>
            </div>
          ))}
          {joined.map((p) => (
            <div className="participant-card is-joined" key={p.id}>
              <PlayerAvatar name={p.name} />
              <span className="participant-name-label">{p.name}</span>
              <small>in the room</small>
            </div>
          ))}
          {roster.participants.length + joined.length === 0 && (
            <p className="participant-empty">Your players show up here. Open a Brkout Room and they can add themselves.</p>
          )}
        </div>
      </div>
    </div>
  )
}
