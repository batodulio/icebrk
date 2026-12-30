// Calls to /api/rooms (server/rooms.js). Same-origin like every other call; the
// room key, not the session cookie, says who is asking.
import type { RoomAnswer, RoomPlayer, RoomProfile, RoomView } from './views'

export const CODE_LENGTH = 4
export const NAME_MAX = 20

/** Uppercases and drops anything a code never contains, so pasted text and stray spaces still work. */
export const tidyCode = (text: string) => text.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, CODE_LENGTH)

/** `status` is the HTTP status, or 0 when the server could not be reached. */
export class RoomError extends Error {
  status: number

  constructor(status: number) {
    super(`Room request failed with ${status}`)
    this.status = status
  }
}

async function call(method: string, path: string, key?: string, body?: unknown): Promise<Response> {
  let response: Response
  try {
    response = await fetch(`/api/rooms${path}`, {
      method,
      credentials: 'same-origin',
      headers: {
        accept: 'application/json',
        ...(key && { 'x-room-key': key }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new RoomError(0)
  }
  if (!response.ok) throw new RoomError(response.status)
  return response
}

const read = async <T>(request: Promise<Response>) => (await (await request).json()) as T

// Host
export const openRoom = (state: RoomView) => read<{ code: string; key: string; now: number }>(call('POST', '', undefined, { state }))
export const fetchPlayers = (code: string, key: string) => read<{ players: RoomPlayer[]; now: number }>(call('GET', `/${code}/host`, key))
export const saveState = (code: string, key: string, state: RoomView) => call('PUT', `/${code}/state`, key, { state })
export const closeRoom = (code: string, key: string) => call('DELETE', `/${code}`, key)
export const removePlayer = (code: string, key: string, id: string) => call('DELETE', `/${code}/players/${id}`, key)

// Player
export interface Me {
  id: string
  name: string
  profile: RoomProfile | null
  answer: RoomAnswer | null
}
export const checkRoom = (code: string) => call('GET', `/${code}`)
export const joinRoom = (code: string, name: string) => read<{ id: string; name: string; key: string }>(call('POST', `/${code}/players`, undefined, { name }))
export const fetchPlay = (code: string, key: string) => read<{ state: RoomView; you: Me; now: number }>(call('GET', `/${code}/play`, key))
export const savePlay = (code: string, key: string, change: { profile?: RoomProfile; answer?: RoomAnswer }) => call('PUT', `/${code}/play`, key, change)
export const leaveRoom = (code: string, key: string) => call('DELETE', `/${code}/play`, key)
