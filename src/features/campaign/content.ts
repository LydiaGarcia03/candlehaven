import { useLiveQuery } from 'dexie-react-hooks'
import { campaignDiscoveries, campaignReveals } from '../../db/campaigns.ts'
import type { Gate } from '../../reveal/gate.ts'
import { NO_DISCOVERIES } from '../../reveal/types.ts'
import { useGate } from '../scenario/content.ts'
import { campaignScenarioRows, type ScenarioRow } from './scenarios.ts'

/** The campaign's scenario list, live, and its gate. Undefined while loading. */
export function useCampaignScenarios(campaignId: string): { gate: Gate; rows: ScenarioRow[] } | undefined {
  const discoveries = useLiveQuery(() => campaignDiscoveries(campaignId), [campaignId])
  const reveals = useLiveQuery(() => campaignReveals(campaignId, 'scenario'), [campaignId])
  const gate = useGate(discoveries ?? NO_DISCOVERIES)
  if (!discoveries || !reveals || !gate) return undefined
  return { gate, rows: campaignScenarioRows(gate, discoveries.completedScenarios, reveals) }
}

/**
 * The reveal gate of a campaign: follows its reveals, scenarios won and prosperity live from the database.
 * Undefined while the data loads.
 */
export function useCampaignGate(campaignId: string | undefined): Gate | undefined {
  const discoveries = useLiveQuery(() => (campaignId ? campaignDiscoveries(campaignId) : NO_DISCOVERIES), [campaignId])
  const gate = useGate(discoveries ?? NO_DISCOVERIES)
  return discoveries ? gate : undefined
}
