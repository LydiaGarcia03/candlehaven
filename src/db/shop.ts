/** Buying, selling and applying chests to a campaign. Each is one transaction from the stored state. */
import { buyPrice, prosperityLevel, sellPrice, xpForLevel } from '../rules/campaign.ts'
import type { ChestGains } from '../rules/chest-rewards.ts'
import { buyRefusal, copiesInShop, designOrigin, isLoot, lootOrigin, lootOutcome, type BuyRefusal, type SupplyItem } from '../rules/items.ts'
import { db as defaultDb, type CandlehavenDb, type CharacterRow, type ChestApplied, type RevealRow } from './database.ts'
import { newReveal } from './reveal-ids.ts'

const tables = (db: CandlehavenDb) => [db.campaigns, db.characters, db.reveals]

const revealOf = (db: CandlehavenDb, campaignId: string, kind: 'chest' | 'item' | 'scenario', id: string) =>
  db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, kind, id])

/** Copies of an item left in the campaign's shop. */
export async function shopCopies(db: CandlehavenDb, campaignId: string, item: SupplyItem): Promise<number> {
  const campaign = await db.campaigns.get(campaignId)
  const reveals = await revealOf(db, campaignId, 'item', item.id).toArray()
  const characters = await db.characters.where('[campaignId+status]').equals([campaignId, 'active']).toArray()
  const owners = characters.filter((c) => c.items.includes(item.id)).length
  return copiesInShop(item, prosperityLevel(campaign?.prosperityMarks ?? 0), reveals.map((r) => r.origin), owners)
}

async function getOrThrow(db: CandlehavenDb, characterId: string): Promise<CharacterRow> {
  const character = await db.characters.get(characterId)
  if (!character) throw new Error(`Personagem ${characterId} não encontrado`)
  return character
}

const without = (items: readonly string[], id: string) => items.filter((x) => x !== id)

export type BuyResult = { price: number } | { refused: BuyRefusal }

/** Buys one copy at the price of the campaign's reputation. */
export async function buyItem(characterId: string, item: SupplyItem, db: CandlehavenDb = defaultDb): Promise<BuyResult> {
  return db.transaction('rw', tables(db), async (): Promise<BuyResult> => {
    const character = await getOrThrow(db, characterId)
    const reputation = (await db.campaigns.get(character.campaignId))?.reputation ?? 0
    const refused = buyRefusal(item, character, reputation, await shopCopies(db, character.campaignId, item))
    if (refused) return { refused }
    const price = buyPrice(item.cost, reputation)
    await db.characters.put({ ...character, gold: character.gold - price, items: [...character.items, item.id], updatedAt: Date.now() })
    return { price }
  })
}

/** Takes back a purchase, for the price paid. False if the item is no longer there. */
export async function undoBuy(characterId: string, itemId: string, price: number, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.characters, async () => {
    const character = await getOrThrow(db, characterId)
    if (!character.items.includes(itemId)) return false
    await db.characters.put({ ...character, gold: character.gold + price, items: without(character.items, itemId), updatedAt: Date.now() })
    return true
  })
}

/** Sells an owned item for half its printed price; the copy goes back to the shop. Undefined if not owned. */
export async function sellItem(characterId: string, item: SupplyItem, db: CandlehavenDb = defaultDb): Promise<number | undefined> {
  return db.transaction('rw', db.characters, async () => {
    const character = await getOrThrow(db, characterId)
    if (!character.items.includes(item.id)) return undefined
    const price = sellPrice(item.cost)
    await db.characters.put({ ...character, gold: character.gold + price, items: without(character.items, item.id), updatedAt: Date.now() })
    return price
  })
}

/** Takes back a sale. False if the gold was spent, or the copy is already with someone else. */
export async function undoSell(characterId: string, item: SupplyItem, price: number, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', tables(db), async () => {
    const character = await getOrThrow(db, characterId)
    if (character.gold < price || character.items.includes(item.id)) return false
    if ((await shopCopies(db, character.campaignId, item)) < 1) return false
    await db.characters.put({ ...character, gold: character.gold - price, items: [...character.items, item.id], updatedAt: Date.now() })
    return true
  })
}

const NOTHING_GIVEN = (): ChestApplied => ({ gold: 0, xp: 0, checkmarks: 0, items: [], sold: [], added: [] })

/**
 * Gives a chest's or a scenario's gains: gold, XP, checkmarks and items to the character, designs to the shop,
 * scenarios to the list. An item they already have, or with no copy left, is sold at once; without a character the
 * items go to the shop. `source` is the origin recorded: `chest:7`, `scenario:1`. Runs inside the caller's transaction.
 */
