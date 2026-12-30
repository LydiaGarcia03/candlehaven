/** Retiring a character who fulfilled the personal quest (rulebook, p. 48), and taking it back. */
import { addProsperity } from '../rules/campaign.ts'
import type { SupplyItem } from '../rules/items.ts'
import { retirementOpeningId, type OpeningTarget } from '../rules/openings.ts'
import { campaignCharacters } from './campaigns.ts'
import { db as defaultDb, type CandlehavenDb, type CharacterRow } from './database.ts'
import { undoOpening } from './openings.ts'
import { shopCopies } from './shop.ts'

/**
 * Items go back to the shop, the gold is lost and the city gains 1 prosperity. `events` are the cards of the class:
 * kept only the first time it retires. False, changing nothing, if already retired or with a fight under way.
 */
export async function retire(characterId: string, { target, events }: { target?: OpeningTarget | undefined; events: string[] }, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.campaigns, db.characters, db.runs, async () => {
    const character = await db.characters.get(characterId)
    const campaign = character && (await db.campaigns.get(character.campaignId))
    if (!campaign || character.status === 'retired') return false
    const fighting = await db.runs.where('campaignId').equals(campaign.id).filter((r) => r.status !== 'archived' && !r.applied).count()
    if (fighting > 0) return false
    const now = Date.now()
    const { equipped, ...rest } = character
    const first = !(await campaignCharacters(campaign.id, 'retired', db)).some((c) => c.classId === character.classId)
    await db.characters.put({
      ...rest,
      status: 'retired',
      gold: 0,
      items: [],
      retirement: { at: now, gold: character.gold, items: character.items, events: first ? events : [], ...(equipped ? { equipped } : {}), ...(target ? { target } : {}) },
      updatedAt: now,
    })
    await db.campaigns.put({ ...campaign, prosperityMarks: addProsperity(campaign.prosperityMarks, 1), updatedAt: now })
    return true
  })
}

export type UndoRefusal = 'class' | 'next' | 'item'

/**
 * Back to the table, with the gold and the items, and the box closed again. Refused, changing nothing, when someone
 * plays the class it opened (`class`), the player already has a character with its bonus (`next`), or an item was bought (`item`).
 */
export async function undoRetirement(characterId: string, cards: readonly SupplyItem[], db: CandlehavenDb = defaultDb): Promise<UndoRefusal | undefined> {
  return db.transaction('rw', db.campaigns, db.characters, db.reveals, async () => {
    const character = await db.characters.get(characterId)
    const campaign = character && (await db.campaigns.get(character.campaignId))
    if (!campaign || !character.retirement) return undefined
    const { retirement, playerNumber, ...rest } = character
    const all = await db.characters.where('campaignId').equals(campaign.id).toArray()
    if (character.player !== '' && all.some((c) => c.player === character.player && c.createdAt >= retirement.at && c.retiredBefore)) return 'next'
    for (const id of retirement.items) {
      const card = cards.find((c) => c.id === id)
      if (card && (await shopCopies(db, campaign.id, card)) < 1) return 'item'
    }
    const opening = retirementOpeningId(characterId)
    if (campaign.opened?.[opening] && !(await undoOpening(campaign.id, opening, db))) return 'class'

    const now = Date.now()
    const back: CharacterRow = { ...rest, status: 'active', gold: retirement.gold, items: retirement.items, updatedAt: now }
    if (retirement.equipped) back.equipped = retirement.equipped
    // The number may be someone else's by now.
    if (playerNumber !== undefined && !all.some((c) => c.status === 'active' && c.playerNumber === playerNumber)) back.playerNumber = playerNumber
    await db.characters.put(back)
    const current = (await db.campaigns.get(campaign.id)) ?? campaign
    await db.campaigns.put({ ...current, prosperityMarks: Math.max(0, current.prosperityMarks - 1), updatedAt: now })
    return undefined
  })
}
