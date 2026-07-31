import { randomUUID } from 'node:crypto'
import { createServerFn } from '@tanstack/react-start'
import { getCookie, setCookie } from '@tanstack/react-start/server'
import { z } from 'zod'
import {
  getGameState,
  submitPlayerGuess,
  type GameState,
} from './game.server'

const PLAYER_COOKIE = 'techpoint_player_id'
const COOKIE_MAX_AGE = 60 * 60 * 24 * 365 // 1 year

function getOrCreatePlayerId(): string {
  const existing = getCookie(PLAYER_COOKIE)
  if (existing) return existing

  const id = randomUUID()
  setCookie(PLAYER_COOKIE, id, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: COOKIE_MAX_AGE,
    path: '/',
  })
  return id
}

export const getGame = createServerFn({ method: 'GET' }).handler(
  async (): Promise<GameState> => {
    const playerId = getOrCreatePlayerId()
    return getGameState(playerId)
  },
)

export const submitGuess = createServerFn({ method: 'POST' })
  .validator(z.object({ guess: z.string().min(1).max(200) }))
  .handler(async ({ data }): Promise<GameState> => {
    const playerId = getOrCreatePlayerId()
    return submitPlayerGuess(playerId, data.guess)
  })
