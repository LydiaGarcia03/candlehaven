import { useLiveQuery } from 'dexie-react-hooks'
import { campaignCharacters, getCampaign } from '../../db/campaigns.ts'
import type { OpeningRecord } from '../../db/database.ts'
import type { Gate } from '../../reveal/index.ts'
import type { Opening } from '../../rules/openings.ts'
import { useCampaignGate } from './content.ts'

export interface Openings {
  gate: Gate
  pending: Opening[]
  /** Already opened, the last one first. */
  done: (OpeningRecord & { id: string })[]
}

/** The boxes and envelopes the table can open now, and those it opened. Undefined while loading, null without the campaign. */
export function useOpenings(campaignId: string): Openings | null | undefined {
  const gate = useCampaignGate(campaignId)
  const campaign = useLiveQuery(async () => (await getCampaign(campaignId)) ?? null, [campaignId])
  const retired = useLiveQuery(() => campaignCharacters(campaignId, 'retired'), [campaignId])
  if (campaign === null) return null
  if (!gate || !campaign || !retired) return undefined
  const quests = retired.flatMap(({ id, name, retirement }) => (retirement?.target ? [{ id, name, target: retirement.target }] : []))
  const opened = campaign.opened ?? {}
  return {
    gate,
    pending: gate.openings({ donations: campaign.donations, reputation: campaign.reputation }, quests).filter((o) => !opened[o.id]),
    done: Object.entries(opened)
      .map(([id, record]) => ({ ...record, id }))
      .sort((a, b) => b.at - a.at),
  }
}
