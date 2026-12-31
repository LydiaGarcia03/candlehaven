import { describe, expect, it } from 'vitest'
import { applyCondition, endTurn, heal, removeCondition } from './conditions.ts'
import { evaluateFormula } from './formula.ts'
import { LONG_REST_INITIATIVE, standeeOrder, turnOrder, type Turn } from './initiative.ts'
import { monsterStats, monsterSummons, nextStandees, roomSpawns, summonedIds, type MonsterStatsSource } from './monsters.ts'
import { scenarioResults } from './scenario-end.ts'
import { levelEffects, recommendedLevel } from './scenario-level.ts'

describe('scenario level (docs/regras.md)', () => {
  it('is the average character level ÷ 2, rounded up', () => {
    expect(recommendedLevel([1, 1])).toBe(1)
    expect(recommendedLevel([2, 3])).toBe(2)
    expect(recommendedLevel([4, 4, 5])).toBe(3)
  })

  it('moves with the difficulty and stays between 0 and 7', () => {
    expect(recommendedLevel([1, 1], 'easy')).toBe(0)
    expect(recommendedLevel([1, 1], 'hard')).toBe(2)
    expect(recommendedLevel([1, 1], 'veryHard')).toBe(3)
    expect(recommendedLevel([1], 'easy')).toBe(0)
    expect(recommendedLevel([9, 9], 'veryHard')).toBe(7)
  })

  it('gives gold per coin, trap damage, hazard and bonus XP from the table', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((l) => levelEffects(l).goldPerCoin)).toEqual([2, 2, 3, 3, 4, 4, 5, 6])
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((l) => levelEffects(l).trapDamage)).toEqual([2, 3, 4, 5, 6, 7, 8, 9])
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((l) => levelEffects(l).bonusXp)).toEqual([4, 6, 8, 10, 12, 14, 16, 18])
    expect(levelEffects(3).hazardDamage).toBe(2)
  })

  it('solo: +1 only on monster level and trap damage', () => {
    expect(levelEffects(2, true)).toMatchObject({ level: 2, monsterLevel: 3, goldPerCoin: 3, trapDamage: 5, bonusXp: 8 })
    expect(levelEffects(7, true).monsterLevel).toBe(7)
  })
})

describe('stat formulas', () => {
  const context = { C: 3, L: 2 }
  it('understands numbers, C, L and the operators of the data', () => {
    expect(evaluateFormula(7, context)).toBe(7)
    expect(evaluateFormula('8xC', context)).toBe(24)
    expect(evaluateFormula('2+L', context)).toBe(4)
    expect(evaluateFormula('(2+L)xC', context)).toBe(12)
    expect(evaluateFormula('6xC/2', context)).toBe(9)
  })

  it('does not guess: unknown symbols or fractions give undefined', () => {
    expect(evaluateFormula('2+X', context)).toBeUndefined()
    expect(evaluateFormula('[a.b(2)]', context)).toBeUndefined()
    expect(evaluateFormula('5xC/2', context)).toBeUndefined()
    expect(evaluateFormula('2+', context)).toBeUndefined()
  })
})

describe('monsters', () => {
  const imp: MonsterStatsSource = {
    name: 'imp',
    count: 6,
    stats: [
      { level: 1, health: 4, attack: 1, movement: 2 },
      { level: 1, type: 'elite', health: '2xC', attack: 2, movement: 2, actions: [{ type: 'shield', value: 1 }] },
    ],
  }

  it('reads normal and elite rows for the level, solving formulas', () => {
    expect(monsterStats(imp, 1, 'normal', { C: 2, L: 1 })).toMatchObject({ health: 4, attack: 1, movement: 2 })
    expect(monsterStats(imp, 1, 'elite', { C: 3, L: 1 })).toMatchObject({ health: 6, attack: 2, actions: [{ type: 'shield', value: 1 }] })
    expect(monsterStats(imp, 5, 'normal', { C: 2, L: 5 })).toBeUndefined()
  })

  it('puts in play the monsters of a room for the number of characters', () => {
    const room = [
      { name: 'imp', player2: 'normal', player3: 'normal', player4: 'elite' },
      { name: 'imp', player4: 'normal' },
      { name: 'ogre:+1', type: 'boss' },
    ]
    expect(roomSpawns(room, 2)).toEqual([
      { monsterId: 'imp', adjustment: '', rank: 'normal' },
      { monsterId: 'ogre', adjustment: '+1', rank: 'boss' },
    ])
    expect(roomSpawns(room, 4).map((s) => s.rank)).toEqual(['elite', 'normal', 'boss'])
    expect(roomSpawns(room, 1)).toEqual(roomSpawns(room, 2))
  })

  it('gives the lowest free standee numbers, up to the standees in the box', () => {
    expect(nextStandees([], 2)).toEqual([1, 2])
    expect(nextStandees([1, 3], 2)).toEqual([2, 4])
    expect(nextStandees([1, 2, 3], 3, 4)).toEqual([4])
  })
})

