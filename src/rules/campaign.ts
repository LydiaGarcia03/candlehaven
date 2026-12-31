/**
 * Campaign and character rules (docs/regras.md, "Evolução", "Cidade" and "Itens"). Pure functions.
 */

export const MIN_CHARACTER_LEVEL = 1
export const MAX_CHARACTER_LEVEL = 9

/** Total XP needed for each level, 1 to 9. */
const XP_FOR_LEVEL = [0, 45, 95, 150, 210, 275, 345, 420, 500] as const

/** Total prosperity marks needed for each prosperity level, 1 to 9. */
const MARKS_FOR_PROSPERITY = [0, 4, 9, 15, 22, 30, 39, 50, 64] as const

export const MIN_REPUTATION = -20
export const MAX_REPUTATION = 20

/** Checkmarks per perk, and how many perks can come that way. */
export const CHECKMARKS_PER_PERK = 3
export const MAX_CHECKMARK_PERKS = 6

const clampLevel = (level: number) => Math.min(MAX_CHARACTER_LEVEL, Math.max(MIN_CHARACTER_LEVEL, Math.trunc(level)))

/** XP a character must have to be at this level (also the XP a new character starts with at this level). */
export function xpForLevel(level: number): number {
  return XP_FOR_LEVEL[clampLevel(level) - 1] ?? 0
}

/** The level this much XP allows. Levelling up only happens in town: the character's level is stored apart. */
export function levelForXp(xp: number): number {
  let level = MIN_CHARACTER_LEVEL
  XP_FOR_LEVEL.forEach((needed, index) => {
    if (xp >= needed) level = index + 1
  })
  return level
}

/** XP for the next level, or undefined at level 9. */
export function nextLevelXp(level: number): number | undefined {
  return level >= MAX_CHARACTER_LEVEL ? undefined : xpForLevel(level + 1)
}

/** In town, a character whose XP reaches the next level may level up. */
export function canLevelUp(level: number, xp: number): boolean {
  return level < MAX_CHARACTER_LEVEL && levelForXp(xp) > level
}

/**
 * When prosperity rises, a character below it may advance to it at once: the level becomes the prosperity level and
 * the XP the minimum of that level (the cards and perks of each level are then chosen as in a normal level up).
 * Returns undefined when the character is not below the prosperity level.
 */
export function advanceToProsperity(level: number, xp: number, prosperity: number): { level: number; xp: number } | undefined {
  if (level >= prosperity) return undefined
  const next = clampLevel(prosperity)
  return { level: next, xp: Math.max(xp, xpForLevel(next)) }
}

/** The fewest checkmarks a character can go down to: losing one may not cost an earned perk. */
export function minCheckmarks(checkmarks: number): number {
  return perksFromCheckmarks(checkmarks) * CHECKMARKS_PER_PERK
}

/** Total prosperity marks the city needs to be at this level. */
export function prosperityMarks(level: number): number {
  return MARKS_FOR_PROSPERITY[clampLevel(level) - 1] ?? 0
}

/** Prosperity level for the marks on the city track. */
export function prosperityLevel(marks: number): number {
  let level = 1
  MARKS_FOR_PROSPERITY.forEach((needed, index) => {
    if (marks >= needed) level = index + 1
  })
  return level
}

/** Prosperity marks gained or lost. Losing never goes below the minimum of the current level. */
export function addProsperity(marks: number, change: number): number {
  const floor = MARKS_FOR_PROSPERITY[prosperityLevel(marks) - 1] ?? 0
  return change >= 0 ? marks + change : Math.max(floor, marks + change)
}

/** The marks of the current prosperity level: from its first mark to the next level's (undefined at level 9). */
export function prosperityRange(marks: number): { level: number; from: number; to: number | undefined } {
  const level = prosperityLevel(marks)
  return { level, from: MARKS_FOR_PROSPERITY[level - 1] ?? 0, to: MARKS_FOR_PROSPERITY[level] }
}

