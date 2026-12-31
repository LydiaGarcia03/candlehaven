import { describe, expect, it } from 'vitest'
import { fakeData } from './fixture.ts'
import { createGate } from './gate.ts'
import { NO_DISCOVERIES, type Discoveries, type Revealed } from './types.ts'

/** Made-up data only (see fixture.ts). One block per row of the reveal table in CLAUDE.md. */
const gateWith = (d: Partial<Discoveries> = {}) => createGate(fakeData(), { ...NO_DISCOVERIES, ...d })

/** A locked result carries exactly { locked: true, id } and nothing else. */
function expectLocked(result: Revealed<unknown>, id: string) {
  expect(result).toStrictEqual({ locked: true, id })
}

function content<T>(result: Revealed<T>): T {
  if (result.locked) throw new Error(`Esperava conteúdo revelado para ${result.id}`)
  return result.content
}

describe('starts revealed', () => {
  it('the starting classes, the items of the current prosperity and scenario 1', () => {
    const gate = gateWith()
    expect(content(gate.class('starter')).label).toBe('Iniciante inventado')
    expect(gate.listItems().map((i) => i.id)).toEqual(['1'])
    expect(gate.listScenarios().map((s) => s.id)).toEqual(['1'])
  })
})

describe('chest', () => {
  it('shows only the number until "Abrimos este baú", then its content', () => {
    expectLocked(gateWith().chest(7), '7')
    expect(content(gateWith({ reveals: [{ kind: 'chest', id: '7' }] }).chest(7)).rewards).toEqual([{ type: 'gold', value: '15' }])
  })

  it('opening a chest does not apply it: the item stays locked until the reward is applied', () => {
    const gate = gateWith({ reveals: [{ kind: 'chest', id: '8' }] })
    expect(content(gate.chest(8)).rewards).toEqual([{ type: 'item', value: '4' }])
    expect(content(gate.chest(8)).items.map((i) => i.label)).toEqual(['Capa do baú'])
    expectLocked(gate.item(4), '4')
    expect(gate.listItems().map((i) => i.id)).toEqual(['1'])
  })

  it('lists the chest numbers of a scenario without their content', () => {
    expect(content(gateWith().scenario('1')).chests).toEqual([7])
  })
})

describe('scenario', () => {
  it('is not on the list nor readable until unlocked', () => {
    const gate = gateWith()
    expect(gate.listScenarios().map((s) => s.id)).not.toContain('2')
    expectLocked(gate.scenario('2'), '2')
  })

  it('is unlocked by winning another scenario', () => {
    const gate = gateWith({ completedScenarios: ['1'] })
    expect(gate.listScenarios().map((s) => s.id)).toEqual(['1', '2'])
    expect(content(gate.scenario('2')).name).toBe('Cenário secreto inventado')
  })

  it('is unlocked by a chest, an event or by number (a scenario reveal)', () => {
    expect(content(gateWith({ reveals: [{ kind: 'scenario', id: '3' }] }).scenario('3')).name).toBe('Terceiro cenário inventado')
  })

  it('says its goal once on the list, and nothing when the book we have misses the page', () => {
    expect(content(gateWith().scenario('1')).goal).toBe('Objetivo inicial inventado')
    expect(JSON.stringify(gateWith().scenario('2'))).not.toContain('Objetivo')
    const later = gateWith({ reveals: [{ kind: 'scenario', id: '3' }], completedScenarios: ['1'] })
    expect(content(later.scenario('2')).goal).toBe('Objetivo secreto inventado')
    expect(content(later.scenario('3')).goal).toBeUndefined()
  })

  it('says only whether a number is in the book, locked or not', () => {
    const gate = gateWith()
    expect(gate.scenarioExists('2')).toBe(true)
    expect(gate.scenarioExists('999')).toBe(false)
    expectLocked(gate.scenario('2'), '2')
  })

  it('shows every room, section and monster once unlocked', () => {
    const view = content(gateWith({ reveals: [{ kind: 'scenario', id: '3' }] }).scenario('3'))
    expect(view.rooms.map((r) => r.roomNumber)).toEqual([1])
    expect(view.sections.map((s) => [s.id, s.name])).toEqual([['3.1', 'Seção inventada']])
    expect(view.monsters.sort()).toEqual(['imp', 'wraith'])
    expect(view.chests).toEqual([8])
  })
})

