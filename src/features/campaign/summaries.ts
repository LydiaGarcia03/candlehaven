import { campaignCounts, listCampaigns } from '../../db/campaigns.ts'
import { prosperityLevel } from '../../rules/campaign.ts'
import { countLabel } from './text.ts'

export interface CampaignSummary {
  id: string
  name: string
  line: string
}

/** Every campaign on this device in one line each, the most recent first. */
export async function campaignSummaries(): Promise<CampaignSummary[]> {
  const campaigns = await listCampaigns()
  return Promise.all(
    campaigns.map(async (c) => {
      const { characters, won } = await campaignCounts(c.id)
      const line = [
        countLabel(characters, 'personagem', 'personagens'),
        `prosperidade ${prosperityLevel(c.prosperityMarks)}`,
        countLabel(won, 'cenário vencido', 'cenários vencidos'),
      ].join(' · ')
      return { id: c.id, name: c.name, line }
    }),
  )
}
