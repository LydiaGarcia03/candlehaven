import { describe, expect, it } from 'vitest'
import { addMonsters, addReveal, addSummon, changeHeroTally, changeHp, createCombat, damage, endScenario, endTurn, openRoom, setCondition, setElement, setExhausted, setHeroInitiative, setMonsterInitiative, startTurns, summonMonster } from './combat.ts'
import { happenings } from './happenings.ts'

/** Made-up monster. */
const goblin = { monsterId: 'goblin', rank: 'normal' as const, adjustment: '', maxHp: 5, standees: 6 }
const start = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }] })
const fight = addMonsters(start, [goblin])
const foe = fight.figures.find((f) => f.kind === 'monster')!
const bruto = { kind: 'named', name: 'Bruto' }

describe('happenings', () => {
  it('nothing changed, nothing happened', () => {
    expect(happenings(fight, fight)).toEqual([])
  })

  it('tells a new fight, but not one entered halfway', () => {
    expect(happenings(undefined, fight)).toEqual([{ type: 'started', scenarioId: '1' }])
    expect(happenings(undefined, { ...fight, round: 3 })).toEqual([])
  })

  it('tells a defeat when it happens, not again when the standee leaves', () => {
    const turns = startTurns(fight)
    const down = damage(turns, foe.key, 9)
    expect(happenings(turns, down).map((h) => h.type)).toEqual(['defeated'])
    expect(happenings(down, endTurn(down)).filter((h) => h.type === 'defeated')).toEqual([])
  })

  it('adds up damage, and tells a defeat once', () => {
    expect(happenings(fight, damage(damage(fight, 'hero-1', 1), 'hero-1', 1))).toEqual([{ type: 'damage', who: bruto, amount: 2 }])
    expect(happenings(changeHp(fight, 'hero-1', -4), changeHp(fight, 'hero-1', -1))).toEqual([{ type: 'heal', who: bruto, amount: 3 }])
    expect(happenings(fight, damage(fight, foe.key, 9))).toEqual([{ type: 'defeated', who: expect.objectContaining({ kind: 'monster', monsterId: 'goblin' }) }])
  })

  it('tells conditions, XP, coins, exhaustion and summons', () => {
    expect(happenings(fight, setCondition(fight, 'hero-1', 'poison', true))).toEqual([{ type: 'condition', who: bruto, condition: 'poison' }])
    expect(happenings(setCondition(fight, 'hero-1', 'poison', true), fight)).toEqual([])
    expect(happenings(fight, changeHeroTally(changeHeroTally(fight, 'hero-1', 'xp', 2), 'hero-1', 'coins', 1))).toEqual([
      { type: 'xp', who: bruto, amount: 2 },
      { type: 'coins', who: bruto, amount: 1 },
    ])
    expect(happenings(fight, setExhausted(fight, 'hero-1', true))).toEqual([{ type: 'exhausted', who: bruto }])
    expect(happenings(fight, summonMonster(fight, { ...goblin, rank: 'elite' }, 4))).toEqual([{ type: 'arrived', who: { kind: 'monster', monsterId: 'goblin', rank: 'elite', standee: 4 } }])
    expect(happenings(fight, addSummon(fight, 'hero-1', { name: 'Lobo', maxHp: 3 }))).toEqual([{ type: 'summoned', name: 'Lobo', by: 'Bruto' }])
  })

  it('tells elements made strong, doors, chests, rounds and the end', () => {
    expect(happenings(fight, setElement(fight, 'fire', 'strong'))).toEqual([{ type: 'element', element: 'fire' }])
    expect(happenings(setElement(fight, 'fire', 'strong'), setElement(fight, 'fire', 'waning'))).toEqual([])
    expect(happenings(fight, openRoom(fight, '1:2', []))).toEqual([{ type: 'room', room: '1:2' }])
    expect(happenings(fight, addReveal(fight, 'chest', '7'))).toEqual([{ type: 'chest', id: '7' }])
    const ready = setMonsterInitiative(setHeroInitiative(fight, 'hero-1', 'longRest'), 'goblin', 30)
    expect(happenings(ready, startTurns(ready))).toEqual([{ type: 'round', round: 1 }])
    expect(happenings(fight, endScenario(fight, 'victory'))).toContainEqual({ type: 'ended', outcome: 'victory' })
  })
})
