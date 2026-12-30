import { describe, expect, it } from 'vitest'
import { BASE_DECK_SIZE, modifierDeck, perkCards } from './modifier-deck.ts'

// Made-up perks.
const card = (count: number, type: string, extra: object = {}) => ({ count, attackModifier: { type, ...extra } })
const push = { rolling: true, effects: [{ type: 'push', value: 1 }] }
const cursed = { effects: [{ type: 'element', value: 'fire' }] }
const PERKS = [
  { type: 'remove', cards: [card(2, 'minus1')] },
  { type: 'replace', cards: [card(1, 'minus1'), card(1, 'plus1')] },
  { type: 'add', cards: [card(3, 'plus0', push)] },
  { type: 'custom' },
  { type: 'remove', cards: [card(1, 'minus1', cursed)] },
  { type: 'add', cards: [card(2, 'minus1', cursed)] },
]
const baseOf = (deck: ReturnType<typeof modifierDeck>, type: string) => deck.base.find((c) => c.type === type)?.count

describe('modifier deck', () => {
  it('is the 20 base cards without perks', () => {
    expect(BASE_DECK_SIZE).toBe(20)
    expect(modifierDeck(PERKS, [])).toMatchObject({ total: 20, baseCount: 20, addedCount: 0, added: [] })
  })

  it('takes out, replaces and adds, also with holes in the marks', () => {
    const marks: number[] = [1, 1]
    marks[3] = 1
    const deck = modifierDeck(PERKS, marks)
    expect(baseOf(deck, 'minus1')).toBe(2)
    // The new +1 has the class symbol: it does not count as a base card.
    expect(baseOf(deck, 'plus1')).toBe(5)
    expect(deck).toMatchObject({ baseCount: 17, addedCount: 1, total: 18 })
  })

  it('joins equal cards of a perk marked twice', () => {
    expect(modifierDeck(PERKS, [0, 0, 2]).added).toEqual([card(6, 'plus0', push)])
  })

  it('takes out a class card without touching the plain ones of the base', () => {
    const deck = modifierDeck(PERKS, [0, 0, 0, 0, 1, 1])
    expect(deck.added).toEqual([card(1, 'minus1', cursed)])
    expect(baseOf(deck, 'minus1')).toBe(5)
    // Marked before the class card is there: nothing to take out.
    expect(modifierDeck(PERKS, [0, 0, 0, 0, 1]).total).toBe(20)
  })

  it('never goes below zero', () => {
    expect(baseOf(modifierDeck(PERKS, [4]), 'minus1')).toBe(0)
  })

  it('says what a perk moves', () => {
    expect(perkCards(PERKS[1]!, 2)).toEqual({ out: [card(2, 'minus1')], into: [card(2, 'plus1')] })
    expect(perkCards(PERKS[3]!)).toEqual({ out: [], into: [] })
  })
})
