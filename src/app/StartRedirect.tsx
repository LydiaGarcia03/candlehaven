import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate } from 'react-router'
import { activeRun } from '../db/runs.ts'

const LOADING = 'loading'

/** Opening the app: with a fight under way it goes straight into it, otherwise to the campaign. */
export function StartRedirect() {
  const run = useLiveQuery(async () => (await activeRun()) ?? null, [], LOADING)
  if (run === LOADING) return null
  return <Navigate to={run ? '/combate' : '/campanha'} replace />
}
