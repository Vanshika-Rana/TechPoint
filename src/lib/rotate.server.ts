import { query } from './db.server'
import { setJSON } from './cache.server'
import { todayUTC } from './game.server'

const TERM_TTL_SECONDS = 60 * 60 * 24 * 2 // 2 days

export interface RotateResult {
  rotated: boolean
  term?: string
  date: string
}

/**
 * Idempotent: safe to call more than once on the same day (container start,
 * manual trigger, daily crontab): no-ops once today's term is set.
 */
export async function rotateDailyTerm(): Promise<RotateResult> {
  const date = todayUTC()

  const already = await query<{ id: number; term: string }>(
    `SELECT id, term FROM terms WHERE active_date = $1`,
    [date],
  )
  if (already.rows[0]) {
    return { rotated: false, term: already.rows[0].term, date }
  }

  // Prefer an unused term; once the seed pool is exhausted, recycle the
  // least-recently-used one so the game keeps running.
  let next = await query<{ id: number; term: string; category: string }>(
    `SELECT id, term, category FROM terms WHERE active_date IS NULL ORDER BY id ASC LIMIT 1`,
  )
  if (!next.rows[0]) {
    next = await query<{ id: number; term: string; category: string }>(
      `SELECT id, term, category FROM terms ORDER BY active_date ASC, id ASC LIMIT 1`,
    )
  }
  const chosen = next.rows[0]
  if (!chosen) {
    throw new Error('No terms available to rotate in. Seed the terms table first.')
  }

  try {
    await query(`UPDATE terms SET active_date = $1 WHERE id = $2`, [
      date,
      chosen.id,
    ])
  } catch (err: any) {
    if (err?.code === '23505') {
      // Another container won the race for today's date - fine, read its pick.
      const winner = await query<{ term: string }>(
        `SELECT term FROM terms WHERE active_date = $1`,
        [date],
      )
      return { rotated: false, term: winner.rows[0]?.term, date }
    }
    throw err
  }

  const hintsResult = await query<{ hint_text: string }>(
    `SELECT hint_text FROM hints WHERE term_id = $1 ORDER BY hint_order ASC`,
    [chosen.id],
  )
  await setJSON(
    `techpoint:term:${date}`,
    {
      id: chosen.id,
      term: chosen.term,
      category: chosen.category,
      hints: hintsResult.rows.map((h) => h.hint_text),
    },
    TERM_TTL_SECONDS,
  )

  return { rotated: true, term: chosen.term, date }
}