/** Marks still missing for the next prosperity level, or undefined at level 9. */
export function marksToNextProsperity(marks: number): number | undefined {
  const level = prosperityLevel(marks)
  const next = MARKS_FOR_PROSPERITY[level]
  return next === undefined ? undefined : next - marks
}

/** Gold of a new character starting at this level: 15 × (level + 1). */
export function startingGold(level: number): number {
  return 15 * (clampLevel(level) + 1)
}

/** The highest level a new character may start at: the prosperity level. */
export function maxStartingLevel(prosperityMarks: number): number {
  return prosperityLevel(prosperityMarks)
}

/**
 * Price change for the reputation: ±3–6 → 1, ±7–10 → 2, ±11–14 → 3, ±15–18 → 4, ±19–20 → 5.
 * Positive reputation gives a discount (negative change), negative makes items dearer.
 */
export function reputationPriceChange(reputation: number): number {
  const size = Math.abs(Math.trunc(reputation))
  const steps = size >= 19 ? 5 : size >= 15 ? 4 : size >= 11 ? 3 : size >= 7 ? 2 : size >= 3 ? 1 : 0
  if (steps === 0) return 0
  return reputation > 0 ? -steps : steps
}

/** The next reputation at which the shop gets cheaper, or undefined at the best price. */
export function nextCheaperReputation(reputation: number): number | undefined {
  for (let next = clampReputation(reputation) + 1; next <= MAX_REPUTATION; next++) {
    if (reputationPriceChange(next) < reputationPriceChange(reputation)) return next
  }
  return undefined
}

/** What an item costs in the shop with this reputation. Never below 0. */
export function buyPrice(cost: number, reputation: number): number {
  return Math.max(0, cost + reputationPriceChange(reputation))
}

/** Selling gives half the item's printed price, rounded down. */
export function sellPrice(cost: number): number {
  return Math.floor(cost / 2)
}

export function clampReputation(value: number): number {
  return Math.min(MAX_REPUTATION, Math.max(MIN_REPUTATION, Math.trunc(value)))
}

/** Perks from checkmarks: 1 for every 3, up to 6. */
export function perksFromCheckmarks(checkmarks: number): number {
  return Math.min(MAX_CHECKMARK_PERKS, Math.floor(Math.max(0, checkmarks) / CHECKMARKS_PER_PERK))
}

/** Checkmarks still missing for the next perk, or undefined once the 6 checkmark perks are earned. */
export function checkmarksToNextPerk(checkmarks: number): number | undefined {
  if (perksFromCheckmarks(checkmarks) >= MAX_CHECKMARK_PERKS) return undefined
  return CHECKMARKS_PER_PERK - (Math.max(0, checkmarks) % CHECKMARKS_PER_PERK)
}

/**
 * How many perks a character may mark: one per level above 1, one per 3 checkmarks (up to 6) and the
 * player's retirement bonus (one per character they retired before).
 */
export function perksEarned(level: number, checkmarks: number, retirementBonus = 0): number {
  return clampLevel(level) - 1 + perksFromCheckmarks(checkmarks) + Math.max(0, retirementBonus)
}

/** Ability cards a character gains beyond the level 1 and X cards: one per level above 1. */
export function extraAbilityCards(level: number): number {
  return clampLevel(level) - 1
}

export type ItemSlot = 'head' | 'body' | 'legs' | 'onehand' | 'twohand' | 'small'

/** How many items of each slot can be equipped. Hands: 2 one-hand items or 1 two-hand item. */
export function equipLimits(level: number): Record<'head' | 'body' | 'legs' | 'hands' | 'small', number> {
  return { head: 1, body: 1, legs: 1, hands: 2, small: Math.ceil(clampLevel(level) / 2) }
}

/** Whether these slots fit the equip limits (a two-hand item takes both hands). */
export function fitsEquipLimits(slots: readonly ItemSlot[], level: number): boolean {
  const limits = equipLimits(level)
  const count = (slot: ItemSlot) => slots.filter((s) => s === slot).length
  const hands = count('onehand') + 2 * count('twohand')
  return count('head') <= limits.head && count('body') <= limits.body && count('legs') <= limits.legs && hands <= limits.hands && count('small') <= limits.small
}
