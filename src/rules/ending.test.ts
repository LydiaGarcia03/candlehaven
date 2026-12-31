import { describe, expect, it } from 'vitest'
import { addProsperity } from './campaign.ts'
import { applyChest, createCombat, heroes, heroTallies } from './combat.ts'
import { buildEnding, fightOf, goldShares, isCasual, NO_CHOICES, NOBODY, rewardCopies, type EndingInput } from './ending.ts'
import { scenarioResults } from './scenario-end.ts'

// Made-up rewards: no game content. Level 1: 2 gold per coin, 6 bonus XP.
const tally = [
  { id: 'a', xp: 9, coins: 3 },
  { id: 'b', xp: 5, coins: 0, gold: 15 },
]
const input = (over: Partial<EndingInput>): EndingInput => ({
  victory: true,
  heroes: scenarioResults(tally, 1, over.victory ?? true),
  rewards: undefined,
  chests: [],
  choices: NO_CHOICES,
  ...over,
})
const hero = (e: ReturnType<typeof buildEnding>, key: string) => e.heroes.find((h) => h.key === key)?.gains

describe('the end of a scenario', () => {
  it('adds the rewards and the battle goal marks to what each hero earned', () => {
    const e = buildEnding(input({ rewards: { gold: 10, experience: 5, battleGoals: 1, reputation: -1, prosperity: 2 }, choices: { ...NO_CHOICES, marks: { a: 2 } } }))
    expect(hero(e, 'a')).toMatchObject({ gold: 16, xp: 20, checkmarks: 3 })
    expect(hero(e, 'b')).toMatchObject({ gold: 25, xp: 16, checkmarks: 1 })
    expect(e).toMatchObject({ reputation: -1, prosperity: 2, missing: 0 })
  })

  it('gives neither rewards nor marks on a defeat', () => {
    const e = buildEnding(input({ victory: false, rewards: { gold: 10, prosperity: 2, items: ['4'] }, choices: { ...NO_CHOICES, marks: { a: 2 } } }))
    expect(hero(e, 'a')).toMatchObject({ gold: 6, xp: 9, checkmarks: 0, items: [] })
    expect(e).toMatchObject({ prosperity: 0, missing: 0 })
  })

  it('waits for the choices: each item copy, the split of the gold and the scenario', () => {
    const rewards = { items: ['4:2'], collectiveGold: 5, chooseLocation: ['7', '8'] }
    expect(buildEnding(input({ rewards })).missing).toBe(3)
    const e = buildEnding(input({ rewards, choices: { marks: {}, chests: {}, loot: { '4#1': 'a', '4#2': 'b' }, gold: { a: 1, b: 4 }, location: '8' } }))
    expect(e).toMatchObject({ missing: 0, scenarios: ['8'] })
    expect(hero(e, 'a')).toMatchObject({ items: ['4'], gold: 7 })
    expect(hero(e, 'b')).toMatchObject({ items: ['4'], gold: 19 })
    expect(buildEnding(input({ rewards: { collectiveGold: 5 }, choices: { ...NO_CHOICES, gold: { a: 1, b: 1 } } })).missing).toBe(1)
  })

  it('a one-off fight applied to a campaign leaves out the heroes who are not in it, and the chests they took', () => {
    const party = [{ characterId: 'ana' }, { characterId: 'other-campaign' }, {}].map((h, i) => ({ ...h, classId: 'x', name: String(i), level: 1, maxHp: 5 }))
    let state = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: party })
    state = applyChest(applyChest(state, '7', 'hero-1', { gold: 10 }), '8', 'hero-3', { gold: 20 })
    const seen = fightOf({ state }, new Set(['ana']))
    expect(heroes(seen.state).map((h) => h.characterId)).toEqual(['ana'])
    const gold = (n: number) => [{ type: 'gold', value: n }] as never
    const e = buildEnding({
      victory: false,
      heroes: scenarioResults(heroTallies(seen.state), 1, false),
      rewards: undefined,
      chests: [{ id: '7', rewards: gold(10), applied: seen.state.appliedChests.includes('7'), owner: seen.state.chestOwners?.['7'] }, { id: '8', rewards: gold(20), applied: seen.state.appliedChests.includes('8'), owner: seen.state.chestOwners?.['8'] }],
      choices: seen.choices,
    })
    // Without asking: chest 8 was not hers, even being the only one left.
    expect(e.missing).toBe(0)
    expect(e.chests.map((c) => [c.id, c.owner])).toEqual([['7', 'hero-1'], ['8', undefined]])
  })

  it('asks nothing of a single hero', () => {
    const e = buildEnding(input({ heroes: scenarioResults([tally[0]!], 1, true), rewards: { items: ['4'], collectiveGold: 5 } }))
    expect(e.missing).toBe(0)
    expect(hero(e, 'a')).toMatchObject({ items: ['4'], gold: 11 })
  })

  it('counts a chest applied in the fight once: its gold moves from the tally to the chest', () => {
    const chest = { id: '7', rewards: [{ type: 'gold', value: '15' }], applied: true, owner: 'b' }
    const e = buildEnding(input({ chests: [chest] }))
    expect(hero(e, 'b')?.gold).toBe(0)
    expect(e.chests).toMatchObject([{ id: '7', owner: 'b', gains: { gold: 15 } }])
    expect(e.missing).toBe(0)
  })

  it('asks who opened a chest not applied yet, and takes nobody for an answer', () => {
    const chest = { id: '7', rewards: [{ type: 'item', value: '4' }], applied: false }
    expect(buildEnding(input({ chests: [chest] })).missing).toBe(1)
    const e = buildEnding(input({ chests: [chest], choices: { ...NO_CHOICES, chests: { '7': NOBODY } } }))
    expect(e).toMatchObject({ missing: 0, chests: [{ id: '7', owner: undefined }] })
  })

  it('does not count twice the gold of an old fight that did not keep who opened the chest', () => {
    const chest = { id: '7', rewards: [{ type: 'gold', value: '15' }], applied: true }
    const e = buildEnding(input({ chests: [chest] }))
    expect(hero(e, 'b')?.gold).toBe(15)
    expect(e.chests[0]?.gains.gold).toBe(0)
  })
})

describe('casual mode (rulebook, p. 34)', () => {
  it('a scenario already won is always casual, wherever it was played', () => {
    expect(isCasual(false, 'won')).toBe(true)
    expect(isCasual(true, 'won')).toBe(true)
  })

  it('a one-off fight counts in full only if the campaign could play the scenario', () => {
    expect(isCasual(true, 'open')).toBe(false)
    expect(isCasual(true, 'blocked')).toBe(true)
    expect(isCasual(true, undefined)).toBe(true)
    // A campaign fight was started from the list: it counts, even if a requirement was lost since.
    expect(isCasual(false, 'open')).toBe(false)
    expect(isCasual(false, 'blocked')).toBe(false)
  })
})

describe('helpers', () => {
  it('splits gold evenly, the first ones taking the rest', () => {
    expect(goldShares(20, ['a', 'b', 'c'])).toEqual({ a: 7, b: 7, c: 6 })
  })
  it('reads the copies of a reward', () => {
    expect(rewardCopies(['4:2', '9'])).toEqual([
      { key: '4#1', item: '4' },
      { key: '4#2', item: '4' },
      { key: '9#1', item: '9' },
    ])
  })
  it('never loses a prosperity level', () => {
    expect(addProsperity(5, 1)).toBe(6)
    expect(addProsperity(5, -1)).toBe(4)
    expect(addProsperity(5, -3)).toBe(4)
    expect(addProsperity(2, -5)).toBe(0)
  })
})
