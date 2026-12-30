import { CONDITION_LABELS, type ConditionId } from '../content/glossary.ts'
import { ConditionIcon } from './ConditionIcon.tsx'

const IDS = Object.keys(CONDITION_LABELS) as ConditionId[]

/** Every condition, symbol over name, five per row (fewer when the text is too large). Tap turns it on or off; on is filled. */
export function ConditionTiles({ active, onToggle }: { active: readonly ConditionId[]; onToggle: (id: ConditionId, on: boolean) => void }) {
  return (
    <div
      role="group"
      aria-label="Condições"
      className="grid grid-cols-[repeat(auto-fit,minmax(max(var(--tile-name),calc((100%-9px)/5)),1fr))] gap-x-0.5 gap-y-2 text-small font-bold"
    >
      {IDS.map((id) => {
        const on = active.includes(id)
        return (
          <button
            key={id}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(id, !on)}
            className={`flex min-h-touch flex-col items-center gap-1 rounded-base pt-2 pb-1.5 ${on ? 'bg-ink text-on-accent' : 'text-ink'}`}
          >
            <ConditionIcon id={id} />
            {CONDITION_LABELS[id]}
          </button>
        )
      })}
    </div>
  )
}
