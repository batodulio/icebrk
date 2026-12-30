import type { BingoCard } from '../games/bingo/types'

// What the host's screen sends to players' phones, one shape per game. Anything
// in here can be read by every player, so secrets (a Jeopardy answer, the lie)
// go in only once the host has revealed them.

export type RoomView =
  | { game: null }
  | { game: 'roulette'; count: number; spinning: boolean; winner: string | null; winners: string[] }
  | {
      game: 'would-you-rather'
      round: string
      a: string
      b: string
      labelA: string
      labelB: string
      pick: 'a' | 'b' | null
    }
  | {
      game: 'jeopardy'
      teams: { id: string; name: string; score: number }[]
      clue: null | {
        round: string
        category: string
        points: number
        question: string
        hasPicture: boolean
        /** Server time when every buzzer unlocks at once. */
        armAt: number
        answer: string | null
      }
    }
  | { game: 'bingo'; round: string; called: number[]; winners: string[] }
  | {
      game: 'two-truths-and-a-lie'
      round: string
      teller: string | null
      statements: string[] | null
      /** Index of the lie, once the host reveals it. */
      lie: number | null
      verdict: 'fooled' | 'caught' | null
    }
  | { game: 'scavenger-hunt'; round: string; items: { id: string; text: string }[]; found: string[] }

export interface TtlStory {
  statements: string[]
  lie: number
}

/** Kept for as long as the player is in the room. */
export interface RoomProfile {
  team?: string
  story?: TtlStory
}

/** The latest vote, buzz, or claim. `round` ties it to one question, turn, or game. */
export interface RoomAnswer {
  round: string
  value: unknown
}

export interface RoomPlayer {
  id: string
  name: string
  profile: RoomProfile | null
  answer: RoomAnswer | null
  /** Server time of the latest answer. */
  answeredAt: number | null
}

/** This player's answer to one round, or null when their latest answer is for another. */
export function answerFor<T>(player: { answer: RoomAnswer | null }, round: string): T | null {
  return player.answer?.round === round ? (player.answer.value as T) : null
}

/** Phones could send anything; only a complete story counts. */
export function readStory(profile: RoomProfile | null): TtlStory | null {
  const story = profile?.story
  if (!story || !Array.isArray(story.statements) || story.statements.length !== 3) return null
  if (!story.statements.every((s) => typeof s === 'string' && s.trim())) return null
  return [0, 1, 2].includes(story.lie) ? story : null
}

export const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/** The typed roster plus everyone on their phones. A name on both counts once. */
export function withRoomPlayers<P extends { id: string; name: string }>(roster: P[], players: RoomPlayer[]) {
  const joined = players.filter((p) => !roster.some((r) => sameName(r.name, p.name)))
  return [...roster, ...joined.map(({ id, name }) => ({ id, name }))]
}

/** True when a row, column, or diagonal of the card is fully marked. */
export function hasLine(card: BingoCard, marked: ReadonlySet<number>): boolean {
  const hit = (r: number, c: number) => {
    const cell = card.rows[r][c]
    return cell === 'FREE' || marked.has(cell)
  }
  const five = [0, 1, 2, 3, 4]
  return (
    five.some((r) => five.every((c) => hit(r, c))) ||
    five.some((c) => five.every((r) => hit(r, c))) ||
    five.every((i) => hit(i, i)) ||
    five.every((i) => hit(i, 4 - i))
  )
}
