import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate } from 'react-router'
import { activeRun } from '../../db/runs.ts'
import { StartCombat } from './StartCombat.tsx'

/** Set up a fight outside the campaigns. With a fight already under way, go back to it instead. */
export function OneOffCombat() {
  const run = useLiveQuery(async () => (await activeRun()) ?? null)
  if (run === undefined) return null
  return run ? <Navigate to="/combate" replace /> : <StartCombat />
}
