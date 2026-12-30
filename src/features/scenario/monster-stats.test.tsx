import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { openGate } from '../../reveal/index.ts'
import { addMonsters, createCombat, type MonsterFigure } from '../../rules/combat.ts'
import { groupStats, retaliateRange, statValues, writtenEffects, type MonsterDetails } from './content.ts'
import { MonsterStatsStrip } from './MonsterStatsStrip.tsx'

/** An invented monster with everything a stat card can have. */
const full: MonsterDetails = {
  rank: 'elite',
  health: 12,
  healthFormula: 12,
  attack: 4,
  attackFormula: 4,
  movement: 3,
  range: 4,
  flying: true,
  texts: { 'data.custom.gh.inventado.1': 'No fim de cada rodada:' },
  actions: [
    { type: 'target', value: 2 },
    { type: 'retaliate', value: 3, subActions: [{ type: 'range', value: 2 }] },
    { type: 'shield', value: 1 },
    { type: 'condition', value: 'wound' },
    { type: 'custom', value: '%game.custom.disadvantage%' },
    { type: 'custom', value: '%data.custom.gh.inventado.1%', subActions: [{ type: 'condition', value: 'strengthen' }] },
  ],
}

describe('the stats of a monster', () => {
  it('lists every number, with the range of Retaliar apart from the range of the attack', () => {
    expect(statValues(full).map((v) => [v.label, String(v.value), v.range])).toEqual([
      ['Movimento', '3', undefined],
      ['Ataque', '4', undefined],
      ['Alcance', '4', undefined],
      ['Alvos', '2', undefined],
      ['Escudo', '1', undefined],
      ['Retaliar', '3', 2],
    ])
  })

  it('finds the range of Retaliar inside the action or right after it, and nowhere else', () => {
    const range = (actions: MonsterDetails['actions']) => retaliateRange({ ...full, actions })
    expect(range([{ type: 'retaliate', value: 2 }, { type: 'range', value: 5 }, { type: 'shield', value: 1 }])).toBe(5)
    expect(range([{ type: 'retaliate', value: 2 }, { type: 'shield', value: 1 }])).toBeUndefined()
    expect(range([{ type: 'range', value: 5 }])).toBeUndefined()
  })

  it('words the effects written on the card, and leaves out a text the gate did not hand over', () => {
    expect(writtenEffects(full)).toEqual([
      { text: 'Atacantes ganham Desvantagem', conditions: [] },
      { text: 'No fim de cada rodada:', conditions: ['strengthen'] },
    ])
    expect(writtenEffects({ ...full, texts: {} })).toHaveLength(1)
  })

  it('shows all of it in the strip, every symbol with its name', () => {
    render(<MonsterStatsStrip stats={full} />)
    const lines = (name: string) => within(screen.getByRole('list', { name })).getAllByRole('listitem').map((l) => l.textContent)
    expect(lines('Atributos')).toEqual(['Movimento 3', 'Ataque 4', 'Alcance 4', 'Alvos 2', 'Escudo 1', 'Retaliar 3, alcance 2'])
    expect(lines('Efeitos')).toEqual([
      'Voo',
      'Ataques aplicamFerimento',
      'Atacantes ganham Desvantagem',
      'No fim de cada rodada:Fortalecer',
    ])
  })
})

it('sums up a group on the board: attack and defenses, once per rank in play', async () => {
  const gate = await openGate({ reveals: [], completedScenarios: [], prosperity: 1 })
  const start = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }] })
  const guard = (rank: 'normal' | 'elite') => ({ monsterId: 'bandit-guard', rank, adjustment: '', maxHp: 5, standees: 6 })
  const state = addMonsters(start, [guard('normal'), guard('normal'), guard('elite')])
  const groups = groupStats(gate, state.figures.filter((f): f is MonsterFigure => f.kind === 'monster'), { level: 1, solo: false, characterCount: 2 })
  expect(groups.map((g) => [g.rank, g.values.map((v) => v.id)]).sort()).toEqual([
    ['elite', ['attack', 'shield']],
    ['normal', ['attack']],
  ])
})
