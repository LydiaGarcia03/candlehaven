import { expect, it } from 'vitest'
import { createCombat, heroes } from './combat.ts'
import { NO_NEXT } from './events.ts'
import { appliesToHeroes, startWith } from './next-scenario.ts'

const fight = createCombat({
  scenarioId: '1',
  mode: 'tracking',
  level: 1,
  difficulty: 'normal',
  solo: false,
  heroes: ['ana', 'bia'].map((id) => ({ characterId: id, classId: 'brute', name: id, level: 1, maxHp: 10 })),
})

it('puts damage and conditions only on who was at the event, and leaves the deck cards to the table', () => {
  const next = { ...NO_NEXT, damage: 3, conditions: ['poison', 'curse', 'muddle'] }
  const [ana, bia] = heroes(startWith(fight, ['ana'], next))
  expect(ana).toMatchObject({ hp: 7, conditions: [{ id: 'poison' }, { id: 'muddle', turnEndsLeft: 1 }] })
  expect(bia).toMatchObject({ hp: 10, conditions: [] })
})

it('nobody starts at 0', () => {
  expect(heroes(startWith(fight, ['ana'], { ...NO_NEXT, damage: 50 }))[0]?.hp).toBe(1)
})

it('knows when there is nothing to put on the heroes', () => {
  expect(appliesToHeroes({ ...NO_NEXT, conditions: ['bless'], discard: 2 })).toBe(false)
  expect(appliesToHeroes({ ...NO_NEXT, damage: 1 })).toBe(true)
})
