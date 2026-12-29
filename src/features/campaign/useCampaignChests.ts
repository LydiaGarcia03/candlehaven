import { useLiveQuery } from 'dexie-react-hooks'
import { campaignReveals } from '../../db/campaigns.ts'
import { currentRun } from '../../db/runs.ts'
import type { Gate } from '../../reveal/index.ts'
import { campaignChestRows, type ChestRow } from './chests.ts'
import { useCampaignGate } from './content.ts'

/** The campaign's chests, live, and its gate. Undefined while loading. */
export function useCampaignChests(campaignId: string): { gate: Gate; rows: ChestRow[] } | undefined {
  const gate = useCampaignGate(campaignId)
  const reveals = useLiveQuery(() => campaignReveals(campaignId, 'chest'), [campaignId])
  const inFight = useLiveQuery(async () => {
    const run = await currentRun()
    return run?.campaignId === campaignId && !run.applied ? run.state.reveals.filter((r) => r.kind === 'chest').map((r) => r.id) : []
  }, [campaignId])
  if (!gate || !reveals || !inFight) return undefined
  return { gate, rows: campaignChestRows(gate, reveals, inFight) }
}
