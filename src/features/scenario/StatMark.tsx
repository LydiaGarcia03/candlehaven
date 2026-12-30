import { StatIcon } from '../../ui/StatIcon.tsx'
import type { StatValue } from './content.ts'

/** One stat as symbol and number; its name is for screen readers. The range of Retaliar comes after it, smaller. */
export function StatMark({ stat, size = 'line' }: { stat: StatValue; size?: 'line' | 'panel' }) {
  const large = size === 'panel'
  return (
    <span className={`flex items-center font-bold ${large ? 'gap-1.5 font-display text-name tabular-nums' : 'gap-1'}`}>
      <StatIcon id={stat.id} size={size} />
      <span className="sr-only">{stat.label} </span>
      {stat.value}
      {stat.range !== undefined && (
        <span className={`flex items-center gap-1 ${large ? 'text-main text-ink-soft' : ''}`}>
          <StatIcon id="range" size="line" />
          <span className="sr-only">, alcance </span>
          {stat.range}
        </span>
      )}
    </span>
  )
}
