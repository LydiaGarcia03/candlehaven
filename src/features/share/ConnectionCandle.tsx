import { useLiveStatus } from '../../sync/client.ts'
import { Candle } from '../../ui/Candle.tsx'
import { STATUS } from './text.ts'

/** Always in sight in a shared campaign: lit and green when live, an unlit stub otherwise. */
export function ConnectionCandle() {
  const { status } = useLiveStatus()
  const live = status === 'live'
  return (
    <span role="status" className={`flex flex-col items-center text-small font-bold ${live ? 'text-live' : 'text-ink-soft'}`}>
      <Candle state={live ? 'strong' : 'inert'} color="var(--color-live)" size="connection" />
      {STATUS[status]}
    </span>
  )
}
