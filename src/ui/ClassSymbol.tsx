import { CLASS_SYMBOLS } from './class-symbols.ts'

/** A class's symbol, as printed on its box. Decorative: whoever uses it writes the name. */
export function ClassSymbol({ id, className = 'size-12' }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 283 283" className={className} fill="currentColor" aria-hidden="true">
      {CLASS_SYMBOLS[id]?.map((p, i) => <path key={i} transform={p.transform} d={p.d} />)}
    </svg>
  )
}
