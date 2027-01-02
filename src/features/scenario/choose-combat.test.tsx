import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { addCampaignReveal, createCampaign, createCharacter, updateCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { act, currentRun, startRun } from '../../db/runs.ts'
import { changeHeroTally, createCombat, endScenario } from '../../rules/combat.ts'

/** Starting content only: scenario 1, starting classes and an item of the starting prosperity. */
afterEach(async () => {
  cleanup()
  await Promise.all(db.tables.map((t) => t.clear()))
})

const open = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
const tap = async (role: 'button' | 'link', name: string | RegExp) => fireEvent.click(await screen.findByRole(role, { name }))

async function campaignWithBrute() {
  const campaign = await createCampaign('Mesa de sexta')
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'brute', level: 1 })
  await updateCharacter(hero, () => ({ items: ['1'], xp: 20 }))
  return { campaign, hero }
}

describe('the combat tab without a fight', () => {
  it('asks where, and the campaign fight says which campaign it is', async () => {
    const { campaign } = await campaignWithBrute()
    const router = open('/combate')
    expect(await screen.findByRole('heading', { name: 'Combate avulso' })).toBeInTheDocument()
    await tap('link', 'Iniciar combate')
    expect(await screen.findByText('Vale para a campanha')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/combate/campanha/${campaign}`)
    await tap('link', 'Voltar a Combate')
    await waitFor(() => expect(router.state.location.pathname).toBe('/combate'))
    await tap('link', 'Iniciar combate')
    await tap('button', 'Começar o cenário 1')
    expect(await screen.findByRole('button', { name: /^Rodada 1.*Mesa de sexta$/ })).toBeInTheDocument()
    expect((await currentRun())?.campaignId).toBe(campaign)
  })

  it('changes the scenario in a panel, which also unlocks one by number', async () => {
    await campaignWithBrute()
    open('/combate')
    await tap('link', 'Iniciar combate')
    await tap('button', /^1.*Cenário inicial.*Trocar$/)
    const panel = within(await screen.findByRole('dialog', { name: 'Escolher cenário' }))
    fireEvent.click(panel.getByRole('button', { name: /^1/, pressed: true }))
    expect(screen.queryByRole('dialog')).toBeNull()
    await tap('button', /Trocar$/)
    await tap('button', 'Liberar cenário pelo número')
    expect(await screen.findByRole('dialog', { name: 'Liberar cenário' })).toBeInTheDocument()
  })

  it('from the list of the campaign: the goal, then the fight, or a casual one when already won', async () => {
    const { campaign } = await campaignWithBrute()
    let router = open(`/campanha/${campaign}/cenarios`)
    await tap('button', /^1.*Cenário inicial$/)
    expect(within(await screen.findByRole('dialog')).getByText('Objetivo')).toBeInTheDocument()
    await tap('link', 'Começar combate')
    expect(await screen.findByRole('button', { name: 'Começar o cenário 1' })).toBeEnabled()
    expect(router.state.location.search).toBe('?cenario=1')
    cleanup()

    await db.scenarioProgress.put({ campaignId: campaign, scenarioId: '1', notes: '', status: 'completed', wonAt: 1 })
    router = open(`/campanha/${campaign}/cenarios`)
    await tap('button', /^1.*Vencido$/)
    expect(screen.queryByRole('link', { name: 'Começar combate' })).toBeNull()
    await tap('link', 'Jogar no modo casual')
    expect(await screen.findByText('Modo casual: vale só para esta partida')).toBeInTheDocument()
    expect(await screen.findByText('Já liberado na campanha')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/combate/avulso')
  })

  it('an address never reveals a scenario the campaign does not know', async () => {
    const { campaign } = await campaignWithBrute()
    open(`/combate/avulso?cenario=40&campanha=${campaign}`)
    expect(await screen.findByText('Nenhum cenário escolhido')).toBeInTheDocument()
    await tap('button', 'Bruto')
    expect(screen.getByRole('button', { name: 'Começar combate avulso' })).toBeDisabled()
  })

  it('with a fight under way, the list leads to it', async () => {
    const { campaign, hero } = await campaignWithBrute()
    const heroes = [{ characterId: hero, classId: 'brute', name: 'Bruna', level: 1, maxHp: 10 }]
    await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes }), campaign)
    open(`/campanha/${campaign}/cenarios`)
    await tap('button', /^1.*Cenário inicial$/)
    expect(await screen.findByRole('link', { name: 'Ir para o combate' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Começar combate' })).toBeNull()
  })

  it('without a campaign, offers the one-off fight and no borrowed characters', async () => {
    open('/combate')
    await tap('link', 'Montar combate avulso')
    expect(await screen.findByText('Modo casual: vale só para esta partida')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Usar personagem das campanhas' })).toBeNull()
  })

  it('takes a campaign character into a one-off fight without changing the campaign', async () => {
    const { hero } = await campaignWithBrute()
    const stored = async () => JSON.stringify([await db.campaigns.toArray(), await db.characters.toArray(), await db.reveals.toArray(), await db.scenarioProgress.toArray()])
    const before = await stored()
    open('/combate/avulso')
    await tap('button', 'Usar personagem das campanhas')
    const sheet = await screen.findByRole('dialog')
    fireEvent.click(await within(sheet).findByRole('button', { name: /^Bruna.*Usar$/ }))
    expect(await within(sheet).findByRole('button', { name: /^Bruna.*Já vai$/ })).toBeDisabled()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pronto' }))
    // Its class is taken: no second hero of it.
    expect(screen.queryByRole('button', { name: 'Bruto' })).toBeNull()
    await tap('button', 'Começar combate avulso')
    expect(await screen.findByRole('button', { name: /^Rodada 1.*Combate avulso \(modo casual\)$/ })).toBeInTheDocument()

    const run = (await currentRun())!
    expect(run.campaignId).toBeUndefined()
    expect(run.state.figures[0]).toMatchObject({ kind: 'hero', characterId: hero, name: 'Bruna', level: 1, items: ['1'] })
    await act(run.id, 'XP', (s) => changeHeroTally(s, 'hero-1', 'xp', 5))
    await act(run.id, 'Fim', (s) => endScenario(s, 'victory'))
    expect(await screen.findByText(/se não aplicar, nada muda nas fichas nem na campanha/)).toBeInTheDocument()
    expect(await stored()).toBe(before)

    // Applying is up to the table: same ending as a campaign fight, and it can be taken back.
    await tap('button', 'Aplicar a Mesa de sexta')
    await tap('button', 'Não aplicar')
    await tap('button', 'Aplicar a Mesa de sexta')
    await tap('button', 'Ver recompensas')
    expect(await stored()).toBe(before)
    await tap('button', 'Aplicar à campanha')
    expect(await screen.findByRole('heading', { name: 'Campanha atualizada' })).toBeInTheDocument()
    const { campaignId } = (await db.characters.get(hero))!
    expect((await db.characters.get(hero))!.xp).toBeGreaterThanOrEqual(25)
    expect(await db.scenarioProgress.get([campaignId, '1'])).toMatchObject({ status: 'completed' })
    // The fight itself stays out of the campaign.
    expect((await currentRun())?.campaignId).toBeUndefined()

    await tap('button', 'Desfazer: não aplicar')
    expect(await screen.findByRole('button', { name: 'Aplicar a Mesa de sexta' })).toBeInTheDocument()
    expect((await db.characters.get(hero))!.xp).toBe(20)
    expect(await db.scenarioProgress.count()).toBe(0)
  })

  it('a scenario the campaign already won counts as casual: no rewards of it, no new visit to the city', async () => {
    const { campaign, hero } = await campaignWithBrute()
    await db.scenarioProgress.put({ campaignId: campaign, scenarioId: '1', notes: '', status: 'completed', wonAt: 1 })
    const heroes = [{ characterId: hero, classId: 'brute', name: 'Bruna', level: 1, maxHp: 10 }]
    const run = await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes }))
    await act(run, 'XP', (s) => changeHeroTally(s, 'hero-1', 'xp', 5))
    await act(run, 'Fim', (s) => endScenario(s, 'victory'))
    const before = await db.campaigns.get(campaign)
    open('/combate')
    await tap('button', 'Aplicar a Mesa de sexta')
    expect(await screen.findByText(/^Este cenário já foi vencido nesta campanha\. No modo casual, valem só/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ver recompensas' })).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: '1 marca' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: '1 marca' })).toBeChecked())
    await tap('button', 'Aplicar à campanha')
    expect(await screen.findByText(/no modo casual, sem as recompensas dele$/)).toBeInTheDocument()

    // 5 of XP and the bonus of level 1.
    expect(await db.characters.get(hero)).toMatchObject({ xp: 31, checkmarks: 1, gold: 30 })
    const after = await db.campaigns.get(campaign)
    expect(after).toEqual({ ...before, updatedAt: after?.updatedAt })
    expect(await db.scenarioProgress.toArray()).toHaveLength(1)
    expect(await db.reveals.count()).toBe(0)
  })

  it('without campaign characters there is nothing to apply', async () => {
    await campaignWithBrute()
    open('/combate/avulso')
    await tap('button', 'Bruto')
    await tap('button', 'Começar combate avulso')
    await screen.findByRole('button', { name: /^Rodada 1/ })
    await act((await currentRun())!.id, 'Fim', (s) => endScenario(s, 'defeat'))
    expect(await screen.findByText(/não vão para as fichas nem para as campanhas/)).toBeInTheDocument()
    expect(screen.queryByText('Aplicar a uma campanha?')).toBeNull()
  })

  it('lets only this fight know what the campaign had revealed', async () => {
    const { campaign, hero } = await campaignWithBrute()
    // An item that the starting prosperity does not show.
    await addCampaignReveal(campaign, { kind: 'item', id: '100' }, 'number')
    await updateCharacter(hero, () => ({ items: ['100'], equipped: ['100'] }))
    open('/combate/avulso')
    await tap('button', 'Usar personagem das campanhas')
    fireEvent.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: /^Bruna.*1 item.*Usar$/ }))
    await tap('button', 'Pronto')
    await tap('button', 'Começar combate avulso')
    await waitFor(async () => expect((await currentRun())?.state.reveals).toEqual([{ kind: 'class', id: 'brute' }, { kind: 'item', id: '100' }]))
  })
})
