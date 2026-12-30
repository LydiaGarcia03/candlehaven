import { describe, expect, it } from 'vitest'
import { cardDetail, deckChangeText, perkText, SPECIAL_PERK } from './perk-text.ts'

// Made-up perks.
const card = (count: number, type: string, extra: object = {}) => ({ count, attackModifier: { type, ...extra } })

describe('perk text', () => {
  it('says which cards to move on the table, both ways', () => {
    const swap = { type: 'replace', count: 1, cards: [card(1, 'minus1'), card(1, 'plus1')] }
    expect(deckChangeText(swap, 1, 2)).toBe('Tire 1 carta −1 do baralho do jogador 2. Ponha 1 carta +1.')
    expect(deckChangeText(swap, -1, 2)).toBe('Tire 1 carta +1 do baralho do jogador 2. Ponha 1 carta −1.')
    expect(deckChangeText({ type: 'add', count: 2, cards: [card(2, 'plus1')] }, 2, undefined)).toBe('Ponha 4 cartas +1 no baralho deste personagem.')
    expect(deckChangeText({ type: 'custom', count: 1 }, 1, 2)).toBeUndefined()
    expect(cardDetail(card(1, 'plus0', { rolling: true, effects: [{ type: 'push', value: 1 }] }))).toBe('Modificador adicional: Empurrar 1')
  })

  it('writes add, remove and replace', () => {
    expect(perkText({ type: 'remove', count: 1, cards: [card(2, 'minus1')] })).toBe('Remova 2 cartas −1')
    expect(perkText({ type: 'replace', count: 2, cards: [card(1, 'minus1'), card(1, 'plus1')] })).toBe('Troque 1 carta −1 por 1 carta +1')
    expect(perkText({ type: 'add', count: 1, cards: [card(1, 'plus2', { effects: [{ type: 'element', value: 'fire' }] })] })).toBe(
      'Adicione 1 carta +2 com Fogo',
    )
  })

  it('writes rolling cards and their effects with the glossary words', () => {
    expect(
      perkText({ type: 'add', count: 1, cards: [card(2, 'plus0', { rolling: true, effects: [{ type: 'push', value: 1 }, { type: 'condition', value: 'poison' }] })] }),
    ).toBe('Adicione 2 modificadores adicionais +0 com Empurrar 1 e Veneno')
  })

  it('writes the special perks of the starting classes, with the card they add', () => {
    expect(perkText({ type: 'custom', count: 1, custom: '%game.custom.perks.ignoreNegativeScenario%' })).toBe('Ignore efeitos negativos de cenário')
    expect(perkText({ type: 'add', count: 1, custom: '%game.custom.perks.ignoreNegativeItem%', cards: [card(1, 'plus1')] })).toBe(
      'Ignore efeitos negativos de itens e adicione 1 carta +1',
    )
  })

  it('writes a custom perk through the markup, without unknown names', () => {
    expect(perkText({ type: 'custom', count: 1, custom: '%data.custom.x%' }, () => 'Texto inventado')).toBe('Texto inventado')
    expect(perkText({ type: 'custom', count: 1, custom: '%data.custom.x%' })).toBe(SPECIAL_PERK)
    expect(perkText({ type: 'custom', count: 1, custom: '%game.custom.perks.x%' })).toBe(SPECIAL_PERK)
  })
})
