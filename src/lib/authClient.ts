// Identity, as served by the /api/auth endpoints in server/app.js.
//
// Hosts sign up with a username and password. The server sets an HttpOnly
// session cookie that rides along with every same-origin request. The
// client never stores a token and never sends a user id.

export interface AuthUser {
  /** Stable identifier for the signed-in host (public.hosts.id). */
  id: string
  /** Their username, with the capitals they chose. Shown in the nav bar. */
  name: string
}

/**
 * Reads the current session. Returns null for signed-out visitors, which is a
 * normal state rather than an error — guests play with session-local state.
 */
export async function fetchCurrentUser(): Promise<AuthUser | null> {
  try {
    const response = await fetch('/api/auth/me', {
      credentials: 'same-origin',
      headers: { accept: 'application/json' },
    })
    // 204 signed out. Anything else unexpected is treated the same way.
    if (response.status !== 200) return null
    return (await response.json()) as AuthUser
  } catch {
    // Offline, or running `npm run dev` with no server behind it — treat it as
    // signed out so the app still works.
    return null
  }
}

/** Clears the session cookie on the server, where HttpOnly puts it out of the page's reach. */
export async function signOut(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' })
}

// Mirrors the server's rules, so the form can say what's wrong before a round trip.
export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,20}$/
export const USERNAME_HINT = '3 to 20 letters, numbers, or underscores'
export const PASSWORD_MIN = 8

/** A failed log-in or sign-up, with copy that is ready to show the host. */
export class AuthError extends Error {}

const STATUS_MESSAGES: Record<number, string> = {
  400: `Usernames use ${USERNAME_HINT}, and passwords need ${PASSWORD_MIN} or more characters.`,
  401: 'That username and password don\u2019t match. Check both and try again.',
  409: 'That username is taken. Pick another, or log in if it\u2019s yours.',
  429: 'That\u2019s a lot of tries. Wait 15 minutes, then try again.',
}
const FALLBACK_MESSAGE = 'We couldn\u2019t reach IceBrk sign-in. Try again in a moment.'

async function submitCredentials(path: string, username: string, password: string): Promise<AuthUser> {
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ username, password }),
    })
  } catch {
    throw new AuthError(FALLBACK_MESSAGE)
  }
  if (!response.ok) throw new AuthError(STATUS_MESSAGES[response.status] ?? FALLBACK_MESSAGE)
  return (await response.json()) as AuthUser
}

export function logIn(username: string, password: string): Promise<AuthUser> {
  return submitCredentials('/api/auth/login', username, password)
}

export function signUp(username: string, password: string): Promise<AuthUser> {
  return submitCredentials('/api/auth/signup', username, password)
}
