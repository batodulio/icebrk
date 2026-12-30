import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import logo from '../assets/icebrk-logo.svg'
import Mascot from '../components/Mascot'
import { useAuth } from './AuthProvider'
import { AuthError, PASSWORD_MIN, USERNAME_HINT, USERNAME_PATTERN } from '../lib/authClient'

/** Only a path on this site may follow a log-in. */
function safeNext(value: string | null): string {
  return value && /^\/(?![/\\])[\x21-\x7e]*$/.test(value) ? value : '/'
}

/**
 * /login. Log in or create an account with a username and password, switched in
 * place.
 *
 *   ?next=/jeopardy  where to go afterwards (the game the host came from)
 *   ?new             open on "Create account"
 *
 * Hosts already signed in go straight to `next`.
 */
export default function AuthPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user, loading, logIn, signUp } = useAuth()
  const next = safeNext(searchParams.get('next'))

  const [isSignup, setIsSignup] = useState(searchParams.has('new'))
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!loading && user) navigate(next, { replace: true })
  }, [loading, user, navigate, next])

  const switchTo = (signup: boolean) => {
    setIsSignup(signup)
    setError(null)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const name = username.trim()
    if (!USERNAME_PATTERN.test(name)) return setError(`Usernames use ${USERNAME_HINT}.`)
    if (isSignup && password.length < PASSWORD_MIN) return setError(`Passwords need ${PASSWORD_MIN} or more characters.`)

    setBusy(true)
    setError(null)
    try {
      await (isSignup ? signUp : logIn)(name, password)
      // The effect above moves the now signed-in host along.
    } catch (caught: unknown) {
      setError(caught instanceof AuthError ? caught.message : 'Something went wrong. Try again in a moment.')
      setBusy(false)
    }
  }

  return (
    <div className="auth-screen">
      <div className="nav">
        <div className="nav-inner">
          <Link className="brand" to="/" aria-label="IceBrk home">
            <img src={logo} alt="" width="124" height="36" />
          </Link>
          <div className="nav-actions">
            <Link className="nav-pill" to={next}>← Back to the games</Link>
          </div>
        </div>
      </div>

      <main className={`auth-hero${isSignup ? ' is-signup' : ''}`}>
        <div className="wrap auth-grid">
          <div className="auth-copy">
            <h1>{isSignup ? 'Set up once, host forever.' : 'Your games missed you.'}</h1>
            <p className="auth-sub">
              IceBrk remembers your names, questions, boards, and colors in every game,
              so next game night starts where you left off.
            </p>
            <div className="auth-crew" aria-hidden="true">
              <span><Mascot body="var(--sunshine)" chip="var(--energy-orange)" mouth="laugh" squint /></span>
              <span><Mascot body="var(--energy-orange)" chip="var(--sunshine)" mouth="wow" /></span>
              <span><Mascot body="var(--vitality-green)" chip="var(--white)" squint /></span>
            </div>
          </div>

          <div className="auth-card">
            <div className="auth-toggle" role="group" aria-label="Log in or create an account">
              <button type="button" aria-pressed={!isSignup} onClick={() => switchTo(false)}>Log in</button>
              <button type="button" aria-pressed={isSignup} onClick={() => switchTo(true)}>Create account</button>
            </div>

            {error && <p className="auth-error" role="alert">{error}</p>}

            <form className="auth-form" onSubmit={handleSubmit} noValidate>
              <label htmlFor="auth-username">Username</label>
              <div className="auth-field">
                <input
                  id="auth-username" name="username" type="text" autoComplete="username" autoCapitalize="none"
                  autoCorrect="off" spellCheck={false} maxLength={20} required value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-describedby={isSignup ? 'auth-username-hint' : undefined}
                />
              </div>
              {isSignup && <p className="auth-hint" id="auth-username-hint">{USERNAME_HINT}</p>}

              <label htmlFor="auth-password">Password</label>
              <div className="auth-field">
                <input
                  id="auth-password" name="password" type={showPassword ? 'text' : 'password'} data-password=""
                  autoComplete={isSignup ? 'new-password' : 'current-password'} maxLength={128} required value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-describedby={isSignup ? 'auth-password-hint' : undefined}
                />
                <button type="button" className="auth-show" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {isSignup && <p className="auth-hint" id="auth-password-hint">{PASSWORD_MIN} or more characters. Save it somewhere safe.</p>}

              <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>
                {busy ? 'One sec…' : isSignup ? 'Create my account' : 'Log in'}
              </button>
            </form>

            <Link className="auth-guest-link" to={next}>Keep playing as a guest</Link>
          </div>
        </div>
      </main>
    </div>
  )
}
