import { query } from './db.server'
import { getJSON, setJSON, hIncrBy, hGetAll } from './cache.server'

export const MAX_GUESSES = 5
const TERM_TTL_SECONDS = 60 * 60 * 24 * 2 // 2 days
const STATS_TTL_SECONDS = 60 * 60 * 24 * 3 // 3 days

export interface TermRecord {
  id: number
  term: string
  category: string
  hints: string[]
}

export interface GuessRecord {
  guessNumber: number
  guessText: string
  overlapCount: number
}

export interface GameState {
  date: string
  category: string
  hints: string[]
  totalHints: number
  answerLength: number
  guesses: GuessRecord[]
  guessesRemaining: number
  solved: boolean
  answer?: string
  averageGuesses?: number
}

export function todayUTC(): string {
  return new Date().toISOString().slice(0, 10)
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '')
}

export function scoreGuess(guess: string, answer: string): number {
  const answerCounts = new Map<string, number>()
  for (const ch of normalize(answer)) {
    answerCounts.set(ch, (answerCounts.get(ch) ?? 0) + 1)
  }
  const guessCounts = new Map<string, number>()
  for (const ch of normalize(guess)) {
    guessCounts.set(ch, (guessCounts.get(ch) ?? 0) + 1)
  }
  let total = 0
  for (const [ch, count] of guessCounts) {
    total += Math.min(count, answerCounts.get(ch) ?? 0)
  }
  return total
}

function isCorrect(guess: string, answer: string): boolean {
  const normalized = normalize(guess)
  return normalized.length > 0 && normalized === normalize(answer)
}

async function loadTermFromDb(date: string): Promise<TermRecord | undefined> {
  const termResult = await query<{
    id: number
    term: string
    category: string
  }>(`SELECT id, term, category FROM terms WHERE active_date = $1`, [date])
  const row = termResult.rows[0]
  if (!row) return undefined

  const hintsResult = await query<{ hint_text: string }>(
    `SELECT hint_text FROM hints WHERE term_id = $1 ORDER BY hint_order ASC`,
    [row.id],
  )

  return {
    id: row.id,
    term: row.term,
    category: row.category,
    hints: hintsResult.rows.map((h) => h.hint_text),
  }
}

export async function getTodayTerm(): Promise<TermRecord> {
  const date = todayUTC()
  const cacheKey = `techpoint:term:${date}`
  const cached = await getJSON<TermRecord>(cacheKey)
  if (cached) return cached

  const record = await loadTermFromDb(date)
  if (!record) {
    throw new Error(
      `No active term for ${date} yet. Trigger POST /api/rotate (or seed via POST /api/seed) first.`,
    )
  }
  await setJSON(cacheKey, record, TERM_TTL_SECONDS)
  return record
}

async function getStats(date: string) {
  const stats = await hGetAll(`techpoint:stats:${date}`)
  const solvedCount = Number(stats.solvedCount ?? 0)
  const solvedGuessSum = Number(stats.solvedGuessSum ?? 0)
  return {
    average: solvedCount > 0 ? solvedGuessSum / solvedCount : undefined,
  }
}

export async function getGameState(playerId: string): Promise<GameState> {
  const term = await getTodayTerm()
  const date = todayUTC()

  const playerResult = await query<{ guesses_used: number; solved: boolean }>(
    `SELECT guesses_used, solved FROM player_games WHERE term_id = $1 AND player_id = $2`,
    [term.id, playerId],
  )
  const player = playerResult.rows[0]
  const guessesUsed = player?.guesses_used ?? 0
  const solved = player?.solved ?? false

  const guessesResult = await query<{
    guess_number: number
    guess_text: string
    overlap_count: number
  }>(
    `SELECT guess_number, guess_text, overlap_count FROM guesses
     WHERE term_id = $1 AND player_id = $2 ORDER BY guess_number ASC`,
    [term.id, playerId],
  )

  const revealedHints = Math.min(term.hints.length, guessesUsed + 1)
  const gameOver = solved || guessesUsed >= MAX_GUESSES
  const stats = await getStats(date)

  return {
    date,
    category: term.category,
    hints: term.hints.slice(0, revealedHints),
    totalHints: term.hints.length,
    answerLength: normalize(term.term).length,
    guesses: guessesResult.rows.map((g) => ({
      guessNumber: g.guess_number,
      guessText: g.guess_text,
      overlapCount: g.overlap_count,
    })),
    guessesRemaining: Math.max(0, MAX_GUESSES - guessesUsed),
    solved,
    answer: gameOver ? term.term : undefined,
    averageGuesses: stats.average,
  }
}

export async function submitPlayerGuess(
  playerId: string,
  guessText: string,
): Promise<GameState> {
  const trimmed = guessText.trim()
  if (!trimmed) {
    throw new Error('Guess cannot be empty.')
  }

  const term = await getTodayTerm()

  const existing = await query<{ guesses_used: number; solved: boolean }>(
    `SELECT guesses_used, solved FROM player_games WHERE term_id = $1 AND player_id = $2`,
    [term.id, playerId],
  )
  const guessesUsed = existing.rows[0]?.guesses_used ?? 0
  const alreadySolved = existing.rows[0]?.solved ?? false

  if (alreadySolved) {
    throw new Error("You've already solved today's term.")
  }
  if (guessesUsed >= MAX_GUESSES) {
    throw new Error('No guesses remaining today.')
  }

  const guessNumber = guessesUsed + 1
  const overlapCount = scoreGuess(trimmed, term.term)
  const solvedNow = isCorrect(trimmed, term.term)

  await query(
    `INSERT INTO guesses (term_id, player_id, guess_number, guess_text, overlap_count)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (term_id, player_id, guess_number) DO NOTHING`,
    [term.id, playerId, guessNumber, trimmed, overlapCount],
  )

  await query(
    `INSERT INTO player_games (term_id, player_id, guesses_used, solved, solved_at_guess, updated_at)
     VALUES ($1, $2, $3, $4, $5, now())
     ON CONFLICT (term_id, player_id)
     DO UPDATE SET guesses_used = $3, solved = $4, solved_at_guess = $5, updated_at = now()`,
    [term.id, playerId, guessNumber, solvedNow, solvedNow ? guessNumber : null],
  )

  const date = todayUTC()
  const statsKey = `techpoint:stats:${date}`
  if (guessesUsed === 0) {
    await hIncrBy(statsKey, 'playsCount', 1, STATS_TTL_SECONDS)
  }
  if (solvedNow) {
    await hIncrBy(statsKey, 'solvedCount', 1, STATS_TTL_SECONDS)
    await hIncrBy(statsKey, 'solvedGuessSum', guessNumber, STATS_TTL_SECONDS)
  }

  return getGameState(playerId)
}
