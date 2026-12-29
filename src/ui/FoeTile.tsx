import { usePress } from './usePress.ts'

export interface FoeTileProps {
  /** Standee number. */
  number: number
  elite: boolean
  hp: number
  /** One stat shown under the health, already worded, e.g. "Escudo 1". */
  stat?: string
  /** Tap: take 1 health. */
  onHit: () => void
  /** Hold: open the panel with +, conditions and full stats. */
  onOpen: () => void
}

/**
 * A monster standee, three per row. Elite or normal is written, never shown by color alone.
 */
export function FoeTile({ number, elite, hp, stat, onHit, onOpen }: FoeTileProps) {
  const kind = elite ? 'Elite' : 'Normal'
  const press = usePress({ onPress: onHit, onHold: onOpen, disabled: hp <= 0 })
  return (
    <button
      type="button"
      aria-label={`${kind} ${number}, ${hp} de vida. Toque para tirar 1, segure para abrir.`}
      className={`no-callout flex min-h-[88px] flex-col items-start rounded-base p-2.5 text-left text-on-accent ${elite ? 'bg-elite' : 'bg-ink'} ${hp <= 0 ? 'opacity-50' : ''}`}
      {...press}
    >
      <span className="text-small font-bold">
        {kind} {number}
      </span>
      <span key={hp} className="font-display text-hp font-bold tabular-nums">
        {hp}
      </span>
      {stat && <span className="text-small">{stat}</span>}
    </button>
  )
}
