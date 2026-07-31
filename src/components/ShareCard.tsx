import * as React from 'react'
import confetti from 'canvas-confetti'
import { LetterBar } from './LetterBar'
import { formatDate } from '~/lib/date'
import type { GameState } from '~/lib/game.server'

const SITE_URL = 'https://techpoint.van.codes'
const CONFETTI_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#fb7185', '#fbbf24']

// No positions/colors are tracked server-side (by design), so the shareable
// grid mirrors the same aggregate letter-overlap count shown in-game: one
// row per guess, filled left-to-right, never implying which letters matched.
function buildShareText(game: GameState): string {
  const rows = game.guesses.map((g) => {
    const filled = Math.min(g.overlapCount, game.answerLength)
    return '🟩'.repeat(filled) + '⬜'.repeat(game.answerLength - filled)
  })
  const result = game.solved
    ? `Solved ${game.guesses.length}/5`
    : `${game.guesses.length}/5 (not solved)`
  const avg =
    game.averageGuesses !== undefined
      ? ` · avg ${game.averageGuesses.toFixed(1)}`
      : ''

  return [
    `TechPoint · ${formatDate(game.date)}`,
    ...rows,
    result + avg,
    `Play today's term: ${SITE_URL}`,
  ].join('\n')
}

const shareButtonClass =
  'cursor-pointer rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-black/20 transition-transform duration-150 hover:scale-105 active:scale-95'

export function ShareCard({ game }: { game: GameState }) {
  const [copied, setCopied] = React.useState(false)
  const canNativeShare =
    typeof navigator !== 'undefined' && typeof navigator.share === 'function'

  React.useEffect(() => {
    if (!game.solved) return
    // Fires once when the solved card first mounts, a pair of bursts from
    // each lower corner rather than a single flat center shot.
    const shared = {
      spread: 65,
      startVelocity: 40,
      particleCount: 80,
      colors: CONFETTI_COLORS,
    }
    confetti({ ...shared, origin: { x: 0.25, y: 0.65 } })
    confetti({ ...shared, origin: { x: 0.75, y: 0.65 } })
  }, [])

  async function handleCopy() {
    await navigator.clipboard.writeText(buildShareText(game))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleNativeShare() {
    try {
      await navigator.share({ text: buildShareText(game) })
    } catch {
      // User cancelled the share sheet, nothing to do.
    }
  }

  const tweetHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(buildShareText(game))}`

  return (
    <div className="animate-pop-in mt-10 w-full overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.01] p-6 text-left shadow-xl shadow-black/30 backdrop-blur-md">
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
        {game.solved ? 'Solved!' : 'Better luck tomorrow'}
      </p>
      <p className="mt-2 text-2xl font-bold text-slate-100">{game.answer}</p>
      <p className="mt-1 text-sm text-slate-400">
        {game.solved
          ? `Solved in ${game.guesses.length}/5 guesses`
          : 'Not solved: used all 5 guesses'}
      </p>
      {game.averageGuesses !== undefined && (
        <p className="mt-1 text-sm text-slate-400">
          Average today: {game.averageGuesses.toFixed(1)} guesses
        </p>
      )}

      <div className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-black/20 p-4">
        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-slate-500">
          TechPoint · {formatDate(game.date)}
        </p>
        {game.guesses.map((g) => (
          <LetterBar
            key={g.guessNumber}
            filled={g.overlapCount}
            total={game.answerLength}
          />
        ))}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {canNativeShare ? (
          <button
            onClick={handleNativeShare}
            className={`${shareButtonClass} bg-gradient-to-r from-emerald-400 to-teal-500`}
          >
            Share
          </button>
        ) : (
          <button
            onClick={handleCopy}
            className={`${shareButtonClass} bg-gradient-to-r from-violet-400 to-purple-500`}
          >
            {copied ? 'Copied!' : 'Copy'}
          </button>
        )}
        <a
          href={tweetHref}
          target="_blank"
          rel="noopener noreferrer"
          className={`${shareButtonClass} bg-gradient-to-r from-sky-400 to-blue-500`}
        >
          Share on 𝕏
        </a>
      </div>
    </div>
  )
}
