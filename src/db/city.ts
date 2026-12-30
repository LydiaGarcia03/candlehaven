/** The visit to the city: what was already done in it, and the donations to the sanctuary. */
import { DONATION, DONATION_BLESSINGS } from '../rules/city.ts'
import { db as defaultDb, type CampaignRow, type CandlehavenDb, type CharacterRow } from './database.ts'

/** The visit under way. Empty before the first ending applied. */
export const visitOf = (campaign: Pick<CampaignRow, 'visit'> | undefined) => campaign?.visit?.id ?? ''

/** Whether this character donated in this visit. */
export const donatedNow = (character: CharacterRow, visit: string) => character.donatedIn === visit

/** The donation can be taken back in the same visit, until a fight uses the blessings. */
export const canTakeBack = (character: CharacterRow, visit: string) => donatedNow(character, visit) && (character.blessings ?? 0) >= DONATION_BLESSINGS

/** Donates once per visit. False, changing nothing, if already done or without the gold. */
export async function donate(characterId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return change(characterId, db, (c, visit) => {
    if (donatedNow(c, visit) || c.gold < DONATION) return undefined
    return { character: { ...c, gold: c.gold - DONATION, donatedIn: visit, blessings: (c.blessings ?? 0) + DONATION_BLESSINGS }, donated: DONATION }
  })
}

export async function undoDonation(characterId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return change(characterId, db, (c, visit) => {
    if (!canTakeBack(c, visit)) return undefined
    const { donatedIn: _visit, blessings = 0, ...rest } = c
    const left = blessings - DONATION_BLESSINGS
    return { character: { ...rest, gold: c.gold + DONATION, ...(left > 0 ? { blessings: left } : {}) }, donated: -DONATION }
  })
}

async function change(characterId: string, db: CandlehavenDb, next: (c: CharacterRow, visit: string) => { character: CharacterRow; donated: number } | undefined): Promise<boolean> {
  return db.transaction('rw', db.campaigns, db.characters, async () => {
    const character = await db.characters.get(characterId)
    const campaign = character && (await db.campaigns.get(character.campaignId))
    const result = campaign && next(character, visitOf(campaign))
    if (!result) return false
    const updatedAt = Date.now()
    await db.characters.put({ ...result.character, updatedAt })
    await db.campaigns.put({ ...campaign, donations: Math.max(0, campaign.donations + result.donated), updatedAt })
    return true
  })
}
