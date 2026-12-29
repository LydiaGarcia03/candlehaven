import { useLiveQuery } from 'dexie-react-hooks'
import { campaignCharacters, campaignReveals, getCampaign } from '../../db/campaigns.ts'
import type { CampaignRow } from '../../db/database.ts'
import type { Gate, ItemView } from '../../reveal/index.ts'
import { prosperityLevel } from '../../rules/campaign.ts'
import { copiesInShop, type SupplyItem } from '../../rules/items.ts'
import { useCampaignGate } from './content.ts'

export const supplyItem = (item: ItemView): SupplyItem => ({
  id: String(item.id),
  cost: item.cost,
  count: item.count,
  unlockProsperity: item.unlockProsperity,
})

export interface Shop {
  gate: Gate
  campaign: CampaignRow
  /** Copies of an item still in the shop. */
  copies: (item: ItemView) => number
}

/** The campaign's shop, live: prices follow the reputation and copies follow who owns what. Undefined while loading. */
export function useShop(campaignId: string): Shop | undefined {
  const gate = useCampaignGate(campaignId)
  const campaign = useLiveQuery(() => getCampaign(campaignId), [campaignId])
  const characters = useLiveQuery(() => campaignCharacters(campaignId), [campaignId])
  const reveals = useLiveQuery(() => campaignReveals(campaignId, 'item'), [campaignId])
  if (!gate || !campaign || !characters || !reveals) return undefined
  const prosperity = prosperityLevel(campaign.prosperityMarks)
  return {
    gate,
    campaign,
    copies: (item) => {
      const id = String(item.id)
      const origins = reveals.filter((r) => r.contentId === id).map((r) => r.origin)
      return copiesInShop(supplyItem(item), prosperity, origins, characters.filter((c) => c.items.includes(id)).length)
    },
  }
}
