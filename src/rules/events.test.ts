import { describe, expect, it } from 'vitest'
import { evenShares, NO_EVENT_CHOICES, NO_ONE, resolveEvent, type EventChoices, type EventCondition, type EventEffect, type EventMember, type EventOutcome } from './events.ts'

// Made-up cards and people: no game content.
const out = (effects: EventEffect[], condition?: EventCondition, flags: Partial<EventOutcome> = {}): EventOutcome => ({ effects, condition, returnToDeck: false, removeFromDeck: false, ...flags })
const fx = (type: string, ...values: unknown[]): EventEffect => ({ type, values })
const who = (id: string, over: Partial<EventMember> = {}): EventMember => ({ id, classId: `class-${id}`, gold: 20, checkmarks: 0, items: [], ...over })
const read = (outcomes: EventOutcome[], party = [who('ana'), who('bia')], reputation = 0, choices: Partial<EventChoices> = {}) =>
  resolveEvent([outcomes], party, reputation, { ...NO_EVENT_CHOICES, ...choices })
const otherwise: EventCondition = { type: 'otherwise' }

describe('which outcomes apply', () => {
  it('reads from top to bottom, and "caso contrário" only when no condition before it held', () => {
    const card = [out([fx('gold', 5)], { type: 'character', values: ['class-ana'] }), out([fx('gold', 1)], otherwise)]
    expect(read(card).plan.outcomes).toEqual([[0]])
    expect(read(card, [who('bia')]).plan.outcomes).toEqual([[1]])
  })

  it('compares the reputation strictly', () => {
    const card = [out([], { type: 'reputationGT', values: [4] }), out([], { type: 'reputationLT', values: [-4] }), out([], otherwise)]
    expect(read(card, undefined, 4).plan.outcomes).toEqual([[2]])
    expect(read(card, undefined, 5).plan.outcomes).toEqual([[0]])
    expect(read(card, undefined, -5).plan.outcomes).toEqual([[1]])
  })

  it('an outcome without condition always applies and does not rule out "caso contrário"', () => {
    const card = [out([fx('experience', 5)]), out([], { type: 'payCollectiveGold', values: [100] }), out([], otherwise)]
    expect(read(card).plan.outcomes).toEqual([[0, 2]])
  })

  it('takes the gold when the group has it', () => {
    const card = [out([fx('prosperity', 1)], { type: 'payCollectiveGold', values: [30] }), out([], otherwise)]
    const rich = read(card)
    expect(rich.plan.outcomes).toEqual([[0]])
    expect(rich.pay).toMatchObject({ total: 30, shares: { ana: 15, bia: 15 } })
    expect(read(card, [who('ana', { gold: 29 })]).plan).toMatchObject({ outcomes: [[1]], prosperity: 0 })
  })

  it('a price that depends on the reputation', () => {
    const condition = { type: 'payCollectiveGoldConditional', values: [{ type: 'payCollectiveGoldReputationLT', values: [30, 5] }, { type: 'payCollectiveGoldReputationGT', values: [10, 4] }] }
    expect(read([out([], condition)], undefined, 0).pay?.total).toBe(30)
    expect(read([out([], condition)], undefined, 6).pay?.total).toBe(10)
  })

  it('paying each needs everyone to have it', () => {
    const card = [out([], { type: 'payGold', values: [10] }), out([], otherwise)]
    expect(read(card).plan.characters.map((c) => c.loseGold)).toEqual([10, 10])
    expect(read(card, [who('ana'), who('bia', { gold: 9 })]).plan.outcomes).toEqual([[1]])
  })

  it('asks who hands over an item, only among those who have it', () => {
    const card = [out([fx('collectiveGold', 10)], { type: 'payCollectiveItem', values: [4] })]
    const party = [who('ana', { items: ['4'] }), who('bia')]
    expect(read(card).plan.outcomes).toEqual([[]])
    expect(read(card, party)).toMatchObject({ missing: 1, handOver: { item: '4', holders: ['ana'] } })
    expect(read(card, party, 0, { handOver: NO_ONE })).toMatchObject({ missing: 0, plan: { outcomes: [[]] } })
    expect(read(card, party, 0, { handOver: 'ana' }).plan.characters[0]).toMatchObject({ handOver: ['4'], gains: { gold: 5 } })
  })

  it('a condition inside an outcome looks at the reputation the outcome started with', () => {
    const card = [out([fx('loseReputation', 1), { type: 'goldAdditional', values: [5], condition: { type: 'reputationLT', values: [0] } }])]
    expect(read(card, undefined, 0).plan.characters[0]?.gains.gold).toBe(0)
    expect(read(card, undefined, -1).plan.characters[0]?.gains.gold).toBe(5)
  })
})

