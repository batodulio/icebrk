// Bingo-specific types. Classic 75-ball bingo: the app is the caller, players mark
// the generated cards (printed, screenshotted, or copied by hand).

export const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'] as const

export const NUMBERS_PER_LETTER = 15

export const TOTAL_NUMBERS = BINGO_LETTERS.length * NUMBERS_PER_LETTER // 75

/** Column index (0=B … 4=O) for a called number. */
export function letterIndexFor(n: number): number {
  return Math.floor((n - 1) / NUMBERS_PER_LETTER)
}

export function callLabel(n: number): string {
  return `${BINGO_LETTERS[letterIndexFor(n)]}-${n}`
}

export type BingoCell = number | 'FREE'

export interface BingoCard {
  id: string
  /** 5 rows × 5 columns; column c draws from that letter's number range; center is FREE. */
  rows: BingoCell[][]
}

function sampleColumn(letterIndex: number, count: number, random: () => number): number[] {
  const low = letterIndex * NUMBERS_PER_LETTER + 1
  const pool = Array.from({ length: NUMBERS_PER_LETTER }, (_, i) => low + i)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, count)
}

export function generateCard(random: () => number = Math.random): BingoCard {
  const columns = BINGO_LETTERS.map((_, c) => sampleColumn(c, 5, random))
  const rows: BingoCell[][] = Array.from({ length: 5 }, (_, r) =>
    BINGO_LETTERS.map((_, c) => (r === 2 && c === 2 ? ('FREE' as const) : columns[c][r])),
  )
  return { id: crypto.randomUUID(), rows }
}

/**
 * The card one Brkout Room player holds in one game. The player's phone and the
 * host's screen each work it out from the same two ids, so the host can check a
 * BINGO without the phone sending a card.
 */
export function cardForPlayer(playerId: string, round: string): BingoCard {
  let seed = 2166136261
  for (const ch of `${playerId}/${round}`) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
  // mulberry32
  return generateCard(() => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  })
}

export function generateCards(count: number): BingoCard[] {
  return Array.from({ length: count }, () => generateCard())
}

export const CARD_COUNT_OPTIONS = [2, 4, 6, 8, 10, 12]

export const DEFAULT_CARD_COUNT = 4

/** 0 = manual calling only; otherwise auto-call a new number every N seconds. */
export type AutoCallSeconds = 0 | 5 | 8 | 12

export const AUTO_CALL_OPTIONS: AutoCallSeconds[] = [0, 5, 8, 12]

export const DEFAULT_AUTO_CALL: AutoCallSeconds = 0
