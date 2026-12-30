import { Link } from 'react-router'
import type { Back } from '../../ui/back.ts'
import { Candle, type CandleState } from '../../ui/Candle.tsx'

/** A block that leads to another screen: title, one line and, when it says something, a candle. */
export function LinkBlock({ to, title, line, live = false, candle, back }: { to: string; title: string; line: string; live?: boolean; candle?: CandleState; back?: Back }) {
  return (
    <Link to={to} state={back && { back }} className="flex min-h-touch items-center gap-3 rounded-base bg-surface px-4 py-3 text-ink">
      <span className="min-w-0 flex-1">
        <span className="block font-display text-name font-bold">{title}</span>
        <span className={`block text-support ${live ? 'font-bold text-live' : 'text-ink-soft'}`}>{line}</span>
      </span>
      {live && <Candle state="strong" color="var(--color-live)" size="connection" />}
      {candle && <Candle state={candle} size="connection" />}
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  )
}
