import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthProvider.tsx'
import logo from '../assets/icebrk-logo.svg'
import Icon from './Icon.jsx'

const LINKS = [
  { id: 'games', label: 'Games' },
  { id: 'why', label: 'Why IceBrk' },
]

/** Id of the section currently crossing the middle of the screen. */
function useActiveSection() {
  const [active, setActive] = useState(null)
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(e.target.id)
          else setActive((current) => (current === e.target.id ? null : current))
        }
      },
      { rootMargin: '-45% 0px -54% 0px' },
    )
    LINKS.forEach(({ id }) => {
      const el = document.getElementById(id)
      if (el) observer.observe(el)
    })
    return () => observer.disconnect()
  }, [])
  return active
}

export default function Nav() {
  const { user, loading, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const active = useActiveSection()

  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header className="lp-nav">
      <div className="wrap lp-nav-inner">
        <a className="lp-logo" href="#top" aria-label="IceBrk home">
          <img src={logo} alt="" width="138" height="40" />
        </a>
        <nav id="lp-menu" className={`lp-nav-links${open ? ' is-open' : ''}`} aria-label="Main">
          {LINKS.map((l) => (
            <a key={l.id} href={`#${l.id}`} aria-current={active === l.id ? 'true' : undefined} onClick={() => setOpen(false)}>
              {l.label}
            </a>
          ))}
          <Link to="/join">Join a room</Link>
        </nav>
        <div className="lp-nav-actions">
          {!loading &&
            (user ? (
              <>
                <span className="lp-nav-user" title={user.name}>Hi, {user.name}</span>
                <button type="button" className="lp-btn lp-btn-quiet lp-btn-sm" onClick={signOut}>Log out</button>
              </>
            ) : (
              <Link className="lp-btn lp-btn-navy lp-btn-sm" to="/login">Log in</Link>
            ))}
          <button
            type="button" className="lp-menu-btn" aria-expanded={open} aria-controls="lp-menu"
            aria-label={open ? 'Close menu' : 'Open menu'} onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? 'close' : 'menu'} size={24} />
          </button>
        </div>
      </div>
    </header>
  )
}
