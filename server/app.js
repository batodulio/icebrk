// ============================================================================
// IceBrk — the API, as an Express app
//
// The same app runs in two places:
//   - on Vercel, as one Node.js function (api/index.js). vercel.json rewrites
//     every /api/* request to it; the built site in dist/ is served by
//     Vercel's CDN and never reaches this code.
//   - on your machine, under server/local.js, which also serves dist/.
//
// Routes:
//   /api/auth/*            username + password, and the session
//   /api/settings/:gameId  the two calls useCloudSync needs
//   /api/images            pictures hosts attach to Jeopardy clues
//   /api/rooms             Brkout Rooms, in server/rooms.js
//   /api/healthz           liveness, without touching the database
//
// Hosts sign up with a username and password, checked here against a scrypt
// hash in public.hosts. This app then issues its own signed session cookie,
// keyed on the host's id. Data lives in Supabase Postgres. The secrets involved, SESSION_SECRET and the Supabase
// secret key, are read from environment variables and never appear in the
// repo or the browser.
// ============================================================================

import express from 'express'
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { createClient } from '@supabase/supabase-js'
import { registerRooms } from './rooms.js'

const app = express()

// Vercel terminates TLS at its edge and sets X-Forwarded-For and
// X-Forwarded-Proto itself, overwriting anything a client sends. Trusting
// exactly one hop gives correct req.ip and req.protocol values there.
app.set('trust proxy', 1)
// Stop advertising the framework and version to anyone probing for known CVEs.
app.disable('x-powered-by')

// Security headers (CSP, HSTS, and the rest) are set for every response,
// static or API, by the "headers" block in vercel.json. server/local.js
// applies the same block, so there is one copy of them.

// ---------------------------------------------------------------------------
// Sessions
//
// The cookie holds { sub, name, exp } plus an HMAC-SHA256 over it, keyed by
// SESSION_SECRET. A browser can read its own cookie's payload in principle, but
// cannot alter it without breaking the signature, so the user id in it can be
// trusted. Being stateless, checking it costs no database round trip.
//
// Sign-out clears the cookie. A copied cookie stays valid until it expires,
// which is the trade for keeping session checks off the database.
// ---------------------------------------------------------------------------
const SESSION_COOKIE = 'icebrk_session'
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000
const SESSION_SECRET = process.env.SESSION_SECRET ?? ''
const sessionsEnabled = SESSION_SECRET.length >= 32

if (!sessionsEnabled) {
  console.warn('SESSION_SECRET is missing or shorter than 32 characters; sign-in stays off until it is set.')
}

// Host ids are uuids (public.hosts.id). A cookie carrying anything else (one
// signed before a database move, say) is treated as signed out.
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function sign(data) {
  return crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url')
}

function cookieOptions(req) {
  // req.secure is true on Vercel (trust proxy + X-Forwarded-Proto), and false
  // on http://localhost, where a Secure cookie would be dropped.
  return { httpOnly: true, secure: req.secure, sameSite: 'lax', path: '/' }
}

function issueSession(req, res, user) {
  const payload = Buffer.from(
    JSON.stringify({ sub: user.id, name: user.name, exp: Date.now() + SESSION_TTL_MS }),
  ).toString('base64url')
  res.cookie(SESSION_COOKIE, `${payload}.${sign(payload)}`, { ...cookieOptions(req), maxAge: SESSION_TTL_MS })
}

function readCookie(req, name) {
  const header = req.headers.cookie
  if (!header) return null
  for (const part of header.split(';')) {
    const eq = part.indexOf('=')
    if (eq !== -1 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim()
  }
  return null
}

/** The signed-in user as { id, name }, or null for a guest or a bad cookie. */
function readSession(req) {
  if (!sessionsEnabled) return null
  const token = readCookie(req, SESSION_COOKIE)
  if (!token) return null

  const [payload, mac] = token.split('.')
  if (!payload || !mac) return null
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(mac)
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    if (typeof session.sub !== 'string' || !UUID_PATTERN.test(session.sub)) return null
    if (typeof session.name !== 'string') return null
    if (!(session.exp > Date.now())) return null
    return { id: session.sub, name: session.name }
  } catch {
    return null
  }
}

