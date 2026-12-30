import { useEffect, useSyncExternalStore } from 'react'
import * as client from './roomClient'
import type { RoomPlayer, RoomView } from './views'

// The host's side of a Brkout Room. One room per browser tab, kept outside
// React so it follows the host from game to game: players join once and the
// same code works all night. The code and key sit in sessionStorage, so a
// refresh of the host's screen keeps the room too.

const POLL_MS = 1500
const RETRY_MS = 3000
const STORAGE_KEY = 'icebrk_host_room'

export interface HostRoomSnapshot {
  code: string | null
  players: RoomPlayer[]
  opening: boolean
  /** The last request failed; the loop keeps trying. */
  offline: boolean
  /** Why there is no room, when that needs saying. */
  notice: string | null
}

const CLOSED: HostRoomSnapshot = { code: null, players: [], opening: false, offline: false, notice: null }

let snapshot = CLOSED
let key = ''
let view: RoomView = { game: null }
let clockOffset = 0
let games = 0
let pollTimer = 0
let pushing = false
let unsent = false
const listeners = new Set<() => void>()

function set(change: Partial<HostRoomSnapshot>) {
  snapshot = { ...snapshot, ...change }
  listeners.forEach((notify) => notify())
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// Storage can be blocked outright (some private windows). The room still works
// there; it just ends with a refresh.
function remember(value: { code: string; key: string } | null) {
  try {
    if (value) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(value))
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* nothing to remember it with */
  }
}

try {
  const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null') as { code: string; key: string } | null
  if (saved?.code && saved.key) {
    key = saved.key
    snapshot = { ...CLOSED, code: saved.code }
    unsent = true
  }
} catch {
  /* start without a room */
}

function forget(notice: string | null = null) {
  window.clearTimeout(pollTimer)
  key = ''
  unsent = false
  remember(null)
  snapshot = { ...CLOSED, notice }
  listeners.forEach((notify) => notify())
}

const ended = (error: unknown) => error instanceof client.RoomError && error.status === 404

/** Sends the newest view. Calls that arrive while one is in flight collapse into a single follow-up. */
async function push() {
  const { code } = snapshot
  if (!code || pushing || !unsent) return
  const hostKey = key
  pushing = true
  unsent = false
  try {
    await client.saveState(code, hostKey, view)
  } catch (error) {
    // The poll loop notices a room that has ended and retries anything else.
    if (!ended(error)) unsent = true
  } finally {
    pushing = false
  }
  if (unsent && !snapshot.offline) window.setTimeout(() => void push(), 400)
}

async function poll() {
  window.clearTimeout(pollTimer)
  const { code } = snapshot
  if (!code || games === 0) return
  const hostKey = key
  let wait = POLL_MS
  try {
    const { players, now } = await client.fetchPlayers(code, hostKey)
    if (key !== hostKey) return
    clockOffset = now - Date.now()
    // Same players and answers: keep the old array so nothing re-renders.
    const same = JSON.stringify(players) === JSON.stringify(snapshot.players)
    if (!same || snapshot.offline) set({ players: same ? snapshot.players : players, offline: false })
    if (unsent) void push()
  } catch (error) {
    if (key !== hostKey) return
    if (ended(error)) return forget('That Brkout Room has wrapped up. Open a new one any time.')
    if (!snapshot.offline) set({ offline: true })
    wait = RETRY_MS
  }
  window.clearTimeout(pollTimer)
  if (games > 0) pollTimer = window.setTimeout(() => void poll(), wait)
}

export async function openHostRoom() {
  if (snapshot.code || snapshot.opening) return
  set({ opening: true, notice: null })
  try {
    const sent = JSON.stringify(view)
    const room = await client.openRoom(view)
    key = room.key
    clockOffset = room.now - Date.now()
    unsent = JSON.stringify(view) !== sent
    remember({ code: room.code, key: room.key })
    set({ code: room.code, opening: false, players: [] })
    void push()
    void poll()
  } catch (error) {
    const busy = error instanceof client.RoomError && error.status === 429
    set({
      opening: false,
      notice: busy ? 'That’s a lot of rooms! Wait a few minutes, then open another.' : 'We couldn’t reach the room service. Try again in a moment.',
    })
  }
}

/** Ends the room for everyone. Harmless when there is none. */
export function closeHostRoom() {
  const { code } = snapshot
  if (code) void client.closeRoom(code, key).catch(() => {})
  forget()
}

export function removeRoomPlayer(id: string) {
  const { code } = snapshot
  if (!code) return
  set({ players: snapshot.players.filter((p) => p.id !== id) })
  void client.removePlayer(code, key, id).catch(() => {})
}

/** The server's clock, which buzzers and answer times are measured on. */
export const roomNow = () => Date.now() + clockOffset

/** The open room and everyone in it. `players` is empty while there is no room, so games can use it unchecked. */
export function useHostRoom(): HostRoomSnapshot {
  return useSyncExternalStore(subscribe, () => snapshot)
}

/** Keeps players' phones showing `next` for as long as the calling game is on screen. */
export function usePublishToRoom(next: RoomView): void {
  const viewKey = JSON.stringify(next)

  useEffect(() => {
    view = JSON.parse(viewKey) as RoomView
    unsent = true
    void push()
  }, [viewKey])

  useEffect(() => {
    games += 1
    void poll()
    return () => {
      games -= 1
      if (games > 0) return
      window.clearTimeout(pollTimer)
      // Between games, phones show the waiting screen.
      view = { game: null }
      unsent = true
      void push()
    }
  }, [])
}
