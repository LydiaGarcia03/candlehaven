import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign, createCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { act, startRun } from '../../db/runs.ts'
import { changeHeroTally, createCombat, endScenario } from '../../rules/combat.ts'

/** Scenario 1 and starting classes. Nothing here reads or asserts what the victory gives. */
afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear(), db.runs.clear(), db.runHistory.clear(), db.device.clear()])
})

async function endedFight(outcome: 'victory' | 'defeat') {
  const campaign = await createCampaign('Mesa de sexta')
  const brute = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1 })
  const heroes = [{ characterId: brute, classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }]
  const run = await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes }), campaign)
  await act(run, 'XP', (s) => changeHeroTally(s, 'hero-1', 'xp', 40))
  await act(run, 'Moedas', (s) => changeHeroTally(s, 'hero-1', 'coins', 3))
  await act(run, 'Fim', (s) => endScenario(s, outcome))
  const router = createMemoryRouter(routes, { initialEntries: ['/combate'] })
  render(<RouterProvider router={router} />)
  return { campaign, brute, run, router }
}

describe('ending a campaign scenario', () => {
  it('victory: battle goal, rewards, apply, undo and back to the campaign', async () => {
    const { campaign, brute, router } = await endedFight('victory')
    expect(await screen.findByRole('heading', { name: 'Vitória' })).toBeInTheDocument()
    expect(screen.getByText('+46 XP')).toBeInTheDocument()
    fireEvent.click(within(screen.getByRole('radiogroup', { name: 'Objetivo de batalha de Bruto' })).getByRole('radio', { name: '2 marcas' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: '2 marcas' })).toBeChecked())
    fireEvent.click(screen.getByRole('button', { name: 'Ver recompensas' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar à campanha' }))

    expect(await screen.findByRole('heading', { name: 'Campanha atualizada' })).toBeInTheDocument()
    expect(screen.getByText('Já pode subir para o nível 2')).toBeInTheDocument()
    expect(await db.characters.get(brute)).toMatchObject({ xp: 46, checkmarks: 2 })
    expect(await db.scenarioProgress.get([campaign, '1'])).toMatchObject({ status: 'completed' })

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer: ainda não terminou' }))
    await waitFor(async () => expect(await db.characters.get(brute)).toMatchObject({ xp: 0, checkmarks: 0, gold: 30 }))
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar à campanha' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ir para a campanha' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(`/campanha/${campaign}`))
  })

  it('defeat: one screen, XP and gold stay, the scenario is still there to play', async () => {
    const { campaign, brute } = await endedFight('defeat')
    expect(await screen.findByRole('heading', { name: 'Derrota' })).toBeInTheDocument()
    expect(screen.queryByText('Objetivo de batalha')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Aplicar à campanha' }))
    expect(await screen.findByRole('heading', { name: 'Campanha atualizada' })).toBeInTheDocument()
    expect(await db.characters.get(brute)).toMatchObject({ xp: 40, gold: 36, checkmarks: 0 })
    expect(await db.scenarioProgress.get([campaign, '1'])).toBeUndefined()
  })
})

describe('backup in the settings', () => {
  it('refuses a file that is not a backup', async () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/configuracoes'] })} />)
    const input = await screen.findByLabelText('Arquivo de backup')
    fireEvent.change(input, { target: { files: [new File(['{}'], 'x.json')] } })
    expect(await screen.findByText(/não é um backup do Candlehaven/)).toBeInTheDocument()
  })
})