function callerId(req) {
  return readSession(req)?.id ?? null
}

// ---------------------------------------------------------------------------
// Rate limiting, keyed by user id when signed in and by IP otherwise.
//
// The counts live in this function instance's memory. Vercel can run several
// instances at once, each counting on its own, so treat these limits as a
// brake on a runaway client rather than an exact quota. Exact limits would need
// a shared store such as Redis.
// ---------------------------------------------------------------------------
function createCounter({ windowMs, max }) {
  const hits = new Map()

  setInterval(() => {
    const now = Date.now()
    for (const [key, entry] of hits) {
      if (now > entry.resetAt) hits.delete(key)
    }
  }, windowMs).unref()

  return {
    /** Seconds until `key` may try again, or 0 while it still has budget. */
    waitFor(key) {
      const entry = hits.get(key)
      const now = Date.now()
      return entry && now <= entry.resetAt && entry.count >= max ? Math.ceil((entry.resetAt - now) / 1000) : 0
    },
    hit(key) {
      const entry = hits.get(key)
      const now = Date.now()
      if (!entry || now > entry.resetAt) hits.set(key, { count: 1, resetAt: now + windowMs })
      else entry.count += 1
    },
  }
}

function tooMany(res, wait) {
  res.setHeader('Retry-After', wait)
  return res.status(429).json({ error: 'Too many requests' })
}

function rateLimiter({ windowMs, max, keyOf = (req) => callerId(req) ?? req.ip ?? '' }) {
  const counter = createCounter({ windowMs, max })
  return function rateLimit(req, res, next) {
    const key = keyOf(req)
    const wait = counter.waitFor(key)
    if (wait) return tooMany(res, wait)
    counter.hit(key)
    return next()
  }
}

const rateLimit = rateLimiter({ windowMs: 60_000, max: 120 })
// Sign-up and log-in get a much tighter budget: each attempt runs scrypt, and a
// password guesser should run out of tries long before it runs out of guesses.
const authRateLimit = rateLimiter({ windowMs: 15 * 60_000, max: 20 })

// ---------------------------------------------------------------------------
// Database: Supabase Postgres, through supabase-js. Each query is an HTTPS
// request to Supabase's Data API, so there is no connection pool to exhaust
// when Vercel runs many copies of this function at once.
//
// The secret key bypasses Row Level Security, so it stays on the server: it
// is read only here, and the browser never talks to Supabase directly. RLS is
// switched on with no policies (db/supabase-schema.sql), so Supabase's public
// keys can read nothing. Every query below filters on the caller's own id;
// that filter is what keeps one host's rows away from another's.
// ---------------------------------------------------------------------------
const SUPABASE_URL = process.env.SUPABASE_URL ?? ''
const SUPABASE_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ''

const supabase =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      })
    : null

if (!supabase) {
  console.warn('SUPABASE_URL or SUPABASE_SECRET_KEY is not set; every database call answers 503 until both are.')
}

class DatabaseError extends Error {
  constructor({ message, code }) {
    super(message)
    this.code = code
  }
}

/**
 * Runs one supabase-js query. supabase-js reports failures in its result
 * rather than throwing, so this throws them instead, and each route's catch
 * turns that into a 503. A missing configuration throws the same way.
 */
async function run(buildQuery) {
  if (!supabase) throw new Error('Supabase is not configured')
  const result = await buildQuery(supabase)
  if (result.error) throw new DatabaseError(result.error)
  return result
}

// The six games that own a settings row. Anything else is rejected before it
// reaches the database, so game_id can never carry an unexpected value.
const GAMES = new Set([
  'roulette',
  'would-you-rather',
  'jeopardy',
  'bingo',
  'two-truths-and-a-lie',
  'scavenger-hunt',
])

const MAX_PAYLOAD_BYTES = 64 * 1024