describe('scenario reward', () => {
  it('says only that there is a reward until the victory is marked', () => {
    const gate = gateWith()
    expect(content(gate.scenario('1')).hasRewards).toBe(true)
    expectLocked(gate.scenarioRewards('1'), '1')
  })

  it('after the victory shows rewards, achievements and the scenarios unlocked', () => {
    const view = content(gateWith({ completedScenarios: ['1'] }).scenarioRewards('1'))
    expect(view.rewards.gold).toBe(5)
    expect(view.unlocks).toEqual(['2'])
    expect(view.achievementNames).toEqual({ 'global:first-win': 'Primeira vitória inventada' })
  })

  it('applies the chain: the class and the item of the reward unlock by themselves', () => {
    const gate = gateWith({ completedScenarios: ['1'] })
    expect(content(gate.class('box-b')).label).toBe('Classe secreta B')
    expect(content(gate.item(3)).label).toBe('Anel da recompensa')
    expect(gate.listAchievements().map((a) => a.id)).toEqual(['global:first-win'])
  })
})

describe('achievements held', () => {
  /** Invented wins on top of the fixture: 1 and 2 win the same untyped one; 2 and 3 are of one type. */
  const held = (...completedScenarios: string[]) => {
    const data = fakeData()
    const rewards = [
      { globalAchievements: ['first-win'], partyAchievements: ['friends'] },
      { globalAchievements: ['first-win', 'mood-good'] },
      { globalAchievements: ['mood-bad'], lostPartyAchievements: ['friends'] },
    ]
    data.scenarios = data.scenarios.map((s, i) => ({ ...s, rewards: rewards[i] }))
    Object.assign(data.labels, { 'data.globalAchievements.mood-good': 'Humor: bom', 'data.globalAchievements.mood-bad': 'Humor: ruim' })
    return Object.fromEntries(createGate(data, { ...NO_DISCOVERIES, completedScenarios }).achievementCounts())
  }

  it('add up, and one of a type replaces the other', () => {
    expect(held('1', '2')).toEqual({ 'global:first-win': 2, 'party:friends': 1, 'global:mood-good': 1 })
    expect(held('1', '2', '3')).toEqual({ 'global:first-win': 2, 'global:mood-bad': 1 })
  })

  it('follow the order of the wins', () => {
    expect(held('3', '1', '2')).toEqual({ 'global:first-win': 2, 'party:friends': 1, 'global:mood-good': 1 })
  })
})

describe('monster and boss', () => {
  it('do not appear until they are in an unlocked scenario', () => {
    const gate = gateWith()
    expect(gate.listMonsters().map((m) => m.id)).toEqual(['goblin'])
    expectLocked(gate.monster('troll'), 'troll')
  })

  it('show full stats and abilities once their scenario is unlocked, adjustments included (troll:+1)', () => {
    const troll = content(gateWith({ completedScenarios: ['1'] }).monster('troll'))
    expect(troll.label).toBe('Troll inventado')
    expect(troll.stats).toHaveLength(1)
    expect(troll.texts).toEqual({ 'data.custom.gh.troll.1': 'Efeito inventado do troll' })
    expect(content(gateWith().monster('goblin')).abilityDeck?.abilities).toHaveLength(1)
  })

  it('come with whoever they summon, even off the list of the scenario, and only then', () => {
    const data = fakeData()
    const summon = (name: string) => [{ initiative: 40, actions: [{ type: 'summon', value: 'monsterStandee', valueObject: [{ monster: { name, type: 'normal' } }] }] }]
    data.monsterDecks[1]!.abilities = summon('wraith')
    data.monsterDecks[2]!.abilities = summon('imp')
    expect(createGate(data, NO_DISCOVERIES).listMonsters().map((m) => m.id)).toEqual(['goblin'])
    const gate = createGate(data, { ...NO_DISCOVERIES, completedScenarios: ['1'] })
    expect(gate.listMonsters().map((m) => m.id)).toEqual(['goblin', 'troll', 'wraith', 'imp'])
    expect(content(gate.scenario('2')).monsters).toEqual(['troll'])
  })

  it('include those that spawn by a rule or wait in a section', () => {
    const gate = gateWith({ reveals: [{ kind: 'scenario', id: '3' }] })
    expect(gate.listMonsters().map((m) => m.id).sort()).toEqual(['goblin', 'imp', 'wraith'])
  })
})

