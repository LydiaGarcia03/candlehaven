/**
 * Item rules (docs/regras.md, "Itens"): copies in the city's supply, buying, looting and what a character takes
 * into a scenario. Pure: item data comes in from the reveal gate.
 */
import { buyPrice, fitsEquipLimits, sellPrice, type ItemSlot } from './campaign.ts'

export interface SupplyItem {
  id: string
  cost: number
  /** Copies of this card in the box. */
  count: number
  unlockProsperity?: number | undefined
}

/** Origin of an item that came out of a chest as a card (not as a design): only that copy is in the campaign. */
export const lootOrigin = (chestId: string) => `chest:${chestId}`
export const designOrigin = (chestId: string) => `design:${chestId}`

/** Whether this reveal is a single card, from a chest or a scenario's reward, rather than a design with every copy. */
export const isLoot = (origin: string) => origin.startsWith('chest:') || origin.startsWith('scenario:')

/**
 * Copies of an item in the campaign, in the shop or with characters. Prosperity and designs bring every copy;
 * a card looted from a chest brings only itself.
 */
export function copiesInPlay(item: SupplyItem, prosperity: number, origins: readonly string[]): number {
  if (item.unlockProsperity !== undefined && item.unlockProsperity <= prosperity) return item.count
  if (origins.some((o) => !isLoot(o))) return item.count
  return Math.min(item.count, origins.length)
}

/** Copies left in the shop. `owners`: active characters who have one. */
export function copiesInShop(item: SupplyItem, prosperity: number, origins: readonly string[], owners: number): number {
  return Math.max(0, copiesInPlay(item, prosperity, origins) - owners)
}

export type BuyRefusal = 'owned' | 'soldOut' | 'gold'

/** Why this character cannot buy the item, or undefined when they can. */
export function buyRefusal(
  item: SupplyItem,
  buyer: { gold: number; items: readonly string[] },
  reputation: number,
  inShop: number,
): BuyRefusal | undefined {
  if (buyer.items.includes(item.id)) return 'owned'
  if (inShop <= 0) return 'soldOut'
  return buyer.gold < buyPrice(item.cost, reputation) ? 'gold' : undefined
}

/**
 * An item looted from a chest. Whoever already has it gets its sell value at once and the copy goes to the shop;
 * the same when every copy is already with someone.
 */
export function lootOutcome(item: SupplyItem, owned: readonly string[], everyCopyTaken: boolean): { kept: true } | { kept: false; gold: number } {
  return owned.includes(item.id) || everyCopyTaken ? { kept: false, gold: sellPrice(item.cost) } : { kept: true }
}

export type SlotOf = (itemId: string) => ItemSlot | undefined

const slotsOf = (ids: readonly string[], slotOf: SlotOf) => ids.flatMap((id) => slotOf(id) ?? [])

/** Whether one more item fits what the character already takes. */
export function canEquip(taken: readonly string[], itemId: string, slotOf: SlotOf, level: number): boolean {
  const slot = slotOf(itemId)
  return slot !== undefined && fitsEquipLimits([...slotsOf(taken, slotOf), slot], level)
}

/**
 * The items a character takes into the scenario: the last choice, without what was sold since. With no choice yet,
 * the owned items that fit, oldest first.
 */
export function takenItems(chosen: readonly string[] | undefined, owned: readonly string[], slotOf: SlotOf, level: number): string[] {
  const wanted = chosen === undefined ? owned : owned.filter((id) => chosen.includes(id))
  return wanted.reduce<string[]>((taken, id) => (canEquip(taken, id, slotOf, level) ? [...taken, id] : taken), [])
}

/** Takes or leaves an item. One that does not fit is refused (same array back). */
export function toggleTaken(taken: readonly string[], itemId: string, slotOf: SlotOf, level: number): readonly string[] {
  if (taken.includes(itemId)) return taken.filter((id) => id !== itemId)
  return canEquip(taken, itemId, slotOf, level) ? [...taken, itemId] : taken
}
