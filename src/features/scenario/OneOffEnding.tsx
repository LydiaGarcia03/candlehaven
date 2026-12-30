import type { PlayedCampaign } from '../../db/campaigns.ts'
import type { RunRow } from '../../db/database.ts'
import { fightOf } from '../../rules/ending.ts'
import { CampaignEnding } from './CampaignEnding.tsx'
import { useRunGate } from './content.ts'

/** A one-off fight the table wants in a campaign after all: the campaign's own ending, with only its characters. */
export function OneOffEnding({ run, campaign, onBack }: { run: RunRow; campaign: PlayedCampaign; onBack: () => void }) {
  const gate = useRunGate({ campaignId: campaign.id, state: run.state })
  if (!gate) return null
  const seen = { ...run, ...fightOf(run, new Set(campaign.characters.map((c) => c.id))) }
  return <CampaignEnding run={seen} campaignId={campaign.id} gate={gate} oneOff={{ campaignName: campaign.name, onBack }} />
}