// ---------------------------------------------------------------------------
// Passwords. scrypt ships with Node, so there is no native module to build.
// The stored string carries its own parameters and salt, so the cost can be
// raised later without invalidating existing hashes. N=2^15, r=8, p=3 is one of
// OWASP's recommended settings.
// ---------------------------------------------------------------------------
const scrypt = promisify(crypto.scrypt)
const SCRYPT_PARAMS = { N: 32768, r: 8, p: 3 }
const SCRYPT_MAXMEM = 64 * 1024 * 1024
const SCRYPT_KEYLEN = 64

async function hashPassword(password) {
  const salt = crypto.randomBytes(16)
  const hash = await scrypt(password.normalize('NFKC'), salt, SCRYPT_KEYLEN, { ...SCRYPT_PARAMS, maxmem: SCRYPT_MAXMEM })
  const { N, r, p } = SCRYPT_PARAMS
  return `scrypt$${N}$${r}$${p}$${salt.toString('base64')}$${hash.toString('base64')}`
}

async function verifyPassword(password, stored) {
  const [algorithm, N, r, p, salt, hash] = stored.split('$')
  if (algorithm !== 'scrypt' || !salt || !hash) return false
  const expected = Buffer.from(hash, 'base64')
  const actual = await scrypt(password.normalize('NFKC'), Buffer.from(salt, 'base64'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: SCRYPT_MAXMEM,
  })
  return crypto.timingSafeEqual(actual, expected)
}

// Checked against when a username is unknown, so a miss takes as long as a
// wrong password and response timing says nothing about which usernames exist.
let decoyHash = null
const getDecoyHash = () => (decoyHash ??= hashPassword(crypto.randomUUID()))

// Same rules the sign-up form shows. Usernames are stored lowercase, so
// "Batman" and "batman" are one account; the name shown keeps its capitals.
const USERNAME_PATTERN = /^[a-z0-9_]{3,20}$/
const PASSWORD_MIN = 8
const PASSWORD_MAX = 128

function readCredentials(body) {
  if (typeof body?.username !== 'string' || typeof body.password !== 'string') return null
  const displayName = body.username.trim()
  return { displayName, username: displayName.toLowerCase(), password: body.password }
}

const authJson = express.json({ limit: '4kb' })

// Postgres error codes, passed through by the Data API.
const UNIQUE_VIOLATION = '23505'
const FOREIGN_KEY_VIOLATION = '23503'

const authReady = () => sessionsEnabled && supabase !== null

app.get('/api/auth/me', rateLimit, (req, res) => {
  const user = readSession(req)
  res.setHeader('Cache-Control', 'no-store')
  if (!user) return res.sendStatus(204)
  return res.json(user)
})

app.post('/api/auth/signup', authRateLimit, authJson, async (req, res) => {
  if (!authReady()) return res.sendStatus(503)

  const credentials = readCredentials(req.body)
  if (!credentials) return res.status(400).json({ error: 'Expected a username and password' })
  const { displayName: name, username, password } = credentials
  if (!USERNAME_PATTERN.test(username)) {
    return res.status(400).json({ error: 'Usernames are 3-20 letters, numbers, or underscores' })
  }
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) {
    return res.status(400).json({ error: `Passwords are ${PASSWORD_MIN}-${PASSWORD_MAX} characters` })
  }

  try {
    const passwordHash = await hashPassword(password)
    const { data: row } = await run((db) =>
      db
        .from('hosts')
        .insert({ username, password_hash: passwordHash, display_name: name })
        .select('id')
        .single(),
    )
    const user = { id: row.id, name }
    issueSession(req, res, user)
    return res.status(201).json(user)
  } catch (error) {
    // The unique constraint decides, so two sign-ups racing for one name
    // cannot both win.
    if (error.code === UNIQUE_VIOLATION) return res.status(409).json({ error: 'Username taken' })
    console.error('POST /api/auth/signup failed:', error.message)
    return res.sendStatus(503)
  }
})

