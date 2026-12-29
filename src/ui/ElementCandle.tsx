import { ELEMENT_LABELS, ELEMENT_STATE_LABELS } from '../content/glossary.ts'
import type { ElementId, ElementState } from '../rules/elements.ts'
import { Candle } from './Candle.tsx'

const FLAME_COLORS: Record<ElementId, string> = {
  fire: 'var(--color-fire)',
  ice: 'var(--color-water)',
  air: 'var(--color-air)',
  earth: 'var(--color-earth)',
  light: 'var(--color-light)',
  dark: 'var(--color-dark)',
}

export interface ElementCandleProps {
  element: ElementId
  state: ElementState
  /** Absent for whoever only follows the fight: a drawing, not a button. */
  onTap?: () => void
  /** `compact`: the combat footer, where the candles share the bottom with the main button. */
  compact?: boolean
}

/** An element: the whole column (candle and name) is the button. */
export function ElementCandle({ element, state, onTap, compact = false }: ElementCandleProps) {
  const name = ELEMENT_LABELS[element]
  const label = `${name}: ${ELEMENT_STATE_LABELS[state].toLowerCase()}`
  if (!onTap) {
    return (
      <div role="img" aria-label={label} className="flex flex-col items-center gap-1 pt-1 pb-1.5">
        <Candle state={state} color={FLAME_COLORS[element]} size={compact ? 'connection' : 'element'} />
        <span className="text-small font-bold">{name}</span>
      </div>
    )
  }
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={label}
      className={`flex min-h-touch min-w-touch flex-col items-center gap-1 rounded-base pt-1 pb-1.5 ${compact ? '' : 'px-1'}`}
    >
      <Candle state={state} color={FLAME_COLORS[element]} size={compact ? 'connection' : 'element'} />
      <span className="text-small font-bold">{name}</span>
    </button>
  )
}
