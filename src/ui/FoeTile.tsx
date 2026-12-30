import { CONDITION_LABELS, type ConditionId } from '../content/glossary.ts'
import { ConditionIcon } from './ConditionIcon.tsx'
import { usePress } from './usePress.ts'

export interface FoeTileProps {
  /** Standee number. */
  number: number
  elite: boolean
  hp: number
  /** One stat shown under the health, already worded, e.g. "Escudo 1". */
  stat?: string
  /** Active conditions, small, down the right side. */
  conditions?: readonly ConditionId[]
  /** Tap: take 1 health. */
  onHit: () => void
  /** Hold: open the panel with +, conditions and full stats. */
  onOpen: () => void
}

/**
 * A monster standee, three per row. Elite or normal is written, never shown by color alone.
 */
export function FoeTile({ number, elite, hp, stat, conditions = [], onHit, onOpen }: FoeTileProps) {
  const kind = elite ? 'Elite' : 'Normal'
  const names = conditions.map((id) => `, ${CONDITION_LABELS[id]}`).join('')
  const press = usePress({ onPress: onHit, onHold: onOpen, disabled: hp <= 0 })
  return (
    <button
      type="button"
      aria-label={`${kind} ${number}, ${hp} de vida${names}. Toque para tirar 1, segure para abrir.`}
      className={`no-callout flex min-h-[88px] items-start justify-between gap-1 rounded-base py-2.5 pr-[5px] pl-[7px] text-left text-on-accent ${elite ? 'bg-elite' : 'bg-ink'} ${hp <= 0 ? 'opacity-50' : ''}`}
      {...press}
    >
      <span className="min-w-0">
        <span className="block text-small font-bold">
          {kind} {number}
        </span>
        <span key={hp} className="block font-display text-hp font-bold tabular-nums">
          {hp}
        </span>
        {stat && <span className="block text-small">{stat}</span>}
      </span>
      {conditions.length > 0 && (
        <span className="flex shrink-0 flex-col gap-[3px]">
          {conditions.map((id) => (
            <ConditionIcon key={id} id={id} size="tile" />
          ))}
        </span>
      )}
    </button>
  )
}
