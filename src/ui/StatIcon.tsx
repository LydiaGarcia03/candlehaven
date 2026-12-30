import { STAT_SYMBOLS, type StatId } from './stat-symbols.ts'

const SIZES = { panel: 'size-6.5', line: 'size-5' } as const

/** A monster stat as the game's symbol, in the text color. Decorative: whoever uses it writes the name. */
export function StatIcon({ id, size = 'panel' }: { id: StatId; size?: keyof typeof SIZES }) {
  const symbol = STAT_SYMBOLS[id]
  return (
    <svg viewBox={symbol.viewBox} className={`${SIZES[size]} shrink-0`} fill="currentColor" aria-hidden="true">
      {symbol.paths.map((p, i) => (
        <path key={i} transform={p.transform} d={p.d} />
      ))}
    </svg>
  )
}
