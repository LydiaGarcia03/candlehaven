import type { ScenarioSituation } from '../../rules/scenario-availability.ts'

const LOOKS: Record<ScenarioSituation | 'other', string> = {
  open: 'bg-accent text-on-accent',
  won: 'bg-ink text-on-accent',
  blocked: 'border-2 border-outline text-ink-soft',
  other: 'border-2 border-outline text-ink',
}

/** A scenario's number. `other`: one of those to choose from, next to the chosen one. */
export function ScenarioBadge({ id, look }: { id: string; look: ScenarioSituation | 'other' }) {
  return <span className={`flex size-11 shrink-0 items-center justify-center rounded-base font-display text-main font-bold ${LOOKS[look]}`}>{id}</span>
}
