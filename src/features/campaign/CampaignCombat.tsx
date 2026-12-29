import { useLiveQuery } from 'dexie-react-hooks'
import { Navigate, useParams } from 'react-router'
import { activeRun } from '../../db/runs.ts'
import { StartCombat } from '../scenario/StartCombat.tsx'

/** Start a fight of this campaign. With a fight already under way, go back to it instead. */
export function CampaignCombat() {
  const { campaignId = '' } = useParams()
  const run = useLiveQuery(async () => (await activeRun()) ?? null)
  if (run === undefined) return null
  if (run) return <Navigate to="/combate" replace />
  return <StartCombat campaignId={campaignId} />
}
