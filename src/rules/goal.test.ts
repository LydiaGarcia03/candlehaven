import { expect, it } from 'vitest'
import { killGoal } from './goal.ts'

it('tells a goal that only asks to defeat enemies, and whether closed rooms count', () => {
  expect(killGoal('Matem todos os inimigos')).toBe('all')
  expect(killGoal(' Matem todos os inimigos. ')).toBe('all')
  expect(killGoal('Matem todos os inimigos revelados')).toBe('revealed')
  expect(killGoal('Matem o Chefe Inventado e todos os inimigos revelados')).toBe('revealed')
})

it('leaves every other goal to the table', () => {
  for (const text of [
    undefined,
    '',
    'Matem todos os inimigos e saqueiem o baú inventado',
    'Matem todos os inimigos que saírem da toca',
    'Abram a porta inventada e matem todos os inimigos revelados',
    'Matem a Fulana, saqueiem o baú e todos os inimigos revelados',
    'Sobrevivam por 10 rodadas',
  ]) {
    expect(killGoal(text)).toBeUndefined()
  }
})
