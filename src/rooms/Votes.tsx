import { PlayerAvatar } from '../components/Mascot'
import './rooms.css'

/** Who chose this, as faces with a count. Used on the arenas while a room is open. */
export default function Votes({ names, label = 'votes' }: { names: string[]; label?: string }) {
  return (
    <span className="room-votes" role="img" aria-label={`${names.length} ${label}${names.length ? `: ${names.join(', ')}` : ''}`}>
      <b>{names.length}</b>
      {names.slice(0, 10).map((name) => <PlayerAvatar key={name} name={name} mouth="laugh" />)}
    </span>
  )
}