describe('locked class', () => {
  it('shows only the box symbol (its ID) until "Abrimos a caixa"', () => {
    const gate = gateWith()
    expect(gate.listClasses()).toStrictEqual([
      expect.objectContaining({ locked: false, id: 'starter' }),
      { locked: true, id: 'box-a' },
      { locked: true, id: 'box-b' },
      { locked: true, id: 'box-c' },
    ])
  })

  it('shows name, stats, cards and perks once the box is opened', () => {
    const view = content(gateWith({ reveals: [{ kind: 'class', id: 'box-a' }] }).class('box-a'))
    expect(view.label).toBe('Classe secreta A')
    expect(view.abilities.map((a) => a.label)).toEqual(['Segredo da caixa A'])
    expect(view.stats[0]?.health).toBe(6)
    expect(view.perkLabels).toEqual({ 'data.custom.gh-box-a-perk': 'Privilégio secreto da caixa A' })
  })
})

describe('item', () => {
  it('does not appear until prosperity, a design or a chest unlocks it', () => {
    const gate = gateWith()
    expectLocked(gate.item(2), '2')
    expectLocked(gate.item(4), '4')
  })

  it('says only whether a number is in the box, locked or not', () => {
    const gate = gateWith()
    expect(gate.itemExists('4')).toBe(true)
    expect(gate.itemExists('999')).toBe(false)
    expectLocked(gate.item(4), '4')
  })

  it('reaches the shop with prosperity', () => {
    expect(gateWith({ prosperity: 2 }).listItems().map((i) => i.id)).toEqual(['1', '2'])
  })

  it('is unlocked by a design or chest (an item reveal), with the full card', () => {
    const view = content(gateWith({ reveals: [{ kind: 'item', id: '4' }] }).item(4))
    expect(view.label).toBe('Capa do baú')
    expect(view.texts).toEqual(['Texto da capa'])
  })
})

describe('personal quest', () => {
  it('shows the quest, but not what it unlocks until it is fulfilled', () => {
    const view = content(gateWith().personalQuest('500'))
    expect(view.name).toBe('Missão inventada')
    expect(view.requirements).toEqual([{ text: 'Win twice', counter: 2 }])
    expectLocked(view.unlocks, '500')
  })

  it('reveals what it unlocks once fulfilled, and the class unlocks by itself', () => {
    const gate = gateWith({ reveals: [{ kind: 'personalQuest', id: '500' }] })
    expect(content(content(gate.personalQuest('500')).unlocks).classId).toBe('box-c')
    expect(content(gate.class('box-c')).label).toBe('Classe secreta C')
  })
})

describe('event', () => {
  it('shows the card number and its options, with every outcome locked', () => {
    const view = content(gateWith().event('city-1'))
    expect(view.narrative).toBe('Um estranho pede ajuda.')
    expect(view.options.map((o) => o.label)).toEqual(['A', 'B'])
    for (const o of view.options) expectLocked(o.outcome, `city-1-${o.label}`)
  })

  it('reveals only the outcome of the option chosen', () => {
    const view = content(gateWith({ reveals: [{ kind: 'eventOutcome', id: 'city-1-A' }] }).event('city-1'))
    expect(content(view.options[0]!.outcome)[0]?.narrative).toBe('Ganhem 5 de ouro.')
    expectLocked(view.options[1]!.outcome, 'city-1-B')
  })

  it('the option not chosen leaves nothing behind, not even where the card goes', () => {
    const data = fakeData()
    data.events[0]!.options[1] = {
      label: 'B',
      narrative: 'Leave.',
      removeFromDeck: true,
      outcomes: [{ narrative: 'Hidden twist.', effects: [{ type: 'itemCollective', values: [4, 1] }, { type: 'partyAchievement', values: ['friends'] }] }],
    }
    const chosen = (option: string) => createGate(data, { reveals: [{ kind: 'eventOutcome', id: `city-1-${option}` }], completedScenarios: [], prosperity: 1 }).event('city-1')
    for (const secret of ['Hidden twist', 'Capa do baú', 'Amizade inventada', 'itemCollective', 'removeFromDeck":true']) {
      expect(JSON.stringify(chosen('A'))).not.toContain(secret)
      expect(JSON.stringify(chosen('B'))).toContain(secret)
    }
  })
})