app.post('/api/auth/login', authRateLimit, authJson, async (req, res) => {
  if (!authReady()) return res.sendStatus(503)

  const credentials = readCredentials(req.body)
  if (!credentials) return res.status(400).json({ error: 'Expected a username and password' })
  const { username, password } = credentials
  // A name that breaks the rules cannot exist, so there is nothing to look up.
  if (!USERNAME_PATTERN.test(username) || password.length > PASSWORD_MAX) {
    return res.status(401).json({ error: 'Incorrect username or password' })
  }

  try {
    const { data: row } = await run((db) =>
      db.from('hosts').select('id, display_name, password_hash').eq('username', username).maybeSingle(),
    )
    const valid = await verifyPassword(password, row?.password_hash ?? (await getDecoyHash()))
    if (!row || !valid) return res.status(401).json({ error: 'Incorrect username or password' })

    await run((db) => db.from('hosts').update({ last_login_at: new Date().toISOString() }).eq('id', row.id))
    const user = { id: row.id, name: row.display_name }
    issueSession(req, res, user)
    return res.json(user)
  } catch (error) {
    console.error('POST /api/auth/login failed:', error.message)
    return res.sendStatus(503)
  }
})

app.post('/api/auth/logout', (req, res) => {
  res.clearCookie(SESSION_COOKIE, cookieOptions(req))
  return res.sendStatus(204)
})

// ---------------------------------------------------------------------------
// Settings API. One row per host per game, keyed on the id from the session
// cookie. Anything the client claims about identity is never read.
//
// SameSite=Lax keeps the session cookie off cross-site PUT and POST requests,
// and express.json only parses application/json, which a cross-site form
// cannot send. Between them, another site cannot write with a host's session.
// ---------------------------------------------------------------------------
app.get('/api/settings/:gameId', rateLimit, async (req, res) => {
  const userId = callerId(req)
  if (!userId) return res.sendStatus(401)
  if (!GAMES.has(req.params.gameId)) return res.sendStatus(404)

  try {
    const { data: row } = await run((db) =>
      db
        .from('game_settings')
        .select('payload')
        .eq('user_id', userId)
        .eq('game_id', req.params.gameId)
        .maybeSingle(),
    )

    if (!row) return res.sendStatus(204)
    res.setHeader('Cache-Control', 'no-store')
    return res.json(row.payload)
  } catch (error) {
    console.error('GET /api/settings failed:', error.message)
    return res.sendStatus(503)
  }
})

app.put('/api/settings/:gameId', rateLimit, express.json({ limit: '64kb' }), async (req, res) => {
  const userId = callerId(req)
  if (!userId) return res.sendStatus(401)
  if (!GAMES.has(req.params.gameId)) return res.sendStatus(404)

  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Expected a JSON object' })
  }
  if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > MAX_PAYLOAD_BYTES) return res.sendStatus(413)

  try {
    await run((db) =>
      db.from('game_settings').upsert(
        {
          user_id: userId,
          game_id: req.params.gameId,
          payload: req.body,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,game_id' },
      ),
    )
    return res.sendStatus(204)
  } catch (error) {
    // The account behind this cookie has been deleted: end the session.
    if (error.code === FOREIGN_KEY_VIOLATION) {
      res.clearCookie(SESSION_COOKIE, cookieOptions(req))
      return res.sendStatus(401)
    }
    console.error('PUT /api/settings failed:', error.message)
    return res.sendStatus(503)
  }
})

// ---------------------------------------------------------------------------
// Images API — pictures attached to Jeopardy clues ("guess the brand").
//
// The bytes live in public.clue_images, and the board JSON carries only the
// /api/images/<id> link this returns. That keeps every autosave small. An id
// never points at different bytes later, so browsers may cache each picture
// for good.
// ---------------------------------------------------------------------------
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_IMAGE_BYTES = 300 * 1024
const MAX_IMAGES_PER_USER = 150
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

// Reads the type from the file's own first bytes. Uploads must match what they
// claim to be, so nothing that is secretly HTML or script gets served back.
// SVG is left out on purpose: it can carry script.
function sniffImageType(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length >= 8 && buf.subarray(0, 8).equals(PNG_SIGNATURE)) return 'image/png'
  if (buf.length >= 12 && buf.toString('latin1', 0, 4) === 'RIFF' && buf.toString('latin1', 8, 12) === 'WEBP') {
    return 'image/webp'
  }
  if (buf.length >= 6 && /^GIF8[79]a$/.test(buf.toString('latin1', 0, 6))) return 'image/gif'
  return null
}

