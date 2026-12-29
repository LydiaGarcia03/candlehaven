import type { CSSProperties } from 'react'

export type CandleState = 'strong' | 'waning' | 'inert'

export type CandleSize = 'element' | 'mark' | 'connection'

/** Width × height in px (docs/design.md): element 44 × 104, mark 36 × 76, connection 26 × 54. */
const SIZES: Record<CandleSize, { width: number; height: number }> = {
  element: { width: 44, height: 104 },
  mark: { width: 36, height: 76 },
  connection: { width: 26, height: 54 },
}

const TOP: Record<CandleState, number> = { strong: 36, waning: 66, inert: 86 }

export interface CandleProps {
  state: CandleState
  /** Flame color, as a CSS value. Defaults to the candle color setting. */
  color?: string
  size?: CandleSize
  /** Accessible name with the state, e.g. "Fogo: forte". Without it the candle is decorative. */
  label?: string
  className?: string
}

/**
 * The candle is the app's language: whole and lit is strong, half is waning, an unlit stub is inert.
 * Only the drawing: buttons wrap it.
 */
export function Candle({ state, color = 'var(--color-accent)', size = 'element', label, className }: CandleProps) {
  const lit = state !== 'inert'
  const y = TOP[state]
  const { width, height } = SIZES[size]
  return (
    <svg
      viewBox="0 0 44 104"
      width={width}
      height={height}
      className={className}
      data-state={state}
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      <g
        data-part="flame"
        transform={`translate(0 ${y - 3})`}
        opacity={lit ? 1 : 0}
        style={{ transform: `translateY(${y - 3}px)`, transition: `transform ${MOTION}, opacity ${MOTION}` }}
      >
        <path d="M22 -28C28 -19 31 -14 31 -9a9 9 0 0 1-18 0c0-5 4-9 9-19z" fill={color} />
        <path d="M22 -14c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 2-4 4-8z" fill="var(--color-flame-core)" />
      </g>
      <path
        d={bodyPath(y, lit)}
        fill={lit ? 'var(--color-ink)' : 'var(--color-outline)'}
        // Where CSS `d` is supported the wax shrinks smoothly; elsewhere the attribute above applies at once.
        style={{ d: `path('${bodyPath(y, lit)}')`, transition: `d ${MOTION}, fill ${MOTION}` } as CSSProperties}
      />
      <rect x="6" y="98" width="32" height="5" rx="2" fill="var(--color-outline)" />
    </svg>
  )
}

const MOTION = '250ms ease-out'

function bodyPath(y: number, lit: boolean) {
  return `M11 98V${y + 3}q0-3 3-3h16q3 0 3 3v${lit ? 14 : 2}q0 3-3 3V98z`
}