describe('what goes into the campaign', () => {
  it('losses stop at what each one has, and no checkmark of an earned perk is lost', () => {
    const { plan } = read([out([fx('loseGold', 10), fx('loseBattleGoal', 2)])], [who('ana', { gold: 4, checkmarks: 4 }), who('bia', { checkmarks: 3 })])
    expect(plan.characters).toMatchObject([
      { loseGold: 4, loseCheckmarks: 1 },
      { loseGold: 10, loseCheckmarks: 0 },
    ])
  })

  it('splits the group gold evenly until someone changes it, and waits for the whole amount', () => {
    const card = [out([fx('collectiveGold', 5)])]
    expect(read(card).gold?.shares).toEqual({ ana: 3, bia: 2 })
    expect(read(card, undefined, 0, { gold: { ana: 1, bia: 2 } }).missing).toBe(1)
    expect(read(card, undefined, 0, { gold: { ana: 0, bia: 5 } }).plan.characters[1]?.gains.gold).toBe(5)
  })

  it('a loss of the group takes only what there is', () => {
    const { pay, missing } = read([out([fx('loseCollectiveGold', 50)])], [who('ana', { gold: 3 }), who('bia', { gold: 10 })])
    expect(pay).toMatchObject({ total: 13, shares: { ana: 3, bia: 10 } })
    expect(missing).toBe(0)
  })

  it('asks who takes an item, except with one character', () => {
    const card = [out([fx('itemCollective', 4, 1)])]
    expect(read(card).missing).toBe(1)
    expect(read(card, undefined, 0, { loot: { '4#1': 'bia' } }).plan.characters[1]?.gains.items).toEqual(['4'])
    expect(read(card, [who('ana')])).toMatchObject({ missing: 0, plan: { characters: [{ gains: { items: ['4'] } }] } })
  })

  it('an effect with alternatives waits for the pick', () => {
    const card = [out([fx('choose', fx('loseGold', 5), fx('loseReputation', 2))])]
    expect(read(card).missing).toBe(1)
    expect(read(card, undefined, 0, { pick: { '0-0-0': 1 } })).toMatchObject({ missing: 0, plan: { reputation: -2 } })
  })

  it('keeps what is for the next scenario and what the table does by hand', () => {
    const { plan } = read([out([fx('scenarioCondition', 'poison'), fx('scenarioDamage', 2), fx('discardOne'), fx('event', 'road', '09'), fx('unlockScenario', '3'), fx('partyAchievement', 'friends')], undefined, { removeFromDeck: true })])
    expect(plan.next).toMatchObject({ conditions: ['poison'], damage: 2, discard: 1 })
    expect(plan.table).toEqual({ events: [{ type: 'road', card: '09' }], randomDesigns: 0, card: 'remove' })
    expect(plan).toMatchObject({ scenarios: ['3'], achievements: ['party:friends'] })
  })

  it('goes on in the option it sends to, with its own "caso contrário"', () => {
    const first = [out([fx('outcome', 'A')], { type: 'character', values: ['class-ana'] })]
    const other = [out([], { type: 'reputationGT', values: [9] }), out([fx('gold', 2)], otherwise, { returnToDeck: true })]
    const party = [who('ana')]
    expect(resolveEvent([first], party, 0, NO_EVENT_CHOICES).reads).toBe('A')
    expect(resolveEvent([first, other], party, 0, NO_EVENT_CHOICES).plan).toMatchObject({ outcomes: [[0], [1]], table: { card: 'return' }, characters: [{ gains: { gold: 2 } }] })
  })
})

it('evenShares respects what each one can take', () => {
  expect(evenShares(10, { a: 2, b: 20, c: 20 })).toEqual({ a: 2, b: 4, c: 4 })
  expect(evenShares(10, { a: 1, b: 1 })).toEqual({ a: 1, b: 1 })
})