// The Data API carries bytea columns as text in Postgres's hex format: \x
// followed by two hex digits per byte.
const toBytea = (buf) => `\\x${buf.toString('hex')}`
const fromBytea = (text) => Buffer.from(text.startsWith('\\x') ? text.slice(2) : text, 'hex')

app.post(
  '/api/images',
  rateLimit,
  express.raw({ type: IMAGE_TYPES, limit: MAX_IMAGE_BYTES }),
  async (req, res) => {
    const userId = callerId(req)
    if (!userId) return res.sendStatus(401)

    // express.raw leaves req.body unset for any other content type.
    const declared = req.get('content-type')?.split(';')[0].trim().toLowerCase()
    const type = Buffer.isBuffer(req.body) ? sniffImageType(req.body) : null
    if (!type || type !== declared) {
      return res.status(415).json({ error: 'Expected a JPEG, PNG, WebP, or GIF image' })
    }

    try {
      // Count, then insert. Two uploads racing past the check can overshoot
      // the cap by a picture or two at worst, which is harmless.
      const { count } = await run((db) =>
        db.from('clue_images').select('id', { count: 'exact', head: true }).eq('user_id', userId),
      )
      if ((count ?? 0) >= MAX_IMAGES_PER_USER) return res.status(409).json({ error: 'Picture limit reached' })

      const { data: row } = await run((db) =>
        db
          .from('clue_images')
          .insert({ user_id: userId, content_type: type, data: toBytea(req.body) })
          .select('id')
          .single(),
      )
      return res.status(201).json({ url: `/api/images/${row.id}` })
    } catch (error) {
      console.error('POST /api/images failed:', error.message)
      return res.sendStatus(503)
    }
  },
)

app.get('/api/images/:id', rateLimit, async (req, res) => {
  const userId = callerId(req)
  if (!userId) return res.sendStatus(401)
  if (!UUID_PATTERN.test(req.params.id)) return res.sendStatus(404)

  try {
    const { data: row } = await run((db) =>
      db
        .from('clue_images')
        .select('content_type, data')
        .eq('id', req.params.id)
        .eq('user_id', userId)
        .maybeSingle(),
    )
    if (!row) return res.sendStatus(404)

    // private: only this host's browser may cache it, never a shared proxy.
    res.setHeader('Cache-Control', 'private, max-age=31536000, immutable')
    return res.type(row.content_type).send(fromBytea(row.data))
  } catch (error) {
    console.error('GET /api/images failed:', error.message)
    return res.sendStatus(503)
  }
})

app.delete('/api/images/:id', rateLimit, async (req, res) => {
  const userId = callerId(req)
  if (!userId) return res.sendStatus(401)
  if (!UUID_PATTERN.test(req.params.id)) return res.sendStatus(404)

  try {
    await run((db) => db.from('clue_images').delete().eq('id', req.params.id).eq('user_id', userId))
    return res.sendStatus(204)
  } catch (error) {
    console.error('DELETE /api/images failed:', error.message)
    return res.sendStatus(503)
  }
})

registerRooms(app, { run, games: GAMES, rateLimiter, createCounter, tooMany })

// Liveness check that deliberately avoids touching the database.
app.get('/api/healthz', (_req, res) => res.json({ status: 'ok' }))

// An unmatched /api path is a 404, never the HTML shell — otherwise a typo'd
// endpoint returns 200 with a page, and the client parses it as data. Other
// paths fall through: on Vercel none arrive here, and locally server/local.js
// serves the site after this app.
app.use((req, res, next) => {
  if (req.path === '/api' || req.path.startsWith('/api/')) return res.sendStatus(404)
  return next()
})

// Last-resort handler: log the detail, tell the client nothing useful. Client
// errors raised by middleware, such as malformed JSON from express.json, keep
// their 4xx status instead of being reported as a server fault.
app.use((error, _req, res, _next) => {
  console.error('Unhandled error:', error.message)
  const status = error.status >= 400 && error.status < 500 ? error.status : 500
  res.sendStatus(status)
})

export default app
