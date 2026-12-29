import { useLiveQuery } from 'dexie-react-hooks'
import { campaignDiscoveries } from '../../db/campaigns.ts'
import type { Gate } from '../../reveal/gate.ts'
import { NO_DISCOVERIES } from '../../reveal/types.ts'
import { useGate } from '../scenario/content.ts'

/**
 * The reveal gate of a campaign: follows its reveals, scenarios won and prosperity live from the database.
 * Undefined while the data loads.
 */
export function useCampaignGate(campaignId: string | undefined): Gate | undefined {
  const discoveries = useLiveQuery(() => (campaignId ? campaignDiscoveries(campaignId) : NO_DISCOVERIES), [campaignId])
  const gate = useGate(discoveries ?? NO_DISCOVERIES)
  return discoveries ? gate : undefined
}
