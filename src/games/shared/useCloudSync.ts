import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useAuth } from '../../auth/AuthProvider'
import { loadGameSettings, saveGameSettings, saveGameSettingsBeacon } from '../../lib/apiClient'

const SAVE_DEBOUNCE_MS = 900
const RETRY_MS = 5000

// ---------------------------------------------------------------------------
// Save status of the one game on screen, shown in its header by GameShell.
// ---------------------------------------------------------------------------
export type SaveStatus = 'idle' | 'loading' | 'load-failed' | 'saving' | 'saved' | 'save-failed' | 'expired'

let status: SaveStatus = 'idle'
const listeners = new Set<() => void>()

function setStatus(next: SaveStatus) {
  status = next
  listeners.forEach((notify) => notify())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSaveStatus(): SaveStatus {
  return useSyncExternalStore(subscribe, () => status)
}

/**
 * Keeps a signed-in host's game setup synced to their row in Supabase, through
 * the /api/settings endpoints in server/app.js. On mount it loads any existing
 * row and hands it to `onLoad`; only once that load has succeeded may autosave
 * run, so a saved setup is never overwritten by fresh defaults. A failed load
 * or save is retried until it goes through. After that, every change to `data`
 * is autosaved, debounced. Signed-out hosts no-op entirely.
 *
 * `gameId` is the module's route id — 'roulette', 'jeopardy', and so on — which
 * is also the id the API validates against its allowlist.
 */
export function useCloudSync<Row extends object>(
  gameId: string,
  data: Row,
  onLoad: (row: Row) => void,
) {
  const { user } = useAuth()
  const userId = user?.id ?? null
  const onLoadRef = useRef(onLoad)
  onLoadRef.current = onLoad
  const [loadedFor, setLoadedFor] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) {
      setStatus('idle')
      return
    }
    let cancelled = false
    let retry = 0

    const load = () => {
      loadGameSettings<Row>(gameId)
        .then((row) => {
          if (cancelled) return
          if (row) onLoadRef.current(row)
          setLoadedFor(userId)
        })
        .catch((error: unknown) => {
          if (cancelled) return
          console.error(`[useCloudSync] failed to load ${gameId}:`, error)
          setStatus('load-failed')
          retry = window.setTimeout(load, RETRY_MS)
        })
    }
    setStatus('loading')
    load()

    return () => {
      cancelled = true
      window.clearTimeout(retry)
    }
  }, [gameId, userId])

  // Always-current snapshot of what should be saved, so a flush triggered from
  // outside the debounce effect (unmount) can't grab a stale closure.
  const dataRef = useRef(data)
  dataRef.current = data
  const userIdRef = useRef(userId)
  userIdRef.current = userId
  const gameIdRef = useRef(gameId)
  gameIdRef.current = gameId
  const pendingRef = useRef(false)

  const dataKey = JSON.stringify(data)
  useEffect(() => {
    if (!userId || loadedFor !== userId) return
    let superseded = false
    let handle = 0

    const save = () => {
      saveGameSettings(gameId, dataRef.current)
        .then((saved) => {
          if (superseded) return
          pendingRef.current = false
          setStatus(saved ? 'saved' : 'expired')
        })
        .catch((error: unknown) => {
          console.error(`[useCloudSync] failed to save ${gameId}:`, error)
          if (superseded) return
          setStatus('save-failed')
          handle = window.setTimeout(save, RETRY_MS)
        })
    }

    pendingRef.current = true
    setStatus('saving')
    handle = window.setTimeout(save, SAVE_DEBOUNCE_MS)

    return () => {
      superseded = true
      window.clearTimeout(handle)
    }
  }, [gameId, userId, loadedFor, dataKey])

  // A host who types a name and at once leaves the game, closes the tab, or
  // refreshes would lose that edit, because the pending write above is cancelled
  // or never fires. Flush it on the way out instead of dropping it.
  useEffect(() => {
    const flush = () => {
      if (pendingRef.current && userIdRef.current) {
        pendingRef.current = false
        saveGameSettingsBeacon(gameIdRef.current, dataRef.current)
      }
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])
}
