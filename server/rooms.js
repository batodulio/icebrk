// ============================================================================
// Brkout Rooms: players join a host's game from their phones with a
// 4-character code. No account is needed on either side.
//
//   POST   /api/rooms                     open a room              -> code, key
//   GET    /api/rooms/:code               is this room open?
//   GET    /api/rooms/:code/host          players and their answers    host key
//   PUT    /api/rooms/:code/state         what players' phones show    host key
//   DELETE /api/rooms/:code               close the room               host key
//   DELETE /api/rooms/:code/players/:id   remove a player              host key
//   POST   /api/rooms/:code/players       join with a name         -> id, key
//   GET    /api/rooms/:code/play          the state, and my answer   player key
//   PUT    /api/rooms/:code/play          save my profile or answer  player key
//   DELETE /api/rooms/:code/play          leave                      player key
//
// Keys travel in the x-room-key header, which another site cannot send without
// a CORS grant this API never gives. Phones and the host's screen poll these
// endpoints; Vercel runs many short-lived copies of this function, so
// everything a room knows lives in Postgres and nothing lives here.
//
// A player never receives another player's profile or answer. Whatever the
// room should see, the host's screen puts in the state.
// ============================================================================

import express from 'express'
import crypto from 'node:crypto'

// No vowels, so codes never spell anything, and no lookalikes (0/O, 1/I/L).
const CODE_ALPHABET = 'BCDFGHJKMNPQRSTVWXYZ23456789'
const CODE_PATTERN = /^[A-Z2-9]{4}$/
const MAX_PLAYERS = 50
const NAME_MAX = 20
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const UNIQUE_VIOLATION = '23505'
const FOREIGN_KEY_VIOLATION = '23503'

const newCode = () => Array.from({ length: 4 }, () => CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)]).join('')
const newKey = () => crypto.randomBytes(24).toString('base64url')
const hashKey = (key) => crypto.createHash('sha256').update(key).digest('hex')
const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value)

/** The caller's key, hashed the way it is stored; '' when there is none. */
function keyHash(req) {
  const key = req.get('x-room-key')
  return key && key.length <= 64 ? hashKey(key) : ''
}

/** Collapses whitespace and strips control characters; null when nothing usable is left. */
function cleanName(value) {
  if (typeof value !== 'string') return null
  const name = value.replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim()
  return name.length > 0 && name.length <= NAME_MAX ? name : null
}

