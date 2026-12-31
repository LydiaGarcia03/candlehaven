import { describe, expect, it } from 'vitest'
import {
  advanceToProsperity,
  buyPrice,
  minCheckmarks,
  canLevelUp,
  checkmarksToNextPerk,
  clampReputation,
  equipLimits,
  extraAbilityCards,
  fitsEquipLimits,
  levelForXp,
  marksToNextProsperity,
  maxStartingLevel,
  nextLevelXp,
  perksEarned,
  perksFromCheckmarks,
  prosperityLevel,
  prosperityRange,
  nextCheaperReputation,
  reputationPriceChange,
  sellPrice,
  startingGold,
  xpForLevel,
} from './campaign.ts'

describe('character level', () => {
  it('follows the XP table: 45, 95, 150, 210, 275, 345, 420, 500', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map(xpForLevel)).toEqual([0, 45, 95, 150, 210, 275, 345, 420, 500])
    expect(levelForXp(0)).toBe(1)
    expect(levelForXp(44)).toBe(1)
    expect(levelForXp(45)).toBe(2)
    expect(levelForXp(499)).toBe(8)
    expect(levelForXp(900)).toBe(9)
  })

  it('levels up only when the XP reaches the next level, never past 9', () => {
    expect(canLevelUp(1, 44)).toBe(false)
    expect(canLevelUp(1, 45)).toBe(true)
    expect(canLevelUp(2, 60)).toBe(false)
    expect(canLevelUp(9, 900)).toBe(false)
    expect(nextLevelXp(1)).toBe(45)
    expect(nextLevelXp(9)).toBeUndefined()
  })
})

describe('advancing to the prosperity level', () => {
  it('raises level and XP to the prosperity level, never lowering the XP', () => {
    expect(advanceToProsperity(1, 20, 3)).toEqual({ level: 3, xp: 95 })
    expect(advanceToProsperity(1, 120, 2)).toEqual({ level: 2, xp: 120 })
    expect(advanceToProsperity(3, 95, 3)).toBeUndefined()
  })

  it('does not let checkmarks drop below an earned perk', () => {
    expect(minCheckmarks(2)).toBe(0)
    expect(minCheckmarks(5)).toBe(3)
  })
})

describe('prosperity', () => {
  it('follows the marks table: 4, 9, 15, 22, 30, 39, 50, 64', () => {
    expect([0, 3, 4, 8, 9, 15, 22, 30, 39, 50, 63, 64, 80].map(prosperityLevel)).toEqual([1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 8, 9, 9])
    expect(marksToNextProsperity(0)).toBe(4)
    expect(marksToNextProsperity(5)).toBe(4)
    expect(marksToNextProsperity(64)).toBeUndefined()
    expect(prosperityRange(2)).toEqual({ level: 1, from: 0, to: 4 })
    expect(prosperityRange(10)).toEqual({ level: 3, from: 9, to: 15 })
    expect(prosperityRange(70)).toEqual({ level: 9, from: 64, to: undefined })
  })

  it('caps the starting level of a new character', () => {
    expect(maxStartingLevel(0)).toBe(1)
    expect(maxStartingLevel(9)).toBe(3)
  })
})

describe('gold and prices', () => {
  it('gives a new character 15 × (level + 1) gold', () => {
    expect(startingGold(1)).toBe(30)
    expect(startingGold(3)).toBe(60)
  })

  it('changes prices with the reputation, discount when positive', () => {
    expect([0, 2, 3, 6, 7, 10, 11, 14, 15, 18, 19, 20].map(reputationPriceChange)).toEqual([0, 0, -1, -1, -2, -2, -3, -3, -4, -4, -5, -5])
    expect([-2, -3, -7, -11, -15, -19, -20].map(reputationPriceChange)).toEqual([0, 1, 2, 3, 4, 5, 5])
    expect([-20, -3, -2, 0, 3, 18, 19, 20].map(nextCheaperReputation)).toEqual([-18, -2, 3, 3, 7, 19, undefined, undefined])
    expect(buyPrice(20, 7)).toBe(18)
    expect(buyPrice(20, -7)).toBe(22)
    expect(buyPrice(2, 20)).toBe(0)
  })

  it('sells for half the printed price, rounded down', () => {
    expect(sellPrice(25)).toBe(12)
    expect(sellPrice(10)).toBe(5)
  })

  it('keeps the reputation between −20 and +20', () => {
    expect(clampReputation(25)).toBe(20)
    expect(clampReputation(-21)).toBe(-20)
  })
})

describe('perks', () => {
  it('gives 1 perk per 3 checkmarks, up to 6, carrying the rest', () => {
    expect(perksFromCheckmarks(2)).toBe(0)
    expect(perksFromCheckmarks(3)).toBe(1)
    expect(perksFromCheckmarks(7)).toBe(2)
    expect(perksFromCheckmarks(30)).toBe(6)
    expect(checkmarksToNextPerk(4)).toBe(2)
    expect(checkmarksToNextPerk(18)).toBeUndefined()
  })

  it('counts levels, checkmarks and the retirement bonus', () => {
    expect(perksEarned(1, 0)).toBe(0)
    expect(perksEarned(3, 4, 1)).toBe(4)
  })

  it('adds one ability card per level above 1', () => {
    expect(extraAbilityCards(1)).toBe(0)
    expect(extraAbilityCards(4)).toBe(3)
  })
})

describe('equipped items', () => {
  it('allows small items up to half the level, rounded up', () => {
    expect(equipLimits(1).small).toBe(1)
    expect(equipLimits(4).small).toBe(2)
    expect(equipLimits(5).small).toBe(3)
  })

  it('takes both hands for a two-hand item', () => {
    expect(fitsEquipLimits(['head', 'body', 'legs', 'onehand', 'onehand', 'small'], 1)).toBe(true)
    expect(fitsEquipLimits(['twohand', 'onehand'], 1)).toBe(false)
    expect(fitsEquipLimits(['head', 'head'], 9)).toBe(false)
    expect(fitsEquipLimits(['small', 'small'], 2)).toBe(false)
  })
})
