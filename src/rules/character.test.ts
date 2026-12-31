import { describe, expect, it } from 'vitest'
import { baseCards, cardChoices, cardPool, classesLeft, markedPerks, pendingCards, tapPerkBox, toggleHandCard } from './character.ts'

// Made-up cards: no game content.
const cards = [
  { cardId: 1, level: 1 },
  { cardId: 2, level: 'X' },
  { cardId: 3, level: 2 },
  { cardId: 4, level: 2 },
  { cardId: 5, level: 3 },
]

it('offers each class to one seat only', () => {
  expect(classesLeft(['a', 'b', 'c'], ['a', '', 'c'], 1)).toEqual(['b'])
  expect(classesLeft(['a', 'b', 'c'], ['a', '', 'c'], 0)).toEqual(['a', 'b'])
  expect(classesLeft(['a', 'b'], ['', ''], 0)).toEqual(['a', 'b'])
})

describe('perk boxes', () => {
  it('marks up to the tapped box and unmarks from it', () => {
    expect(tapPerkBox([], 1, 0, 2, 3)).toEqual([0, 1])
    expect(tapPerkBox([0, 1], 1, 1, 2, 3)).toEqual([0, 2])
    expect(tapPerkBox([0, 2], 1, 0, 2, 3)).toEqual([0, 0])
    expect(markedPerks([1, 2, 0])).toBe(3)
  })

  it('refuses to mark more boxes than earned', () => {
    const perks = [1, 0]
    expect(tapPerkBox(perks, 1, 0, 1, 1)).toBe(perks)
  })
})

describe('ability cards', () => {
  it('starts with the level 1 and X cards', () => {
    expect(baseCards(cards).map((c) => c.cardId)).toEqual([1, 2])
    expect(cardPool(cards, ['4']).map((c) => c.cardId)).toEqual([1, 2, 4])
  })

  it('offers cards up to the new level, not owned', () => {
    expect(cardChoices(cards, 2, []).map((c) => c.cardId)).toEqual([3, 4])
    expect(cardChoices(cards, 3, ['3']).map((c) => c.cardId)).toEqual([4, 5])
  })

  it('counts the cards still to choose', () => {
    expect(pendingCards(1, [])).toBe(0)
    expect(pendingCards(3, ['3'])).toBe(1)
  })

  it('keeps the hand within its size', () => {
    expect(toggleHandCard(['1'], '2', 2)).toEqual(['1', '2'])
    const full = ['1', '2']
    expect(toggleHandCard(full, '3', 2)).toBe(full)
    expect(toggleHandCard(full, '1', 2)).toEqual(['2'])
  })
})
