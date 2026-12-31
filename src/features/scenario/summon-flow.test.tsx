import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { db } from '../../db/database.ts'
import { currentRun, startRun } from '../../db/runs.ts'
import type { Discoveries } from '../../reveal/index.ts'
import { addMonsters, createCombat, damage, endTurn, heroes, monsters, setHeroInitiative, setMonsterInitiative, startTurns, summonMonster } from '../../rules/combat.ts'
import { attackersOf } from './attackers.ts'

// Made-up monsters: the goblin of the fixture calls an imp, or a wraith with its own health. Neither is on the scenario's list.
vi.mock('../../reveal/index.ts', async (original) => {
  const real = await original<typeof import('../../reveal/index.ts')>()
  const { fakeData } = await import('../../reveal/fixture.ts')
  const data = fakeData()
  const summon = (monster: object) => ({ initiative: 40, actions: [{ type: 'summon', value: 'monsterStandee', valueObject: [{ monster }] }] })
  data.monsterDecks[0]!.abilities = [summon({ name: 'imp', type: 'normal' }), summon({ name: 'wraith', type: 'normal', health: 'H' })]
  for (const [name, count] of [['imp', 6], ['wraith', 1]] as const) {
    Object.assign(data.monsters.find((m) => m.name === name)!, { count, stats: [{ level: 1, health: 4, attack: 1 }, { level: 1, type: 'elite', health: 7, attack: 2 }] })
  }
  return { ...real, openGate: async (d: Discoveries) => real.createGate(data, d) }
})

afterEach(async () => {
  await Promise.all([db.runs.clear(), db.runHistory.clear()])
})

const goblin = { monsterId: 'goblin', rank: 'normal' as const, adjustment: '', maxHp: 4, standees: 6 }
const start = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ classId: 'starter', name: 'Ana', level: 1, maxHp: 8 }] })
const heroTurn = startTurns(setMonsterInitiative(setHeroInitiative(addMonsters(start, [goblin, goblin]), 'hero-1', { initiative: 10 }), 'goblin', 40))

const inPlay = async () => monsters((await currentRun())!.state).map((m) => `${m.monsterId} ${m.rank} ${m.standee}: ${m.hp}`)
const goblinMenu = async () => {
  const block = (await screen.findByRole('heading', { name: 'Duende inventado' })).closest('section, div[class*="rounded"]') as HTMLElement
  fireEvent.click(within(block).getAllByRole('button', { name: 'Mais de Normal 1' })[0]!)
  return within(await screen.findByRole('dialog', { name: /^Duende inventado/ }))
}
const summonPanel = async () => {
  fireEvent.click((await goblinMenu()).getByRole('button', { name: 'Invocar' }))
  return within(await screen.findByRole('dialog', { name: /^Invocar/ }))
}

it('a monster brings another from its menu, and it only acts in the next round', async () => {
  await startRun(damage(endTurn(heroTurn), 'goblin#1', 2))
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/combate'] })} />)

  // The type, the rank and the next free standee come filled in; the table chose others.
  let panel = await summonPanel()
  expect(panel.getByText('Duende inventado, normal 1')).toBeInTheDocument()
  expect(panel.getByRole('radio', { name: 'Diabrete inventado' })).toBeChecked()
  expect(panel.getByRole('radio', { name: 'Normal' })).toBeChecked()
  expect(panel.getByRole('radio', { name: '1' })).toBeChecked()
  fireEvent.click(panel.getByRole('radio', { name: 'Elite' }))
  fireEvent.click(panel.getByRole('radio', { name: '3' }))
  fireEvent.click(panel.getByRole('button', { name: 'Colocar em jogo' }))
  await waitFor(async () => expect(await inPlay()).toContain('imp elite 3: 7'))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(await screen.findByRole('heading', { name: 'Diabrete inventado' })).toBeInTheDocument()
  expect(screen.getByText('Age na rodada 2')).toBeInTheDocument()
  // Told next to who summoned it: its own block may be out of sight.
  expect(screen.getByText('Entrou em jogo: Diabrete inventado, elite 3')).toBeInTheDocument()
  expect(screen.getByRole('group', { name: 'Elite 3, 7 de vida, não age nesta rodada' })).toBeInTheDocument()

  // Another one: the same button again. This type enters with the health of who summoned it.
  panel = await summonPanel()
  expect(panel.getByRole('radio', { name: '3' })).toBeDisabled()
  fireEvent.click(panel.getByRole('radio', { name: 'Espectro inventado' }))
  expect(panel.getByText(/^Entra com 2 de vida, como quem invocou\./)).toBeInTheDocument()
  fireEvent.click(panel.getByRole('button', { name: 'Colocar em jogo' }))
  await waitFor(async () => expect(await inPlay()).toContain('wraith normal 1: 2'))
  expect(await screen.findByText('Entrou em jogo: Diabrete inventado, elite 3; Espectro inventado, normal 1')).toBeInTheDocument()

  // Its only standee is on the board now.
  panel = await summonPanel()
  fireEvent.click(panel.getByRole('radio', { name: 'Espectro inventado' }))
  expect(panel.getByText('Todas as miniaturas já estão em jogo: a invocação falha.')).toBeInTheDocument()
  expect(panel.getByRole('button', { name: 'Colocar em jogo' })).toBeDisabled()
  fireEvent.click(panel.getAllByRole('button', { name: 'Fechar' }).at(-1)!)
  fireEvent.click(within(screen.getByRole('dialog', { name: /^Duende/ })).getByRole('button', { name: 'Fechar' }))

  // Each one is a step of Desfazer.
  const undo = screen.getByRole('button', { name: 'Desfazer' })
  await waitFor(() => expect(undo).toBeEnabled())
  fireEvent.click(undo)
  await waitFor(async () => expect(await inPlay()).toEqual(['goblin normal 1: 2', 'goblin normal 2: 4', 'imp elite 3: 7']))
  expect(await screen.findByText('Entrou em jogo: Diabrete inventado, elite 3')).toBeInTheDocument()

  // Who does not summon has no such button.
  fireEvent.click(await screen.findByRole('button', { name: 'Mais de Elite 3' }))
  const other = within(await screen.findByRole('dialog', { name: /^Diabrete inventado/ }))
  expect(other.queryByRole('button', { name: 'Invocar' })).toBeNull()
  fireEvent.click(other.getByRole('button', { name: 'Fechar' }))

  // It has no turn in this round: the goblins' is the last.
  fireEvent.click(screen.getByRole('button', { name: 'Encerrar rodada' }))
  expect(await screen.findByRole('heading', { name: 'Rodada 2' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Iniciativa de Diabrete inventado: –' })).toBeInTheDocument()
})

it('whoever was summoned in this round is not among the attackers', () => {
  const state = summonMonster(heroTurn, { ...goblin, monsterId: 'imp' }, 5)
  const attackers = (s: typeof state) => attackersOf(s, heroes(s)[0]!).map((f) => f.key)
  expect(attackers(state)).toEqual(['goblin#1', 'goblin#2'])
  expect(attackers({ ...state, round: 2 })).toEqual(['goblin#1', 'goblin#2', 'imp#5'])
})
