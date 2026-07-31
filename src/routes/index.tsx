import * as React from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { getGame, submitGuess } from '~/lib/game.functions'
import type { GameState } from '~/lib/game.server'
import { formatDate } from '~/lib/date'
import { LetterBar } from '~/components/LetterBar'
import { ShareCard } from '~/components/ShareCard'

export const Route = createFileRoute('/')({
  loader: () => getGame(),
  component: Home,
})

function Home() {
  const initial = Route.useLoaderData()
  const [game, setGame] = React.useState<GameState>(initial)
  const [guess, setGuess] = React.useState('')
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | undefined>()

  const gameOver = game.solved || game.guessesRemaining <= 0

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!guess.trim() || pending || gameOver) return
    setPending(true)
    setError(undefined)
    try {
      const next = await submitGuess({ data: { guess } })
      setGame(next)
      setGuess('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setPending(false)
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_50%_-20%,rgba(56,189,248,0.18),transparent)]"
        aria-hidden
      />
      <div
        className="animate-float pointer-events-none absolute -left-32 top-1/4 h-72 w-72 rounded-full bg-blue-600/20 blur-3xl"
        aria-hidden
      />
      <div
        className="animate-float pointer-events-none absolute -right-32 top-1/3 h-80 w-80 rounded-full bg-violet-600/20 blur-3xl"
        style={{ animationDelay: '-3.5s' }}
        aria-hidden
      />

      <div className="relative mx-auto flex max-w-xl flex-col items-center px-6 py-16 sm:py-20">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-slate-400">
          {formatDate(game.date)} · {game.category}
        </p>
        <h1 className="mt-3 bg-gradient-to-br from-white via-slate-100 to-slate-400 bg-clip-text text-4xl font-bold tracking-tight text-transparent sm:text-5xl">
          TechPoint
        </h1>
        <p className="mt-3 max-w-md text-center text-sm leading-relaxed text-slate-400">
          Guess today's tech term in 5 tries. Every guess reveals how many
          letters it shares with the answer: never which ones or where.
        </p>

        <ol className="mt-8 w-full space-y-2">
          {Array.from({ length: game.totalHints }).map((_, i) => {
            const revealed = game.hints[i]
            return (
              <li
                key={revealed ? `${i}-on` : `${i}-off`}
                className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-sm transition ${
                  revealed
                    ? 'animate-pop-in border-white/10 bg-white/[0.03] text-slate-200'
                    : 'border-white/5 bg-white/[0.01] text-slate-600'
                }`}
              >
                <span className="mt-0.5 shrink-0 font-mono text-xs text-slate-500">
                  {i + 1}
                </span>
                <span>{revealed ?? 'Locked · guess to reveal this hint'}</span>
              </li>
            )
          })}
        </ol>

        {!gameOver && (
          <form onSubmit={handleSubmit} className="mt-6 flex w-full gap-2">
            <input
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
              placeholder="Type your guess..."
              disabled={pending}
              autoComplete="off"
              autoFocus
              className="flex-1 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 transition-colors focus:border-sky-400/50 focus:outline-none"
            />
            <button
              type="submit"
              disabled={pending || !guess.trim()}
              className="cursor-pointer rounded-xl bg-gradient-to-r from-sky-400 to-blue-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-black/20 transition-transform duration-150 hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:scale-100"
            >
              {pending ? '...' : 'Guess'}
            </button>
          </form>
        )}
        {error && <p className="mt-2 text-sm text-rose-400">{error}</p>}

        <p className="mt-3 text-xs text-slate-500">
          {gameOver
            ? 'Game over for today. Come back tomorrow for a new term.'
            : `${game.guessesRemaining} guess${game.guessesRemaining === 1 ? '' : 'es'} remaining`}
        </p>

        {game.guesses.length > 0 && (
          <div className="mt-8 w-full">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Guess history
            </h2>
            <ul className="mt-3 space-y-2">
              {game.guesses.map((g) => (
                <li
                  key={g.guessNumber}
                  className="animate-pop-in rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3"
                >
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="truncate font-mono text-slate-200">
                      {g.guessText}
                    </span>
                    <span className="shrink-0 text-xs text-slate-400">
                      {g.overlapCount}/{game.answerLength} letters
                    </span>
                  </div>
                  <div className="mt-2">
                    <LetterBar filled={g.overlapCount} total={game.answerLength} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {gameOver && <ShareCard game={game} />}

        <footer className="mt-16 flex flex-col items-center gap-1 text-center text-xs text-slate-500 sm:flex-row sm:justify-center sm:gap-1.5">
          <span>
            Powered by{' '}
            <a
              href="https://zerops.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 underline decoration-slate-600 underline-offset-2 transition hover:text-slate-300"
            >
              Zerops / ZCP
            </a>
          </span>
          <span className="hidden sm:inline">·</span>
          <span>
            built with <span className="text-rose-400">♥</span> by{' '}
            <a
              href="https://van.codes"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-400 underline decoration-slate-600 underline-offset-2 transition hover:text-slate-300"
            >
              Vanshika
            </a>
          </span>
        </footer>
      </div>
    </main>
  )
}
