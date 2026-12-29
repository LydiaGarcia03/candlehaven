import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { useLocation } from 'react-router'
import { currentCampaign } from '../../db/campaigns.ts'
import { currentRun } from '../../db/runs.ts'
import { getShare } from '../../db/sync-store.ts'
import { startSync } from '../../sync/client.ts'

/** Keeps the shared campaign on the screen up to date, and only that one. Draws nothing. */
export function SyncAgent() {
  const fighting = useLocation().pathname.startsWith('/combate')
  const share = useLiveQuery(async () => {
    const run = fighting ? await currentRun() : undefined
    const campaignId = run?.campaignId ?? (await currentCampaign())?.id
    const found = campaignId === undefined ? undefined : await getShare(campaignId)
    // An owner without invites is halfway through stopping: nothing more goes up.
    const stopping = found?.role === 'owner' && !found.invites
    return found && !found.ended && !stopping ? found : undefined
  }, [fighting])
  // Only what identifies the connection: the row also changes at each batch sent.
  const key = share && `${share.campaignId} ${share.remoteId} ${share.uid} ${share.role}`
  useEffect(() => {
    if (share) return startSync(share)
    return undefined
    // oxlint-disable-next-line react/exhaustive-deps
  }, [key])
  return null
}
