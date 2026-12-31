import { CONDITION_LABELS, type ConditionId } from '../content/glossary.ts'
import { ConditionIcon } from './ConditionIcon.tsx'
import { usePress } from './usePress.ts'

export interface FoeTileProps {
  /** Standee number. */
  number: number
  rank: 'normal' | 'elite' | 'boss'
  hp: number
  maxHp: number
  /** Active conditions, small, in a line at the bottom. */
  conditions?: readonly ConditionId[]
  /** Summoned by another monster: `now`, in this round, when it does not act yet. It never drops a coin. */
  summoned?: 'now' | 'before'
  /** − or +. Holding repeats it. */
  onChange: (delta: -1 | 1) => void
  /** The middle: open the menu with conditions, exact damage and full stats. */
  onOpen: () => void
}

const KINDS = { normal: 'Normal', elite: 'Elite', boss: 'Chefe' } as const
/** As many symbols as fit in the line on a 360 px screen, alone and next to "Não age". */
const MAX_SYMBOLS = 5
const MAX_BESIDE_TEXT = 2

/**
 * A monster standee, two per row: − down the whole left side, + down the whole right side, the menu in the middle.
 * Every tile has the same size, with conditions or without. Elite or normal is written, never shown by color alone.
 * At 0 it stays, faded, until the turn ends.
 */
export function FoeTile({ number, rank, hp, maxHp, conditions = [], summoned, onChange, onOpen }: FoeTileProps) {
  const name = `${KINDS[rank]} ${number}`
  const defeated = hp <= 0
  const active = defeated ? [] : conditions
  const waits = summoned === 'now' && !defeated
  const room = waits ? MAX_BESIDE_TEXT : MAX_SYMBOLS
  const symbols = active.length > room ? active.slice(0, room - 1) : active
  const state = defeated ? `derrotado${summoned ? ', sem moeda' : ''}` : `${hp} de vida${waits ? ', não age nesta rodada' : ''}`
  const open = usePress({ onPress: onOpen, onHold: onOpen })
  return (
    <div
      role="group"
      aria-label={[name, state, ...active.map((id) => CONDITION_LABELS[id])].join(', ')}
      className={`relative grid grid-cols-[48px_1fr_48px] rounded-base text-on-accent ${rank === 'normal' ? 'bg-ink' : 'bg-elite'} ${defeated ? 'opacity-60' : ''}`}
    >
      <Side side="left" label={`Tirar 1 de vida de ${name}`} idle={defeated} onPress={() => onChange(-1)} />
      <button type="button" aria-label={`Mais de ${name}`} className={`no-callout col-start-2 ${PRESSED}`} {...open} />
      <Side side="right" label={`Somar 1 de vida a ${name}`} idle={hp >= maxHp} onPress={() => onChange(1)} />
      {/* The text lies over the three buttons: long names and symbols may take the whole width. It sets the height. */}
      <div className="pointer-events-none col-span-3 col-start-1 row-start-1 flex flex-col items-center pt-1.5 pb-2" aria-hidden="true">
        <span className="text-small font-bold whitespace-nowrap">{name}</span>
        <span key={hp} className="font-display text-hp font-bold tabular-nums">
          {hp}
        </span>
        <span className="mt-1 flex h-[22px] items-center gap-[3px] text-small font-bold">
          {defeated && (summoned ? 'Sem moeda' : 'Derrotado')}
          {waits && (active.length > 0 ? 'Não age' : 'Não age ainda')}
          {symbols.map((id) => (
            <ConditionIcon key={id} id={id} size="tile" />
          ))}
          {active.length > symbols.length && `+${active.length - symbols.length}`}
        </span>
      </div>
    </div>
  )
}

/** The whole side lights up at once under the finger, and fades after it. */
const PRESSED = 'row-start-1 transition-colors duration-300 hover:bg-on-accent/8 active:bg-on-accent/25 active:duration-0'

/** `idle`: nothing to change on this side. */
function Side({ side, label, idle, onPress }: { side: 'left' | 'right'; label: string; idle: boolean; onPress: () => void }) {
  const press = usePress({ onPress, repeat: true, disabled: idle })
  return (
    <button
      type="button"
      aria-label={label}
      disabled={idle}
      className={`no-callout flex items-center justify-center text-name font-bold disabled:opacity-40 ${
        side === 'left' ? 'col-start-1 rounded-l-base' : 'col-start-3 rounded-r-base'
      } ${idle ? 'row-start-1' : PRESSED}`}
      {...press}
    >
      {side === 'left' ? '−' : '+'}
    </button>
  )
}
