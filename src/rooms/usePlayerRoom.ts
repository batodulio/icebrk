import { useCallback, useEffect, useRef, useState } from 'react'
import * as client from './roomClient'
import type { RoomProfile, RoomView } from './views'

const POLL_MS = 2000
const STORAGE_KEY = 'icebrk_player'

export interface Seat {
  code: string
  key: string
}

/** The seat this phone holds, so a refresh or a locked screen comes straight back to the game. */
export function loadSeat(): Seat | null {
  try {
    const seat = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Seat | null
    return seat?.code && seat.key ? seat : null
  } catch {
    return null
  }
}

export function saveSeat(seat: Seat | null) {
  try {
    if (seat) localStorage.setItem(STORAGE_KEY, JSON.stringify(seat))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* storage is blocked; the seat lasts until this page closes */
  }
}

export interface PlayerRoom {
  view: RoomView | null
  me: client.Me | null
  offline: boolean
  /** Phone time to server time. */
  now: () => number
  /** Resolves to false when it could not be saved. */
  sendAnswer: (round: string, value: unknown) => Promise<boolean>
  sendProfile: (change: RoomProfile) => Promise<boolean>
}

/** Follows one room from a player's phone. `onEnded` fires when the room closes or the host removes them. */
export function usePlayerRoom(seat: Seat, onEnded: () => void): PlayerRoom {
  const [view, setView] = useState<RoomView | null>(null)
  const [me, setMe] = useState<client.Me | null>(null)
  const [offline, setOffline] = useState(false)
  const offset = useRef(0)
  // Bumped around every save, so a poll that started before it can't put the old answer back.
  const saves = useRef(0)
  const meRef = useRef(me)
  meRef.current = me
  const endedRef = useRef(onEnded)
  endedRef.current = onEnded
  const { code, key } = seat

  useEffect(() => {
    let stopped = false
    let timer = 0

    const poll = async () => {
      window.clearTimeout(timer)
      const startedAt = saves.current
      try {
        const next = await client.fetchPlay(code, key)
        if (stopped) return
        offset.current = next.now - Date.now()
        setView((old) => (JSON.stringify(old) === JSON.stringify(next.state) ? old : next.state))
        if (startedAt === saves.current) setMe((old) => (JSON.stringify(old) === JSON.stringify(next.you) ? old : next.you))
        setOffline(false)
      } catch (error) {
        if (stopped) return
        if (error instanceof client.RoomError && error.status === 404) return endedRef.current()
        setOffline(true)
      }
      window.clearTimeout(timer)
      if (!document.hidden) timer = window.setTimeout(() => void poll(), POLL_MS)
    }

    // A locked or switched-away phone stops asking, and catches up the moment it is back.
    const onVisible = () => {
      if (!document.hidden) void poll()
    }
    document.addEventListener('visibilitychange', onVisible)
    void poll()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [code, key])

  // Shows the choice right away and takes it back if it could not be saved.
  const save = useCallback(async (change: { profile?: RoomProfile; answer?: client.Me['answer'] }) => {
    const before = meRef.current
    if (!before) return false
    const mine = (saves.current += 1)
    setMe({ ...before, ...change })
    try {
      await client.savePlay(code, key, { profile: change.profile, answer: change.answer ?? undefined })
      saves.current += 1
      setOffline(false)
      return true
    } catch (error) {
      if (error instanceof client.RoomError && error.status === 404) endedRef.current()
      if (saves.current === mine) setMe(before)
      setOffline(true)
      return false
    }
  }, [code, key])

  const sendAnswer = useCallback((round: string, value: unknown) => save({ answer: { round, value } }), [save])
  const sendProfile = useCallback((change: RoomProfile) => save({ profile: { ...meRef.current?.profile, ...change } }), [save])
  const now = useCallback(() => Date.now() + offset.current, [])

  return { view, me, offline, now, sendAnswer, sendProfile }
}
