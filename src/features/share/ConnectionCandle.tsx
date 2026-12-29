import { useLiveStatus } from '../../sync/client.ts'
import { Candle } from '../../ui/Candle.tsx'
import { allWell, statusLabel } from './text.ts'

/** Always in sight in a shared campaign: lit and green when live, an unlit stub otherwise. */
export function ConnectionCandle() {
  const status = useLiveStatus()
  const live = allWell(status)
  return (
    <span role="status" className={`flex flex-col items-center text-center text-small font-bold ${live ? 'text-live' : 'text-ink-soft'}`}>
      <Candle state={live ? 'strong' : 'inert'} color="var(--color-live)" size="connection" />
      {statusLabel(status)}
    </span>
  )
}
