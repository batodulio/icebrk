import { Link } from 'react-router-dom'
import Crowd from './Crowd.jsx'
import CrackEdge from './CrackEdge.jsx'

export default function FinalCta() {
  return (
    <section className="lp-final">
      <div className="wrap">
        <h2>Your next gathering deserves a memory worth keeping</h2>
        <p>Every game is free and ready in seconds.</p>
        <div className="lp-actions">
          <a href="#games" className="lp-btn lp-btn-navy">Start your first game</a>
          <Link to="/join" className="lp-btn lp-btn-white">Join a room</Link>
        </div>
      </div>
      <Crowd />
      <CrackEdge color="var(--deep)" />
    </section>
  )
}
