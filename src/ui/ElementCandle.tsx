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
  onTap: () => void
}

/** An element: the whole column (candle and name) is the button. */
export function ElementCandle({ element, state, onTap }: ElementCandleProps) {
  const name = ELEMENT_LABELS[element]
  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`${name}: ${ELEMENT_STATE_LABELS[state].toLowerCase()}`}
      className="flex min-h-touch min-w-touch flex-col items-center gap-1 rounded-base px-1 pt-1 pb-1.5"
    >
      <Candle state={state} color={FLAME_COLORS[element]} />
      <span className="text-small font-bold">{name}</span>
    </button>
  )
}