describe('envelope and achievement', () => {
  it('do not appear until the condition is met or they are revealed', () => {
    const gate = gateWith()
    expect(gate.listAchievements()).toEqual([])
    expectLocked(gate.achievement('party:friends'), 'party:friends')
    expectLocked(gate.envelope('X'), 'X')
  })

  it('appear when earned by a victory or revealed by hand', () => {
    const won = gateWith({ completedScenarios: ['1', '2'] })
    expect(content(won.achievement('party:friends')).name).toBe('Amizade inventada')
    expect(content(won.envelope('X'))).toEqual({ id: 'X' })
    expect(content(gateWith({ reveals: [{ kind: 'envelope', id: 'X' }] }).envelope('X'))).toEqual({ id: 'X' })
  })
})

describe('no leaks', () => {
  it('locks unknown IDs the same way, so not even their existence leaks', () => {
    const gate = gateWith()
    expectLocked(gate.scenario('999'), '999')
    expectLocked(gate.class('nope'), 'nope')
    expectLocked(gate.item(999), '999')
    expectLocked(gate.chest(999), '999')
    expectLocked(gate.event('road-999'), 'road-999')
    expectLocked(gate.personalQuest('999'), '999')
  })

  it('a one-off run has its own discoveries and leaves the campaign untouched', () => {
    const campaign: Discoveries = { reveals: [], completedScenarios: [], prosperity: 1 }
    const oneOff: Discoveries = { reveals: [{ kind: 'scenario', id: '3' }], completedScenarios: [], prosperity: 1 }
    expect(content(createGate(fakeData(), oneOff).scenario('3')).id).toBe('3')
    expectLocked(createGate(fakeData(), campaign).scenario('3'), '3')
    expect(campaign.reveals).toEqual([])
  })
})

it('says two scenarios are linked only when both are on the list', () => {
  const data = fakeData()
  data.scenarios.find((s) => s.id === '3')!.links = ['1']
  expect(createGate(data, NO_DISCOVERIES).linkedScenarios('1', '3')).toBe(false)
  const gate = createGate(data, { ...NO_DISCOVERIES, reveals: [{ kind: 'scenario', id: '3' }, { kind: 'scenario', id: '2' }] })
  expect(gate.linkedScenarios('1', '3')).toBe(true)
  expect(gate.linkedScenarios('3', '1')).toBe(true)
  expect(gate.linkedScenarios('2', '3')).toBe(false)
})

describe('boxes and envelopes to open', () => {
  const none = { donations: 0, reputation: 0 }

  it('says nothing until a condition is met, and then only the symbol or the letter', () => {
    expect(gateWith().openings(none)).toEqual([])
    const [box] = gateWith().openings({ donations: 0, reputation: 10 })
    expect(box).toEqual({ id: 'reputation-plus-10', reason: { type: 'reputation', value: 10 }, target: { kind: 'class', id: 'sun' }, already: false, events: [] })
  })

  it('lists what a retirement opened, by symbol only', () => {
    const [box] = gateWith().openings(none, [{ id: 'r', name: 'Ana', target: { kind: 'class', id: 'box-c' } }])
    expect(box).toEqual({ id: 'retirement-r', reason: { type: 'retirement', name: 'Ana' }, target: { kind: 'class', id: 'box-c' }, already: false, events: [] })
  })

  it('lists the ones of the scenarios won, and knows what was already open', () => {
    const open = (d: Partial<Discoveries>) => gateWith(d).openings(none).map((o) => [o.id, o.already])
    expect(open({ completedScenarios: ['1', '2'] })).toEqual([['scenario-1-class-box-b', false], ['scenario-2-envelope-X', false]])
    expect(open({ completedScenarios: ['1'], reveals: [{ kind: 'class', id: 'box-b' }] })).toEqual([['scenario-1-class-box-b', true]])
    const donated = gateWith({ reveals: [{ kind: 'envelope', id: 'B' }] }).openings({ donations: 100, reputation: 0 })
    expect(donated.map((o) => o.already)).toEqual([true])
  })
})
