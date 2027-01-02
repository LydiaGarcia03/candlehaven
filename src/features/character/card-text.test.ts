import { describe, expect, it } from 'vitest'
import type { AbilityCardView } from '../../reveal/index.ts'
import { cardHalf } from './card-text.ts'

/** Made-up cards. */
function card(actions: AbilityCardView['actions'], rest: Partial<AbilityCardView> = {}): AbilityCardView {
  return { name: 'Test', label: 'Teste', cardId: 1, level: 1, initiative: 20, actions, bottomActions: [], texts: {}, ...rest }
}
const top = (c: AbilityCardView) => cardHalf(c, 'top')

describe('an ability card in words', () => {
  it('writes the main action with its details in one line', () => {
    const half = top(card([{ type: 'attack', value: 3, subActions: [{ type: 'range', value: 2 }, { type: 'condition', value: 'poison' }, { type: 'specialTarget', value: 'enemiesAdjacent' }] }]))
    expect(half.lines).toEqual([
      { kind: 'main', text: 'Ataque 3' },
      { kind: 'sub', text: 'Alcance 2, Veneno' },
      { kind: 'sub', text: 'Vise todos os inimigos adjacentes' },
    ])
    expect(half.summary).toBe('Ataque 3')
  })

  it('tells creating an element from consuming it, with what it gives', () => {
    const half = top(
      card([
        { type: 'attack', value: 2, subActions: [{ type: 'element', value: 'ice', valueType: 'minus', subActions: [{ type: 'attack', value: 1, valueType: 'add' }] }] },
        { type: 'element', value: 'fire' },
      ]),
    )
    expect(half.lines.map((l) => l.kind !== 'area' && l.text)).toEqual(['Ataque 2', 'Consome Gelo: +1 ao Ataque', 'Cria Fogo'])
  })

  it('writes texts of the card, following the ones they name', () => {
    const texts = { 'data.custom.a': 'Ganhe %game.card.experience:1% e %data.custom.b%.<br>Fim.', 'data.custom.b': '%game.condition.stun%' }
    expect(top(card([{ type: 'custom', value: '%data.custom.a%' }], { texts })).lines).toEqual([{ kind: 'text', text: 'Ganhe 1 de XP e Atordoar. Fim.' }])
  })

  it('says when the source has no text, without hiding the rest', () => {
    const half = top(card([{ type: 'attack', value: 2 }, { type: 'custom', value: '%data.custom.none%' }]))
    expect(half.summary).toBe('Ataque 2')
    expect(half.lines[1]).toEqual({ kind: 'text', text: 'O texto não está nos dados do app. Veja a carta física.' })
  })

  it('counts the spaces of a persistent card and says once that it is lost', () => {
    const marks = ['persistent', 'slot', 'slotXp:1', 'slot', 'slotXp:1', 'lost'].map((value) => ({ type: 'card', value }))
    expect(top(card([{ type: 'move', value: 1 }, { type: 'concatenation', subActions: marks }], { lost: true })).lines).toEqual([
      { kind: 'main', text: 'Mover 1' },
      { kind: 'sub', text: '4 espaços, com 1 de XP no 2º e 4º' },
      { kind: 'note', text: 'Persistente: fica na mesa.' },
      { kind: 'note', text: 'Depois de usar, a carta é perdida.' },
    ])
  })

  it('says how much XP a single space gives', () => {
    const marks = ['persistent', 'slotXp:2', 'lost'].map((value) => ({ type: 'card', value }))
    expect(top(card([{ type: 'concatenation', subActions: marks }])).lines[0]).toEqual({ kind: 'sub', text: '1 espaço, com 2 de XP' })
  })

  it('keeps an action in big letters when an element is printed next to it', () => {
    const half = top(card([{ type: 'concatenation', subActions: [{ type: 'condition', value: 'invisible', subActions: [{ type: 'specialTarget', value: 'self' }] }, { type: 'element', value: 'dark' }] }]))
    expect(half.lines).toEqual([
      { kind: 'main', text: 'Invisível' },
      { kind: 'sub', text: 'Próprio' },
      { kind: 'sub', text: 'Cria Escuridão' },
    ])
  })

  it('keeps actions joined by "and" together, with the target of both after them', () => {
    const both = [{ type: 'condition', value: 'immobilize' }, { type: 'push', value: 1 }, { type: 'specialTarget', value: 'enemyAdjacent' }]
    expect(top(card([{ type: 'concatenation', value: 'and:2', subActions: both }])).lines).toEqual([
      { kind: 'main', text: 'Imobilizar e Empurrar 1' },
      { kind: 'sub', text: 'Vise um inimigo adjacente' },
    ])
  })

  it('draws the area without the places for enhancements', () => {
    const half = top(card([{ type: 'attack', value: 2, subActions: [{ type: 'area', value: '(0,0,enhance)|(0,1,active)|(1,1,target)' }] }]))
    expect(half.lines[1]).toEqual({ kind: 'area', hexes: [{ x: 0, y: 1, self: true }, { x: 1, y: 1, self: false }] })
  })

  it('writes a summon with its name and stats', () => {
    const half = top(card([{ type: 'summon', value: 'summonData', valueObject: { name: 'pup', health: 4, attack: 2, movement: 3 } }], { texts: { 'data.summon.pup': 'Filhote' } }))
    expect(half.summary).toBe('Invocar Filhote: Vida 4, Ataque 2, Mover 3')
  })
})
