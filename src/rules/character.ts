/**
 * Character sheet rules (docs/regras.md, "Evolução"): perk boxes, the ability card pool and the hand.
 * Pure: the screen passes the class data it got from the reveal gate.
 */
import { extraAbilityCards } from './campaign.ts'

/** Boxes marked over all perks. */
export function markedPerks(perks: readonly number[]): number {
  return perks.reduce((sum, n) => sum + Math.max(0, n), 0)
}

/**
 * Tapping box `box` (from 0) of perk `index`, which has `boxes` boxes: an unmarked box marks it and the ones before;
 * a marked box unmarks it and the ones after. Marking more than `earned` boxes in all is refused (same array back).
 */
export function tapPerkBox(perks: readonly number[], index: number, box: number, boxes: number, earned: number): readonly number[] {
  const current = perks[index] ?? 0
  const next = box < current ? box : Math.min(boxes, box + 1)
  if (next > current && markedPerks(perks) - current + next > earned) return perks
  const result = Array.from({ length: Math.max(perks.length, index + 1) }, (_, i) => perks[i] ?? 0)
  result[index] = next
  return result
}

/** The classes this seat can still take: a scenario has room for only one copy of each class. `chosen` has one class per seat, or ''. */
export function classesLeft(classIds: readonly string[], chosen: readonly string[], seat: number): string[] {
  return classIds.filter((id) => !chosen.some((other, i) => i !== seat && other === id))
}

/**
 * How many characters this player retired before the next one: each gives one more perk. Counts those the campaign
 * recorded, or what the last ones already carried, whichever is more (a campaign may be older than the app).
 */
export function retirementsBefore(player: string, retired: readonly { player: string; retiredBefore?: number }[]): number {
  const theirs = player === '' ? [] : retired.filter((c) => c.player === player)
  return Math.max(theirs.length, ...theirs.map((c) => (c.retiredBefore ?? 0) + 1), 0)
}

export interface CardRef {
  cardId: number
  level: number | string
}

const isBase = (card: CardRef) => card.level === 'X' || Number(card.level) === 1

/** The level 1 and X cards every character of the class has. */
export function baseCards<T extends CardRef>(cards: readonly T[]): T[] {
  return cards.filter(isBase)
}

/** Every card a character of this level could have: the base cards and those up to its level. */
export function cardsUpTo<T extends CardRef>(cards: readonly T[], level: number): T[] {
  return cards.filter((c) => isBase(c) || Number(c.level) <= level)
}

/** Cards a level up may add: above level 1, up to the character's level, not yet in the pool. */
export function cardChoices<T extends CardRef>(cards: readonly T[], level: number, owned: readonly string[]): T[] {
  return cards.filter((c) => !isBase(c) && Number(c.level) <= level && !owned.includes(String(c.cardId)))
}

/** Cards still to choose: one per level above 1, minus those chosen. */
export function pendingCards(level: number, owned: readonly string[]): number {
  return Math.max(0, extraAbilityCards(level) - owned.length)
}

/** Every card the character can take into a scenario: the base cards and the ones gained by levelling. */
export function cardPool<T extends CardRef>(cards: readonly T[], owned: readonly string[]): T[] {
  return cards.filter((c) => isBase(c) || owned.includes(String(c.cardId)))
}

/** Adds or removes a card from the hand. Adding past the hand size is refused (same array back). */
export function toggleHandCard(hand: readonly string[], cardId: string, handSize: number): readonly string[] {
  if (hand.includes(cardId)) return hand.filter((id) => id !== cardId)
  if (hand.length >= handSize) return hand
  return [...hand, cardId]
}
