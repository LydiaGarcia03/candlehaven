import { describe, expect, it } from 'vitest'
import {
  addMonsters,
  addSummon,
  changeHp,
  changeStandee,
  createCombat,
  currentTurn,
  endTurn,
  goalStanding,
  missingInitiatives,
  monsters,
  openRoom,
  removeFigure,
  reopenScenario,
  endScenario,
  roundOrder,
  applyChest,
  damage,
  healFigure,
  setCondition,
  setElement,
  setExhausted,
  setHeroInitiative,
  setMonsterInitiative,
  setObjectiveNote,
  startTurns,
  summonMonster,
  waitsForNextRound,
  type CombatState,
} from './combat.ts'

/** Made-up heroes and monsters: only numbers and IDs matter here. */
function fight(): CombatState {
  const state = createCombat({
    scenarioId: '1',
    mode: 'tracking',
    level: 1,
    difficulty: 'normal',
    solo: false,
    heroes: [
      { classId: 'a', name: 'Ana', level: 1, maxHp: 10 },
      { classId: 'b', name: 'Bia', level: 1, maxHp: 6 },
    ],
  })
  return openRoom(state, '1:1', [
    { monsterId: 'imp', rank: 'elite', adjustment: '', maxHp: 7, standees: 6 },
    { monsterId: 'imp', rank: 'normal', adjustment: '', maxHp: 5, standees: 6 },
  ])
}

function withInitiatives(state: CombatState) {
  let s = setHeroInitiative(state, 'hero-1', { initiative: 18, secondInitiative: 40 })
  s = setHeroInitiative(s, 'hero-2', { initiative: 42, secondInitiative: 10 })
  return setMonsterInitiative(s, 'imp', 30)
}

