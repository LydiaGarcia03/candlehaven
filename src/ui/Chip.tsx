import type { ButtonHTMLAttributes } from 'react'

export interface ChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** On: filled. Off: 2 px outline only. */
  on?: boolean
  /** Negative conditions have their own color; positive ones and counters use wax. */
  tone?: 'ink' | 'poison'
  /** Inside a HeroPanel the outline and text follow the dark text color. */
  onHero?: boolean
}

const FILLED = {
  ink: 'bg-ink text-on-accent border-ink',
  poison: 'bg-poison text-on-poison border-poison',
} as const

/** A condition or counter: 48 px tall, 6 px radius. Several chips wrap to new lines. */
export function Chip({ on = false, tone = 'ink', onHero = false, className = '', type = 'button', ...rest }: ChipProps) {
  const look = on ? FILLED[tone] : onHero ? 'border-on-accent text-on-accent' : 'border-outline text-ink'
  return (
    <button
      type={type}
      className={`inline-flex min-h-touch items-center justify-center rounded-base border-2 px-3 text-strong font-bold ${look} ${className}`}
      {...rest}
    />
  )
}