describe('what a monster summons', () => {
  const summon = (...monsters: object[]) => ({ type: 'summon', value: 'monsterStandee', valueObject: monsters.map((monster) => ({ monster })) })
  const deck = (...actions: object[]) => ({ abilityDeck: { abilities: [{ actions: [{ type: 'move', value: 1 }] }, { actions: actions as { type: string }[] }] } })

  it('comes from its cards, once per type, even inside another action', () => {
    const cards = deck({ type: 'custom', subActions: [summon({ name: 'imp', type: 'normal' })] }, summon({ name: 'imp', type: 'elite' }, { name: 'rat', type: 'elite', health: 'H' }))
    expect(monsterSummons(cards, 2)).toEqual([
      { monsterId: 'imp', rank: 'normal', sharesHealth: false },
      { monsterId: 'rat', rank: 'elite', sharesHealth: true },
    ])
  })

  it('of a boss comes from its special actions, for the number of characters', () => {
    const boss = { baseStat: { special: [[summon({ name: 'rat', player2: 'normal', player4: 'elite' })], [summon({ name: 'imp', player4: 'normal' })]] } }
    expect(monsterSummons(boss, 2)).toEqual([{ monsterId: 'rat', rank: 'normal', sharesHealth: false }])
    expect(monsterSummons(boss, 4).map((s) => [s.monsterId, s.rank])).toEqual([['rat', 'elite'], ['imp', 'normal']])
    expect(summonedIds(boss)).toEqual(['rat', 'imp'])
  })

  it('is nothing for the others, nor for a summon that is not a monster', () => {
    expect(monsterSummons({}, 2)).toEqual([])
    expect(monsterSummons(deck({ type: 'summon', value: 'algo' }, { type: 'summon', valueObject: [{ objective: { name: 'x' } }] }), 2)).toEqual([])
  })
})

describe('turn order', () => {
  it('lower initiative first; hero before monster on a tie', () => {
    const turns: Turn[] = [
      { kind: 'monster', id: 'imp', initiative: 30 },
      { kind: 'hero', id: 'a', initiative: 30, secondInitiative: 50 },
      { kind: 'hero', id: 'b', initiative: 12, secondInitiative: 80 },
    ]
    expect(turnOrder(turns).map((t) => t.id)).toEqual(['b', 'a', 'imp'])
  })

  it('heroes tied: the second card decides, then the table; a long rest is 99', () => {
    const turns: Turn[] = [
      { kind: 'hero', id: 'a', initiative: 40, secondInitiative: 70 },
      { kind: 'hero', id: 'b', initiative: 40, secondInitiative: 20 },
      { kind: 'hero', id: 'c', initiative: 40, secondInitiative: 20, tieBreak: -1 },
      { kind: 'hero', id: 'rest', initiative: LONG_REST_INITIATIVE },
    ]
    expect(turnOrder(turns).map((t) => t.id)).toEqual(['c', 'b', 'a', 'rest'])
  })

  it('monster types tied: the table decides', () => {
    const turns: Turn[] = [
      { kind: 'monster', id: 'x', initiative: 50, tieBreak: 2 },
      { kind: 'monster', id: 'y', initiative: 50, tieBreak: 1 },
    ]
    expect(turnOrder(turns).map((t) => t.id)).toEqual(['y', 'x'])
  })

  it('within a type: elites first, then normals, by number', () => {
    const standees = [
      { standee: 3, rank: 'normal' as const },
      { standee: 4, rank: 'elite' as const },
      { standee: 1, rank: 'normal' as const },
      { standee: 2, rank: 'elite' as const },
    ]
    expect(standeeOrder(standees).map((s) => `${s.rank}${s.standee}`)).toEqual(['elite2', 'elite4', 'normal1', 'normal3'])
  })
})

describe('conditions', () => {
  it('applied outside the own turn: ends at the end of the next turn', () => {
    const after = applyCondition([], 'stun', false)
    expect(endTurn(after)).toEqual([])
  })

  it('applied during the own turn: lasts through the next turn too', () => {
    const after = applyCondition([], 'strengthen', true)
    const endOfThisTurn = endTurn(after)
    expect(endOfThisTurn.map((c) => c.id)).toEqual(['strengthen'])
    expect(endTurn(endOfThisTurn)).toEqual([])
  })

  it('does not stack; applying again renews it', () => {
    const once = applyCondition([], 'muddle', false)
    const renewed = applyCondition(endTurn(applyCondition(once, 'muddle', true)), 'muddle', false)
    expect(renewed).toEqual([{ id: 'muddle', turnEndsLeft: 1 }])
  })

  it('poison and wound stay until removed', () => {
    const conditions = applyCondition(applyCondition([], 'poison', false), 'wound', false)
    expect(endTurn(endTurn(conditions)).map((c) => c.id)).toEqual(['poison', 'wound'])
    expect(removeCondition(conditions, 'poison').map((c) => c.id)).toEqual(['wound'])
  })

  it('a heal removes poison instead of healing, and removes wound', () => {
    expect(heal(4, 10, 3, [{ id: 'poison' }, { id: 'wound' }])).toEqual({ health: 4, conditions: [] })
    expect(heal(4, 10, 3, [{ id: 'wound' }])).toEqual({ health: 7, conditions: [] })
    expect(heal(9, 10, 3, [])).toEqual({ health: 10, conditions: [] })
  })
})

describe('end of the scenario', () => {
  it('keeps XP and gold on defeat; bonus XP only on victory', () => {
    const heroes = [{ id: 'a', xp: 7, coins: 3 }]
    expect(scenarioResults(heroes, 2, false)).toEqual([{ id: 'a', xp: 7, bonusXp: 0, totalXp: 7, coins: 3, coinGold: 9, gold: 9 }])
    expect(scenarioResults(heroes, 2, true)[0]).toMatchObject({ bonusXp: 8, totalXp: 15, gold: 9 })
    expect(scenarioResults([{ id: 'a', xp: 0, coins: 2, gold: 10 }], 0, true)[0]?.gold).toBe(14)
  })
})