describe('a fight', () => {
  it('starts in round 1 asking for initiatives, heroes at full health', () => {
    const state = fight()
    expect(state).toMatchObject({ round: 1, phase: 'initiative' })
    expect(state.figures.filter((f) => f.kind === 'hero').map((h) => h.hp)).toEqual([10, 6])
    expect(missingInitiatives(state)).toEqual(['hero-1', 'hero-2', 'imp'])
  })

  it('opening a door puts its monsters in play with standee numbers, once', () => {
    const state = fight()
    expect(state.figures.filter((f) => f.kind === 'monster').map((m) => m.key)).toEqual(['imp#1', 'imp#2'])
    expect(openRoom(state, '1:1', [{ monsterId: 'imp', rank: 'normal', adjustment: '', maxHp: 5, standees: 6 }])).toBe(state)
  })

  it('does not place more monsters than standees in the box', () => {
    const many = Array.from({ length: 4 }, () => ({ monsterId: 'rat', rank: 'normal' as const, adjustment: '', maxHp: 2, standees: 3 }))
    expect(addMonsters(fight(), many).figures.filter((f) => f.key.startsWith('rat'))).toHaveLength(3)
  })

  it('plays turns by initiative, then cleans up: elements wane and initiatives are asked again', () => {
    let state = startTurns(setElement(withInitiatives(fight()), 'fire', 'strong'))
    expect(roundOrder(state).map((t) => t.id)).toEqual(['hero-1', 'imp', 'hero-2'])
    expect(currentTurn(state)?.id).toBe('hero-1')
    state = endTurn(state)
    expect(currentTurn(state)?.id).toBe('imp')
    state = endTurn(endTurn(state))
    expect(state).toMatchObject({ round: 2, phase: 'initiative', elements: { fire: 'waning' } })
    expect(missingInitiatives(state)).toEqual(['hero-1', 'hero-2', 'imp'])
  })

  it('a monster entering mid-turn does not take the turn away', () => {
    let state = startTurns(withInitiatives(fight()))
    state = openRoom(state, '1:2', [{ monsterId: 'bat', rank: 'normal', adjustment: '', maxHp: 3, standees: 4 }])
    state = setMonsterInitiative(state, 'bat', 5)
    expect(currentTurn(state)?.id).toBe('hero-1')
    expect(currentTurn(endTurn(state))?.id).toBe('bat')
  })

  it('a condition applied on the own turn lasts through the next turn', () => {
    let state = startTurns(withInitiatives(fight()))
    state = setCondition(state, 'hero-1', 'strengthen', true)
    state = setCondition(state, 'imp#2', 'stun', true)
    state = endTurn(state) // hero-1
    expect(state.figures.find((f) => f.key === 'hero-1')?.conditions.map((c) => c.id)).toEqual(['strengthen'])
    state = endTurn(state) // imp: stun applied outside its turn ends now
    expect(state.figures.find((f) => f.key === 'imp#2')?.conditions).toEqual([])
    state = endTurn(state) // hero-2, round ends
    state = startTurns(withInitiatives(state))
    state = endTurn(state) // hero-1 again
    expect(state.figures.find((f) => f.key === 'hero-1')?.conditions).toEqual([])
  })

  it('health stays between 0 and the maximum', () => {
    const state = fight()
    expect(changeHp(state, 'hero-1', -15).figures[0]?.hp).toBe(0)
    expect(changeHp(state, 'hero-1', 5).figures[0]?.hp).toBe(10)
  })

  it('during the turns, a defeated monster waits at 0 for the turn to end, out of the fight', () => {
    let state = startTurns(withInitiatives(fight()))
    const all = state.figures.length
    const foes = monsters(state)
    state = damage(state, foes[0]!.key, 99)
    expect(state.figures).toHaveLength(all)
    expect(damage(state, foes[0]!.key, 1)).toBe(state)
    // Its standee is free for a room opened now.
    const room = openRoom(state, '1:9', [{ monsterId: 'imp', rank: 'normal', adjustment: '', maxHp: 5, standees: 6 }])
    expect(room.figures.filter((f) => f.key === foes[0]!.key)).toMatchObject([{ hp: 5 }])
    // With all of a type at 0, its turn never comes.
    for (const m of foes) state = damage(state, m.key, 99)
    const turns: string[] = []
    while (state.phase === 'turns') {
      turns.push(currentTurn(state)!.id)
      state = endTurn(state)
      expect(monsters(state).filter((m) => m.monsterId === 'imp')).toEqual([])
    }
    expect(turns).toEqual(['hero-1', 'hero-2'])
    expect(missingInitiatives(state)).not.toContain('imp')
  })

  it('damage defeats a monster at 0 but leaves a hero at 0 until exhausted', () => {
    let state = damage(fight(), 'imp#2', 9)
    expect(state.figures.some((f) => f.key === 'imp#2')).toBe(false)
    state = damage(state, 'hero-2', 9)
    expect(state.figures.find((f) => f.key === 'hero-2')?.hp).toBe(0)
  })

  it('a heal on a poisoned figure only removes the poison', () => {
    let state = setCondition(damage(fight(), 'hero-1', 4), 'hero-1', 'poison', true)
    state = healFigure(state, 'hero-1', 3)
    expect(state.figures[0]).toMatchObject({ hp: 6, conditions: [] })
    expect(healFigure(state, 'hero-1', 3).figures[0]?.hp).toBe(9)
  })

  it('applies a chest once: gold and XP to the hero, items discovered', () => {
    let state = applyChest(fight(), '7', 'hero-2', { gold: 10, xp: 2, reveals: [{ kind: 'item', id: '4' }] })
    state = applyChest(state, '7', 'hero-2', { gold: 10 })
    expect(state.figures.find((f) => f.key === 'hero-2')).toMatchObject({ gold: 10, xp: 2 })
    expect(state.reveals).toEqual([{ kind: 'item', id: '4' }])
  })

  it('a long rest acts at 99', () => {
    const state = startTurns(setHeroInitiative(withInitiatives(fight()), 'hero-1', 'longRest'))
    expect(roundOrder(state).map((t) => t.id)).toEqual(['imp', 'hero-2', 'hero-1'])
  })

  it('swaps standee numbers to match the one drawn', () => {
    const state = changeStandee(fight(), 'imp#1', 2)
    expect(state.figures.filter((f) => f.kind === 'monster').map((m) => [m.key, m.rank])).toEqual([
      ['imp#2', 'elite'],
      ['imp#1', 'normal'],
    ])
  })

  it('a defeated type leaves the order; summons act with their summoner, but not in the round they arrive', () => {
    let state = removeFigure(removeFigure(withInitiatives(fight()), 'imp#1'), 'imp#2')
    state = addSummon(startTurns(state), 'hero-1', { name: 'Urso', maxHp: 4 })
    expect(roundOrder(state).map((t) => t.id)).toEqual(['hero-1', 'hero-2'])
    const summon = state.figures.find((f) => f.kind === 'summon')!
    state = setCondition(state, summon.key, 'muddle', true)
    state = endTurn(state)
    expect(state.figures.find((f) => f.key === summon.key)?.conditions.map((c) => c.id)).toEqual(['muddle'])
  })

  describe('a monster summoned by another', () => {
    const rat = { monsterId: 'rat', rank: 'normal' as const, adjustment: '', maxHp: 4, standees: 6 }
    const imp = { ...rat, monsterId: 'imp', maxHp: 5 }
    // Order: hero-1 (18), imp (30), hero-2 (42).
    const impTurn = () => endTurn(startTurns(withInitiatives(fight())))
    const turnsLeft = (from: CombatState) => {
      const turns: string[] = []
      let state = from
      for (; state.phase === 'turns'; state = endTurn(state)) turns.push(currentTurn(state)!.id)
      return { turns, state }
    }

    it('enters with the standee drawn; a new type waits for the next round, and then has its own turn', () => {
      const state = summonMonster(impTurn(), rat, 3)
      expect(monsters(state).at(-1)).toMatchObject({ key: 'rat#3', standee: 3, hp: 4, summonedRound: 1 })
      const rats = roundOrder(state).find((t) => t.id === 'rat')!
      expect(waitsForNextRound(state, rats)).toBe(true)
      const round = turnsLeft(state)
      expect(round.turns).toEqual(['imp', 'hero-2'])
      expect(missingInitiatives(round.state)).toContain('rat')
      const next = startTurns(setMonsterInitiative(withInitiatives(round.state), 'rat', 50))
      expect(waitsForNextRound(next, roundOrder(next).find((t) => t.id === 'rat')!)).toBe(false)
      expect(turnsLeft(next).turns).toEqual(['hero-1', 'imp', 'hero-2', 'rat'])
    })

    it('of a type in play waits alone: the others act, and its conditions do not count down', () => {
      let state = summonMonster(startTurns(withInitiatives(fight())), imp, 3)
      state = setCondition(setCondition(endTurn(state), 'imp#3', 'muddle', true), 'imp#2', 'muddle', true)
      state = endTurn(state)
      const left = (key: string) => state.figures.find((f) => f.key === key)?.conditions.map((c) => c.turnEndsLeft)
      expect([left('imp#2'), left('imp#3')]).toEqual([[1], [1]])
      // With only the new one left, the turn of the type does not come.
      let alone = summonMonster(startTurns(withInitiatives(fight())), imp, 3)
      for (const key of ['imp#1', 'imp#2']) alone = damage(alone, key, 99)
      expect(turnsLeft(alone).turns).toEqual(['hero-1', 'hero-2'])
    })

    it('does not enter twice with the same standee, takes the one of a defeated monster and may enter hurt', () => {
      const state = impTurn()
      expect(summonMonster(state, imp, 2)).toBe(state)
      const taken = summonMonster(damage(state, 'imp#2', 99), imp, 2, 3)
      expect(monsters(taken).filter((m) => m.standee === 2)).toMatchObject([{ hp: 3, maxHp: 5, summonedRound: 1 }])
      expect(monsters(summonMonster(state, imp, 3, 40)).at(-1)).toMatchObject({ hp: 5 })
    })

    it('holds back the victory', () => {
      const goal = { text: 'Matem todos os inimigos', rooms: [{ id: '1:1', boss: false }] }
      let state = summonMonster(startTurns(withInitiatives(fight())), rat, 1)
      for (const key of ['imp#1', 'imp#2']) state = damage(state, key, 99)
      expect(goalStanding(state, goal)).toBeUndefined()
      expect(goalStanding(damage(state, 'rat#1', 99), goal)).toBe('met')
    })
  })

  it('two summons never share a key, not even from two phones at once', () => {
    const bear = { name: 'Urso', maxHp: 4 }
    const start = fight()
    const keys = (s: CombatState) => s.figures.filter((f) => f.kind === 'summon').map((f) => f.key)
    expect(keys(addSummon(start, 'hero-1', bear, 'a'))).not.toEqual(keys(addSummon(start, 'hero-1', bear, 'b')))
    let state = addSummon(addSummon(start, 'hero-1', bear), 'hero-1', bear)
    state = addSummon(removeFigure(state, keys(state)[0]!), 'hero-1', bear)
    expect(new Set(keys(state)).size).toBe(2)
  })

  describe('with every hero out', () => {
    // Order: hero-1 (18), imp (30), hero-2 (42).
    const turns = () => startTurns(withInitiatives(fight()))

    it('is lost once the turn of the last one down has passed, and reopens on that turn', () => {
      let state = damage(endTurn(damage(turns(), 'hero-1', 99)), 'hero-2', 99)
      // The monsters' turn ends, but hero-2 still has a turn to come.
      state = endTurn(state)
      expect(state).toMatchObject({ phase: 'turns', activeTurn: 'hero-2' })
      const lost = endTurn(state)
      expect(lost).toMatchObject({ phase: 'ended', outcome: 'defeat', round: 1 })
      expect(reopenScenario(lost)).toEqual(state)
      expect(endTurn(lost)).toBe(lost)
    })

    it('is lost at the end of the monsters\' turn when the heroes have already acted or left', () => {
      const state = damage(setExhausted(endTurn(turns()), 'hero-2', true), 'hero-1', 99)
      expect(currentTurn(state)?.id).toBe('imp')
      expect(endTurn(state)).toMatchObject({ phase: 'ended', outcome: 'defeat' })
    })

    it('goes on while one hero stands, or when no monster is left: that end is up to the table', () => {
      const alone = damage(turns(), 'hero-1', 99)
      expect(endTurn(endTurn(endTurn(alone)))).toMatchObject({ phase: 'initiative', round: 2 })
      let empty = damage(alone, 'hero-2', 99)
      for (const m of monsters(empty)) empty = damage(empty, m.key, 99)
      expect(endTurn(endTurn(empty))).toMatchObject({ phase: 'initiative', round: 2 })
    })

    it('the last of the round leaving does not leave the round without an end', () => {
      const last = endTurn(endTurn(turns()))
      const left = setExhausted(last, 'hero-2', true)
      expect(currentTurn(left)).toBeUndefined()
      expect(endTurn(left)).toMatchObject({ phase: 'initiative', round: 2 })
      expect(endTurn(setExhausted(left, 'hero-1', true))).toMatchObject({ phase: 'ended', outcome: 'defeat' })
    })
  })

  describe('with no enemy left', () => {
    const turns = () => startTurns(withInitiatives(fight()))
    const clear = (state: CombatState) => monsters(state).reduce((s, m) => damage(s, m.key, 99), state)
    const goal = (text: string, ...rooms: string[]) => ({ text, rooms: rooms.map((id) => ({ id, boss: id === '1:2' })) })
    const all = goal('Matem todos os inimigos', '1:1')

    it('the rest of the round is played, and its last turn ends in victory and reopens on that turn', () => {
      let state = turns()
      expect(goalStanding(state, all)).toBeUndefined()
      state = clear(state)
      expect(goalStanding(state, all)).toBe('met')
      state = endTurn(state, all)
      expect(state).toMatchObject({ phase: 'turns', activeTurn: 'hero-2' })
      const won = endTurn(state, all)
      expect(won).toMatchObject({ phase: 'ended', outcome: 'victory', round: 1 })
      expect(reopenScenario(won)).toEqual(state)
      // The table says there is still someone on the map: only the round ends.
      expect(endTurn(state)).toMatchObject({ phase: 'initiative', round: 2 })
    })

    it('a closed room still counts, unless the goal is about the revealed ones', () => {
      const state = endTurn(clear(turns()))
      const closed = goal('Matem todos os inimigos', '1:1', '1:3')
      expect(goalStanding(state, closed)).toBe('roomsLeft')
      expect(endTurn(state, closed)).toMatchObject({ phase: 'initiative', round: 2 })
      expect(goalStanding(openRoom(state, '1:3', []), closed)).toBe('met')
      expect(goalStanding(state, goal('Matem todos os inimigos revelados', '1:1', '1:3'))).toBe('met')
      // The boss it names has to have come into play.
      const boss = goal('Matem o Chefe Inventado e todos os inimigos revelados', '1:1', '1:2', '1:3')
      expect(goalStanding(state, boss)).toBe('roomsLeft')
      expect(goalStanding(openRoom(state, '1:2', []), boss)).toBe('met')
    })

    it('decides nothing for another goal, one the table rewrote, an unknown one, or with every hero out', () => {
      const state = clear(turns())
      expect(goalStanding(state, goal('Matem todos os inimigos e abram o baú', '1:1'))).toBeUndefined()
      expect(goalStanding(setObjectiveNote(state, 'Matem todos os inimigos'), all)).toBeUndefined()
      expect(goalStanding(state, { text: undefined, rooms: all.rooms })).toBeUndefined()
      expect(goalStanding(state, { ...all, rooms: [] })).toBeUndefined()
      expect(goalStanding(damage(setExhausted(state, 'hero-1', true), 'hero-2', 99), all)).toBeUndefined()
    })
  })

  it('reopening an ended fight goes back to where it was', () => {
    const turns = startTurns(withInitiatives(fight()))
    expect(reopenScenario(endScenario(turns, 'defeat'))).toEqual(turns)
    expect(reopenScenario(endScenario(fight(), 'victory')).phase).toBe('initiative')
  })

  it('summons act before a long rest at 99, and leave when their summoner is exhausted', () => {
    let state = addSummon(withInitiatives(fight()), 'hero-1', { name: 'Urso', maxHp: 4 })
    state = startTurns(setHeroInitiative(state, 'hero-1', 'longRest'))
    const last = roundOrder(state).at(-1)
    expect(last?.kind === 'hero' && last.summons.map((s) => s.name)).toEqual(['Urso'])
    state = setExhausted(state, 'hero-1', true)
    expect(state.figures.some((f) => f.kind === 'summon')).toBe(false)
  })
})
