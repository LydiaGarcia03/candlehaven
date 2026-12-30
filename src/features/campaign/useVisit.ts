import { useLiveQuery } from 'dexie-react-hooks'
import { campaignCharacters, campaignCounts, getCampaign } from '../../db/campaigns.ts'
import { donatedNow, visitOf } from '../../db/city.ts'
import { campaignEvents } from '../../db/events.ts'
import { currentRun } from '../../db/runs.ts'
import { joinNames } from './event-text.ts'

/** The campaign's fight under way, or ended and still to apply. Undefined while loading, null when there is none. */
export function usePendingRun(campaignId: string) {
  return useLiveQuery(async () => {
    const current = await currentRun()
    return current?.campaignId === campaignId && !current.applied ? current : null
  }, [campaignId])
}

/** The visit to the city under way and what was done in it. Undefined while loading, null without the campaign. */
export function useVisit(campaignId: string) {
  return useLiveQuery(async () => {
    const campaign = await getCampaign(campaignId)
    if (!campaign) return null
    const [characters, { won }, plays] = await Promise.all([campaignCharacters(campaignId), campaignCounts(campaignId), campaignEvents(campaignId)])
    const visit = visitOf(campaign)
    const read = (type: string) => plays.find((p) => p.visit === visit && p.contentId.startsWith(`${type}-`))
    return {
      campaign,
      characters,
      visit,
      /** A first scenario was played: there is a city to come back to, and a road ahead. */
      played: campaign.visit !== undefined || won > 0,
      city: read('city'),
      road: read('road'),
      donors: characters.filter((c) => donatedNow(c, visit)).map((c) => c.name),
    }
  }, [campaignId])
}

/** "Ana e Bia já doaram", or undefined when nobody did. */
export const donorsLine = (names: readonly string[]) => (names.length === 0 ? undefined : `${joinNames(names)} já ${names.length === 1 ? 'doou' : 'doaram'}`)
