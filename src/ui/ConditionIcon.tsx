import { CONDITION_LABELS, type ConditionId } from '../content/glossary.ts'
import { CONDITION_SYMBOLS } from './condition-symbols.ts'

/** The color of each condition in the game. The light ones take the dark text color, for contrast. */
const LOOK: Record<ConditionId, string> = {
  poison: 'bg-cond-poison text-ink',
  wound: 'bg-cond-wound text-ink',
  immobilize: 'bg-cond-immobilize text-ink',
  disarm: 'bg-cond-disarm text-ink',
  stun: 'bg-cond-stun text-ink',
  muddle: 'bg-cond-muddle text-ink',
  curse: 'bg-cond-curse text-ink',
  bless: 'bg-cond-bless text-on-accent',
  invisible: 'bg-cond-invisible text-ink',
  strengthen: 'bg-cond-strengthen text-on-accent',
}

const SIZES = { row: 'size-[38px]', chip: 'size-7', tile: 'size-[22px]' } as const

/** A condition as the game's symbol and color, on the app's own shape. Decorative: whoever uses it writes the name. `onBlock`: in the text color of a CONDITION_BLOCK. */
export function ConditionIcon({ id, size = 'row', onBlock = false }: { id: ConditionId; size?: keyof typeof SIZES; onBlock?: boolean }) {
  const symbol = CONDITION_SYMBOLS[id]
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-base ${SIZES[size]} ${onBlock ? '' : LOOK[id]}`} aria-hidden="true">
      <svg viewBox={symbol.viewBox} className="size-[76%]">
        {symbol.paths.map((p, i) => {
          const paint = p.cut ? `var(--color-cond-${id})` : 'currentColor'
          return p.stroke === undefined ? (
            <path key={i} transform={p.transform} d={p.d} fill={paint} />
          ) : (
            <path
              key={i}
              transform={p.transform}
              d={p.d}
              fill="none"
              stroke={paint}
              strokeWidth={p.stroke}
              strokeLinecap={p.round ? 'round' : 'butt'}
              strokeDasharray={p.dash}
            />
          )
        })}
      </svg>
    </span>
  )
}

/** A character's active conditions, in columns that line up. Each one is a 48 px button that explains the effect. */
export function ConditionRow({ ids, onOpen }: { ids: readonly ConditionId[]; onOpen: (id: ConditionId) => void }) {
  if (ids.length === 0) return null
  return (
    // The buttons are 5 px wider than the symbols on each side: pulled back so the symbols meet the block's edge.
    <div className="-m-[5px] grid grid-cols-[repeat(auto-fill,48px)]" role="group" aria-label="Condições">
      {ids.map((id) => (
        <button key={id} type="button" aria-label={CONDITION_LABELS[id]} onClick={() => onOpen(id)} className="flex size-touch items-center justify-center">
          <ConditionIcon id={id} />
        </button>
      ))}
    </div>
  )
}
