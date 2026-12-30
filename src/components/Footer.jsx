import { Link } from 'react-router-dom'
import logo from '../assets/icebrk-logo-dark.svg'

// Trimmed to one line each, in the hosts' own words.
const LOVE = [
  { text: 'Such a fun way to break the ice', author: 'Team Lead' },
  { text: 'The kids loved every round', author: 'Classroom Teacher' },
  { text: 'Easiest game night we have ever hosted', author: 'Friend Group Organizer' },
]

export default function Footer() {
  return (
    <footer className="lp-footer">
      <div className="wrap">
        <div className="lp-love">
          <h2>Why hosts love it</h2>
          <ul>
            {LOVE.map((q) => <li key={q.author}><q>{q.text}</q><span>{q.author}</span></li>)}
          </ul>
        </div>
        <img src={logo} alt="IceBrk" width="138" height="40" />
        <nav aria-label="Footer">
          <a href="#games">Games</a>
          <Link to="/join">Join a room</Link>
          <a href="#why">Why IceBrk</a>
          <a href="mailto:icebrkmnl@outlook.com">Contact</a>
        </nav>
        <p>© 2026 IceBrk. Bonding made simple.</p>
      </div>
    </footer>
  )
}
