import { describe, expect, it } from 'vitest'
import { renderMarkup } from './markup.ts'

describe('markup in game texts', () => {
  it('uses the glossary for conditions, elements and terms', () => {
    expect(renderMarkup('Aplique %game.condition.wound% e %game.element.ice%.')).toBe('Aplique Ferimento e Gelo.')
    expect(renderMarkup('%game.action.shield:2%, %game.action.retaliate:1%')).toBe('Escudo 2, Retaliar 1')
  })

  it('keeps a word printed in the class color, without its symbol', () => {
    expect(renderMarkup('Ponha uma %data.characterColored.brute:Ficha Azul%%game.characterIconColoredBg.brute% aqui.')).toBe('Ponha uma Ficha Azul aqui.')
  })

  it('writes damage with its value', () => {
    expect(renderMarkup('Sofra %game.damage:3%.')).toBe('Sofra 3 de dano.')
    expect(renderMarkup('Não sofra %game.damage%.')).toBe('Não sofra dano.')
    expect(renderMarkup('Faça %game.action.attack: 2%, 50% das vezes.')).toBe('Faça Ataque 2, 50% das vezes.')
  })

  it('writes the marks of item cards', () => {
    expect(renderMarkup('Adicione %game.action.move.valueSign:2% ao movimento.')).toBe('Adicione +2 ao movimento.')
    expect(renderMarkup('Adicione %game.action.attack.valueSign:2% e ganhe %game.card.experience:1%.')).toBe('Adicione +2 ao Ataque e ganhe 1 de XP.')
    expect(renderMarkup('Recupere %game.card.recover% uma carta e %game.action.heal:3%.')).toBe('Recupere uma carta e Curar 3.')
    expect(renderMarkup('Um %game.attackmodifier.double% vira %game.attackmodifier.plus0%.')).toBe('Um 2x vira +0.')
    expect(renderMarkup('Consuma %game.element.consume.fire%.')).toBe('Consuma Fogo.')
  })

  it('resolves data references only through the caller, and drops what it does not know', () => {
    const resolveData = (key: string) => (key === 'data.monster.imp' ? 'Diabrete' : undefined)
    expect(renderMarkup('Um %data.monster.imp% aparece.', { resolveData })).toBe('Um Diabrete aparece.')
    expect(renderMarkup('Um %data.monster.other% aparece.', { resolveData })).toBe('Um aparece.')
  })
})
