export function LetterBar({ filled, total }: { filled: number; total: number }) {
  const capped = Math.min(filled, total)
  return (
    <div className="flex flex-wrap gap-1" aria-hidden>
      {Array.from({ length: total }).map((_, i) => (
        <span
          key={i}
          className={`h-3.5 w-3.5 rounded-sm ${
            i < capped ? 'bg-emerald-400' : 'bg-white/10'
          }`}
        />
      ))}
    </div>
  )
}
