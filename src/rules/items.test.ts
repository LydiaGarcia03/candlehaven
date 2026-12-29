import { describe, expect, it } from 'vitest'
import type { ItemSlot } from './campaign.ts'
import { chestGains } from './chest-rewards.ts'
import { buyRefusal, canEquip, copiesInPlay, copiesInShop, designOrigin, lootOrigin, lootOutcome, takenItems, toggleTaken } from './items.ts'

// Made-up items: no game content.
const boots = { id: '1', cost: 15, count: 2, unlockProsperity: 1 }
const cloak = { id: '4', cost: 25, count: 2 }

describe('copies in the shop', () => {
  it('has every copy once the prosperity or a design brings the item', () => {
    expect(copiesInPlay(boots, 1, [])).toBe(2)
    expect(copiesInPlay({ ...boots, unlockProsperity: 3 }, 2, [])).toBe(0)
    expect(copiesInPlay(cloak, 1, [designOrigin('8')])).toBe(2)
    expect(copiesInPlay(cloak, 1, ['number'])).toBe(2)
  })

  it('has only the looted copy when the card came out of a chest', () => {
    expect(copiesInPlay(cloak, 1, [lootOrigin('8')])).toBe(1)
    expect(copiesInShop(cloak, 1, [lootOrigin('8')], 1)).toBe(0)
  })
})

describe('buying', () => {
  it('needs a copy, the gold with the reputation change, and no other copy of the same item', () => {
    expect(buyRefusal(boots, { gold: 15, items: [] }, 0, 1)).toBeUndefined()
    expect(buyRefusal(boots, { gold: 14, items: [] }, 0, 1)).toBe('gold')
    expect(buyRefusal(boots, { gold: 14, items: [] }, 4, 1)).toBeUndefined()
    expect(buyRefusal(boots, { gold: 15, items: [] }, -4, 1)).toBe('gold')
    expect(buyRefusal(boots, { gold: 99, items: [] }, 0, 0)).toBe('soldOut')
    expect(buyRefusal(boots, { gold: 99, items: ['1'] }, 0, 1)).toBe('owned')
  })
})

describe('looting an item', () => {
  it('keeps it, or sells it at once for half the price when already owned or no copy is left', () => {
    expect(lootOutcome(cloak, [], false)).toEqual({ kept: true })
    expect(lootOutcome(cloak, ['4'], false)).toEqual({ kept: false, gold: 12 })
    expect(lootOutcome(cloak, [], true)).toEqual({ kept: false, gold: 12 })
  })
})

describe('items taken into a scenario', () => {
  const slots: Record<string, ItemSlot> = { hat: 'head', cap: 'head', sword: 'onehand', dagger: 'onehand', bow: 'twohand', potion: 'small', ring: 'small' }
  const slotOf = (id: string) => slots[id]

  it('starts with the owned items that fit, oldest first', () => {
    expect(takenItems(undefined, ['hat', 'cap', 'sword', 'bow', 'potion', 'ring'], slotOf, 1)).toEqual(['hat', 'sword', 'potion'])
    expect(takenItems(undefined, ['potion', 'ring'], slotOf, 3)).toEqual(['potion', 'ring'])
  })

  it('keeps the last choice, even an empty one, without what was sold', () => {
    expect(takenItems(['cap', 'sword'], ['hat', 'cap'], slotOf, 1)).toEqual(['cap'])
    expect(takenItems([], ['hat'], slotOf, 1)).toEqual([])
  })

  it('refuses what does not fit: a two-hand item needs both hands', () => {
    expect(canEquip(['sword', 'dagger'], 'bow', slotOf, 9)).toBe(false)
    const taken = ['sword']
    expect(toggleTaken(taken, 'bow', slotOf, 1)).toBe(taken)
    expect(toggleTaken(taken, 'dagger', slotOf, 1)).toEqual(['sword', 'dagger'])
    expect(toggleTaken(taken, 'sword', slotOf, 1)).toEqual([])
    expect(canEquip([], 'unknown', slotOf, 9)).toBe(false)
  })
})

describe('chest rewards', () => {
  it('sorts what goes to the character, the shop and the scenario list', () => {
    expect(
      chestGains([
        { type: 'gold', value: '10' },
        { type: 'experience', value: '5' },
        { type: 'battleGoal', value: '1' },
        { type: 'item', value: '12+13' },
        { type: 'itemDesign', value: '20' },
        { type: 'scenario', value: '30' },
        { type: 'damage', value: '3' },
        { type: 'randomItemDesign' },
      ]),
    ).toEqual({ gold: 10, xp: 5, checkmarks: 1, items: ['12', '13'], designs: ['20'], scenarios: ['30'] })
  })
})
