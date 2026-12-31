import type { BookData } from '../data/schema.ts'

/**
 * Made-up game data for the gate tests. Nothing here comes from the real game:
 * names, numbers and texts are invented, so the tests never show real content.
 */
export function fakeData(): BookData {
  const stat = (level: number) => ({ level, health: 3 + level, attack: 2, movement: 1 })
  return {
    classes: [
      { name: 'starter', edition: 'gh', handSize: 10, stats: [{ level: 1, health: 8 }], perks: [{ type: 'custom', count: 1, custom: '%data.custom.gh-starter-perk%' }], abilities: [ability('Golpe inventado')] },
      { name: 'box-a', edition: 'gh', handSize: 9, spoiler: true, stats: [{ level: 1, health: 6 }], perks: [{ type: 'custom', count: 1, custom: '%data.custom.gh-box-a-perk%' }], abilities: [ability('Segredo da caixa A')] },
      { name: 'box-b', edition: 'gh', handSize: 9, spoiler: true, stats: [{ level: 1, health: 6 }], perks: [], abilities: [] },
      { name: 'box-c', edition: 'gh', handSize: 9, spoiler: true, stats: [{ level: 1, health: 6 }], perks: [], abilities: [] },
    ],
    monsters: [
      { name: 'goblin', edition: 'gh', deckName: 'goblin', stats: [stat(0), stat(1)] },
      { name: 'troll', edition: 'gh', deckName: 'troll', stats: [{ ...stat(0), actions: [{ type: 'custom', value: '%data.custom.gh.troll.1%' }] }] },
      { name: 'wraith', edition: 'gh', deckName: 'wraith', stats: [stat(0)] },
      { name: 'imp', edition: 'gh', deckName: 'imp', stats: [stat(0)] },
    ],
    monsterDecks: [
      { name: 'goblin', edition: 'gh', abilities: [{ cardId: 1, initiative: 30, actions: [{ type: 'move', value: 1 }] }] },
      { name: 'troll', edition: 'gh', abilities: [] },
      { name: 'wraith', edition: 'gh', abilities: [] },
      { name: 'imp', edition: 'gh', abilities: [] },
    ],
    scenarios: [
      {
        id: '1',
        index: '1',
        name: 'Start',
        edition: 'gh',
        initial: true,
        unlocks: ['2'],
        monsters: ['goblin'],
        rooms: [{ roomNumber: 1, initial: true, treasures: [7], monster: [{ name: 'goblin', player2: 'normal' }] }],
        rewards: { gold: 5, globalAchievements: ['first-win'], unlockCharacter: 'box-b', items: ['3'] },
      },
      {
        id: '2',
        index: '2',
        name: 'Second',
        edition: 'gh',
        monsters: ['troll'],
        rooms: [{ roomNumber: 1, initial: true, monster: [{ name: 'troll:+1', type: 'elite' }] }],
        rewards: { partyAchievements: ['friends'], envelopes: ['X'] },
      },
      {
        id: '3',
        index: '3',
        name: 'Third',
        edition: 'gh',
        monsters: ['wraith'],
        rooms: [{ roomNumber: 1, initial: true, treasures: [8], monster: [{ name: 'wraith', type: 'normal' }] }],
        rules: [{ round: 'true', spawns: [{ monster: { name: 'imp', type: 'normal' } }] }],
      },
    ],
    sections: [
      {
        id: '3.1',
        index: '3.1',
        name: 'Third, later',
        edition: 'gh',
        parent: '3',
        scenarioId: '3',
        monsters: ['imp'],
        rooms: [{ roomNumber: 2, initial: false, monster: [{ name: 'imp', type: 'normal' }] }],
      },
    ],
    items: [
      { id: 1, name: 'Shop boots', cost: 10, count: 2, edition: 'gh', slot: 'legs', unlockProsperity: 1 },
      { id: 2, name: 'Fancy hat', cost: 30, count: 2, edition: 'gh', slot: 'head', unlockProsperity: 2 },
      { id: 3, name: 'Reward ring', cost: 20, count: 1, edition: 'gh', slot: 'small' },
      { id: 4, name: 'Chest cloak', cost: 25, count: 1, edition: 'gh', slot: 'body' },
    ],
    chests: [
      { id: 7, rewards: [{ type: 'gold', value: '15' }] },
      { id: 8, rewards: [{ type: 'item', value: '4' }] },
    ],
    personalQuests: [{ cardId: '500', requirements: [{ name: 'Win twice', counter: 2 }], unlockCharacter: 'box-c' }],
    battleGoals: [{ cardId: '400', name: 'Careful', checks: 1 }],
    events: [
      {
        cardId: '1',
        edition: 'gh',
        type: 'city',
        narrative: 'A stranger asks for help.',
        options: [
          { label: 'A', narrative: 'Help.', outcomes: [{ narrative: 'Gain 5 gold.', effects: [{ type: 'gold', value: 5 }] }] },
          { label: 'B', narrative: 'Leave.', outcomes: [{ narrative: 'Nothing happens.' }] },
        ],
      },
    ],
    goals: { '1': 'Objetivo inicial inventado', '2': 'Objetivo secreto inventado' },
    labels: {
      'data.custom.gh-starter-perk': 'Privilégio inventado',
      'data.custom.gh-box-a-perk': 'Privilégio secreto da caixa A',
      'data.scenario.title.gh.1': 'Cenário inicial inventado',
      'data.scenario.title.gh.2': 'Cenário secreto inventado',
      'data.scenario.title.gh.3': 'Terceiro cenário inventado',
      'data.section.title.gh.3.1': 'Seção inventada',
      'data.monster.goblin': 'Duende inventado',
      'data.monster.troll': 'Troll inventado',
      'data.custom.gh.troll.1': 'Efeito inventado do troll',
      'data.monster.wraith': 'Espectro inventado',
      'data.monster.imp': 'Diabrete inventado',
      'data.character.gh.starter': 'Iniciante inventado',
      'data.character.gh.box-a': 'Classe secreta A',
      'data.character.gh.box-b': 'Classe secreta B',
      'data.character.gh.box-c': 'Classe secreta C',
      'data.items.gh-1': 'Botas da loja',
      'data.items.gh-2': 'Chapéu caro',
      'data.items.gh-3': 'Anel da recompensa',
      'data.items.gh-4': 'Capa do baú',
      'data.items.gh-4.1': 'Texto da capa',
      'data.globalAchievements.first-win': 'Primeira vitória inventada',
      'data.partyAchievements.friends': 'Amizade inventada',
      'data.personalQuest.gh.500': 'Missão inventada',
      'data.events.gh.city.1.narrative': 'Um estranho pede ajuda.',
      'data.events.gh.city.1.options.A.narrative': 'Ajudar.',
      'data.events.gh.city.1.options.A.outcomes.0.narrative': 'Ganhem 5 de ouro.',
    },
  }
}

function ability(name: string) {
  return { name, cardId: 1, level: 1, initiative: 20, actions: [{ type: 'attack', value: 2 }], bottomActions: [{ type: 'move', value: 3 }] }
}
