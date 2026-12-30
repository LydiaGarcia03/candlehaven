import type { ReactNode } from 'react'
import { CONDITION_LABELS, TERM_LABELS, type ConditionId } from '../../content/glossary.ts'
import { ConditionIcon } from '../../ui/ConditionIcon.tsx'
import { StatIcon } from '../../ui/StatIcon.tsx'
import { attackConditions, statValues, writtenEffects, type MonsterDetails } from './content.ts'
import { StatMark } from './StatMark.tsx'

/** A monster's stats at a glance: a line of symbols and numbers, then what has no number, in words. */
export function MonsterStatsStrip({ stats }: { stats: MonsterDetails }) {
  const conditions = attackConditions(stats)
  const effects = writtenEffects(stats)
  return (
    <div className="flex flex-col gap-2">
      <ul aria-label="Atributos" className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {statValues(stats).map((stat) => (
          <li key={stat.id}>
            <StatMark stat={stat} size="panel" />
          </li>
        ))}
      </ul>
      {(stats.flying || conditions.length > 0 || effects.length > 0) && (
        <ul aria-label="Efeitos" className="flex flex-col gap-2 text-support text-ink-soft">
          {stats.flying && (
            <Trait>
              <span className="flex items-center gap-2 font-bold text-ink">
                <StatIcon id="fly" />
                {TERM_LABELS.fly}
              </span>
            </Trait>
          )}
          {conditions.length > 0 && <Trait conditions={conditions}>Ataques aplicam</Trait>}
          {effects.map((e) => (
            <Trait key={e.text} conditions={e.conditions}>
              {e.text}
            </Trait>
          ))}
        </ul>
      )}
    </div>
  )
}

function Trait({ children, conditions = [] }: { children: ReactNode; conditions?: readonly ConditionId[] }) {
  return (
    <li className="flex flex-wrap items-center gap-x-2 gap-y-1">
      {children}
      {conditions.map((id) => (
        <span key={id} className="flex items-center gap-2 font-bold text-ink">
          <ConditionIcon id={id} size="tile" />
          {CONDITION_LABELS[id]}
        </span>
      ))}
    </li>
  )
}
