import { describe, expect, it } from 'vitest'
import { renderMarkup } from './markup.ts'

describe('markup in game texts', () => {
  it('uses the glossary for conditions, elements and terms', () => {
    expect(renderMarkup('Aplique %game.condition.wound% e %game.element.ice%.')).toBe('Aplique Ferimento e Água.')
    expect(renderMarkup('%game.action.shield:2%, %game.action.retaliate:1%')).toBe('Escudo 2, Retaliação 1')
  })

  it('writes damage with its value', () => {
    expect(renderMarkup('Sofra %game.damage:3%.')).toBe('Sofra 3 de dano.')
  })

  it('resolves data references only through the caller, and drops what it does not know', () => {
    const resolveData = (key: string) => (key === 'data.monster.imp' ? 'Diabrete' : undefined)
    expect(renderMarkup('Um %data.monster.imp% aparece.', { resolveData })).toBe('Um Diabrete aparece.')
    expect(renderMarkup('Um %data.monster.other% aparece.', { resolveData })).toBe('Um aparece.')
  })
})