export async function giveGains(
  db: CandlehavenDb,
  campaignId: string,
  source: string,
  characterId: string | undefined,
  gains: ChestGains,
  cards: readonly SupplyItem[],
): Promise<ChestApplied> {
  const now = Date.now()
  const applied = NOTHING_GIVEN()
  const campaign = await db.campaigns.get(campaignId)
  const prosperity = prosperityLevel(campaign?.prosperityMarks ?? 0)
  const add = async (kind: 'item' | 'scenario', id: string, origin: string) => {
    const row = newReveal({ campaignId, kind, contentId: id, at: now, origin })
    await db.reveals.add(row)
    applied.added.push({ kind, id, syncId: row.syncId })
  }

  if (characterId !== undefined) {
    Object.assign(applied, { characterId, gold: gains.gold, xp: gains.xp, checkmarks: gains.checkmarks })
  }
  for (const id of gains.items) {
    const card = cards.find((c) => c.id === id)
    // Each looted card is one more copy in the campaign, unless the prosperity already brought them all.
    if (card?.unlockProsperity === undefined || card.unlockProsperity > prosperity) await add('item', id, source)
    if (characterId === undefined || !card) continue
    const character = await getOrThrow(db, characterId)
    const outcome = lootOutcome(card, character.items, (await shopCopies(db, campaignId, card)) < 1)
    if (outcome.kept) {
      applied.items.push(id)
      await db.characters.put({ ...character, items: [...character.items, id], updatedAt: now })
    } else {
      applied.sold.push(id)
      applied.gold += outcome.gold
    }
  }
  if (characterId !== undefined) {
    const character = await getOrThrow(db, characterId)
    await db.characters.put({
      ...character,
      gold: character.gold + applied.gold,
      xp: character.xp + applied.xp,
      checkmarks: character.checkmarks + applied.checkmarks,
      updatedAt: now,
    })
  }
  for (const id of gains.designs) {
    const known = await revealOf(db, campaignId, 'item', id).toArray()
    if (!known.some((r) => !isLoot(r.origin))) await add('item', id, designOrigin(source.replace('chest:', '')))
  }
  for (const id of gains.scenarios) {
    if (!(await revealOf(db, campaignId, 'scenario', id).first())) await add('scenario', id, source)
  }
  return applied
}

/** Applies a chest already opened in the campaign, once, inside the caller's transaction. */
export async function applyChestInside(
  db: CandlehavenDb,
  campaignId: string,
  chestId: string,
  characterId: string | undefined,
  gains: ChestGains,
  cards: readonly SupplyItem[],
): Promise<ChestApplied | undefined> {
  const chest = await revealOf(db, campaignId, 'chest', chestId).first()
  if (!chest || chest.applied) return undefined
  const applied = await giveGains(db, campaignId, lootOrigin(chestId), characterId, gains, cards)
  await db.reveals.put({ ...chest, applied })
  await db.campaigns.update(campaignId, { updatedAt: Date.now() })
  return applied
}

/** Applies an opened chest to the campaign. Undefined if not opened or already applied. */
export async function applyCampaignChest(
  campaignId: string,
  chestId: string,
  characterId: string | undefined,
  gains: ChestGains,
  cards: readonly SupplyItem[],
  db: CandlehavenDb = defaultDb,
): Promise<ChestApplied | undefined> {
  return db.transaction('rw', tables(db), async () => applyChestInside(db, campaignId, chestId, characterId, gains, cards))
}

/**
 * Takes back what a chest gave; it stays opened. False when that is no longer possible: the gold was spent, or an
 * item it brought is not where it was left.
 */
export async function undoCampaignChest(campaignId: string, chestId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', tables(db), async () => {
    const chest = await revealOf(db, campaignId, 'chest', chestId).first()
    if (!chest?.applied) return false
    const { applied, ...opened } = chest
    const characters = await db.characters.where('campaignId').equals(campaignId).toArray()
    const character = characters.find((c) => c.id === applied.characterId)
    if (character && (character.gold < applied.gold || !applied.items.every((id) => character.items.includes(id)))) return false

    const added: (ChestApplied['added'][number] & { rows: RevealRow[] })[] = []
    for (const a of applied.added) added.push({ ...a, rows: await revealOf(db, campaignId, a.kind as 'item' | 'scenario', a.id).toArray() })
    // The row this chest added; older records did not keep its ID.
    const mine = added.flatMap((a) => a.rows.find((r) => (a.syncId === undefined ? true : r.syncId === a.syncId))?.id ?? [])
    for (const { kind, id, rows } of added) {
      if (kind !== 'item') continue
      // Without this chest's copies, is there still one for everyone else who has the item?
      const left = rows.filter((r) => r.id !== undefined && !mine.includes(r.id))
      const holders = characters.filter((c) => c.items.includes(id) && !(c === character && applied.items.includes(id))).length
      if (left.every((r) => isLoot(r.origin)) && holders > left.length) return false
    }

    if (character) {
      await db.characters.put({
        ...character,
        gold: character.gold - applied.gold,
        xp: Math.max(xpForLevel(character.level), character.xp - applied.xp),
        checkmarks: Math.max(0, character.checkmarks - applied.checkmarks),
        items: character.items.filter((id) => !applied.items.includes(id)),
        updatedAt: Date.now(),
      })
    }
    await db.reveals.bulkDelete(mine)
    await db.reveals.put(opened)
    return true
  })
}