export function registerRooms(app, { run, games, rateLimiter, createCounter, tooMany }) {
  // A whole venue can share one IP address, so polling is counted per key with
  // a generous ceiling per address on top.
  const perAddress = rateLimiter({ windowMs: 60_000, max: 4000, keyOf: (req) => req.ip ?? '' })
  const perKey = rateLimiter({ windowMs: 60_000, max: 240, keyOf: (req) => `${req.ip}:${keyHash(req)}` })
  const opening = rateLimiter({ windowMs: 15 * 60_000, max: 20 })
  // Wrong codes are what a guesser produces, so only those are counted here.
  const wrongCodes = createCounter({ windowMs: 10 * 60_000, max: 150 })

  const keyed = [perAddress, perKey]
  const validState = (state) => isObject(state) && (state.game === null || games.has(state.game))

  app.param('code', (req, res, next, value) => {
    const code = value.toUpperCase()
    if (!CODE_PATTERN.test(code)) return res.sendStatus(404)
    req.params.code = code
    return next()
  })

  /** Wraps a handler: never cached, and a database failure answers 503. */
  const handle = (name, handler) => async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    try {
      return await handler(req, res)
    } catch (error) {
      console.error(`${name} failed:`, error.message)
      return res.sendStatus(503)
    }
  }

  /** The open room with this code, or null. Also turns away anyone guessing codes. */
  async function findRoom(req, res) {
    const wait = wrongCodes.waitFor(req.ip)
    if (wait) {
      tooMany(res, wait)
      return null
    }
    const { data: room } = await run((db) =>
      db
        .from('rooms')
        .select('id')
        .eq('code', req.params.code)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle(),
    )
    if (!room) {
      wrongCodes.hit(req.ip)
      res.sendStatus(404)
    }
    return room
  }

  // ----- Host ---------------------------------------------------------------
  app.post('/api/rooms', opening, express.json({ limit: '32kb' }), handle('POST /api/rooms', async (req, res) => {
    if (!validState(req.body?.state)) return res.status(400).json({ error: 'Expected a game state' })
    await run((db) => db.from('rooms').delete().lt('expires_at', new Date().toISOString()))

    const key = newKey()
    for (let attempt = 1; ; attempt += 1) {
      const code = newCode()
      try {
        await run((db) => db.from('rooms').insert({ code, host_key_hash: hashKey(key), state: req.body.state }))
        return res.status(201).json({ code, key, now: Date.now() })
      } catch (error) {
        // Another room holds this code. Draw again.
        if (error.code !== UNIQUE_VIOLATION || attempt >= 6) throw error
      }
    }
  }))

  app.get('/api/rooms/:code/host', keyed, handle('GET /api/rooms/host', async (req, res) => {
    const { data: room } = await run((db) =>
      db
        .from('rooms')
        .select('room_players(id, name, profile, answer, answered_at, joined_at)')
        .eq('code', req.params.code)
        .eq('host_key_hash', keyHash(req))
        .gt('expires_at', new Date().toISOString())
        .maybeSingle(),
    )
    if (!room) return res.sendStatus(404)
    const players = room.room_players
      .sort((a, b) => Date.parse(a.joined_at) - Date.parse(b.joined_at))
      .map(({ id, name, profile, answer, answered_at: at }) => ({
        id, name, profile, answer, answeredAt: at ? Date.parse(at) : null,
      }))
    return res.json({ players, now: Date.now() })
  }))

  app.put('/api/rooms/:code/state', keyed, express.json({ limit: '32kb' }), handle('PUT /api/rooms/state', async (req, res) => {
    if (!validState(req.body?.state)) return res.status(400).json({ error: 'Expected a game state' })
    const { data } = await run((db) =>
      db
        .from('rooms')
        .update({ state: req.body.state })
        .eq('code', req.params.code)
        .eq('host_key_hash', keyHash(req))
        .gt('expires_at', new Date().toISOString())
        .select('id'),
    )
    return res.sendStatus(data.length > 0 ? 204 : 404)
  }))

  app.delete('/api/rooms/:code', keyed, handle('DELETE /api/rooms', async (req, res) => {
    await run((db) => db.from('rooms').delete().eq('code', req.params.code).eq('host_key_hash', keyHash(req)))
    return res.sendStatus(204)
  }))

  app.delete('/api/rooms/:code/players/:id', keyed, handle('DELETE /api/rooms/players', async (req, res) => {
    if (!UUID_PATTERN.test(req.params.id)) return res.sendStatus(404)
    const { data: room } = await run((db) =>
      db.from('rooms').select('id').eq('code', req.params.code).eq('host_key_hash', keyHash(req)).maybeSingle(),
    )
    if (!room) return res.sendStatus(404)
    await run((db) => db.from('room_players').delete().eq('id', req.params.id).eq('room_id', room.id))
    return res.sendStatus(204)
  }))

  // ----- Players ------------------------------------------------------------
  app.get('/api/rooms/:code', perAddress, handle('GET /api/rooms', async (req, res) => {
    const room = await findRoom(req, res)
    return room ? res.sendStatus(204) : undefined
  }))

  app.post('/api/rooms/:code/players', perAddress, express.json({ limit: '1kb' }), handle('POST /api/rooms/players', async (req, res) => {
    const name = cleanName(req.body?.name)
    if (!name) return res.status(400).json({ error: `Names are 1-${NAME_MAX} characters` })
    const room = await findRoom(req, res)
    if (!room) return undefined

    // Count, then insert. A photo finish can seat a player or two extra, which is harmless.
    const { count } = await run((db) =>
      db.from('room_players').select('id', { count: 'exact', head: true }).eq('room_id', room.id),
    )
    if ((count ?? 0) >= MAX_PLAYERS) return res.status(403).json({ error: 'Room is full' })

    const key = newKey()
    try {
      const { data: player } = await run((db) =>
        db.from('room_players').insert({ room_id: room.id, key_hash: hashKey(key), name }).select('id').single(),
      )
      return res.status(201).json({ id: player.id, name, key })
    } catch (error) {
      if (error.code === UNIQUE_VIOLATION) return res.status(409).json({ error: 'Name taken' })
      // The host closed the room a moment ago.
      if (error.code === FOREIGN_KEY_VIOLATION) return res.sendStatus(404)
      throw error
    }
  }))

  app.get('/api/rooms/:code/play', keyed, handle('GET /api/rooms/play', async (req, res) => {
    const { data: player } = await run((db) =>
      db
        .from('room_players')
        .select('id, name, profile, answer, rooms!inner(code, state, expires_at)')
        .eq('key_hash', keyHash(req))
        .maybeSingle(),
    )
    // Missing means the room closed or the host removed this player.
    if (!player || player.rooms.code !== req.params.code || Date.parse(player.rooms.expires_at) <= Date.now()) {
      return res.sendStatus(404)
    }
    const { id, name, profile, answer } = player
    return res.json({ state: player.rooms.state, you: { id, name, profile, answer }, now: Date.now() })
  }))

  app.put('/api/rooms/:code/play', keyed, express.json({ limit: '4kb' }), handle('PUT /api/rooms/play', async (req, res) => {
    const { profile, answer } = req.body ?? {}
    const change = {}
    if (profile !== undefined) {
      if (!isObject(profile)) return res.status(400).json({ error: 'Expected a profile object' })
      change.profile = profile
    }
    if (answer !== undefined) {
      if (!isObject(answer) || typeof answer.round !== 'string' || answer.round.length > 100) {
        return res.status(400).json({ error: 'Expected an answer with a round' })
      }
      change.answer = { round: answer.round, value: answer.value ?? null }
      // Stamped here, so the first buzz wins on the server's clock.
      change.answered_at = new Date().toISOString()
    }
    if (Object.keys(change).length === 0) return res.status(400).json({ error: 'Nothing to save' })

    const { data } = await run((db) => db.from('room_players').update(change).eq('key_hash', keyHash(req)).select('id'))
    return res.sendStatus(data.length > 0 ? 204 : 404)
  }))

  app.delete('/api/rooms/:code/play', keyed, handle('DELETE /api/rooms/play', async (req, res) => {
    await run((db) => db.from('room_players').delete().eq('key_hash', keyHash(req)))
    return res.sendStatus(204)
  }))
}
