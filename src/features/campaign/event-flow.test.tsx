import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import type { GameData } from '../../data/schema.ts'
import { createCampaign, createCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import type { Discoveries } from '../../reveal/index.ts'

// Every card, item and scenario here is made up: the gate runs on the fixture, not on the game data.
vi.mock('../../reveal/index.ts', async (original) => {
  const real = await original<typeof import('../../reveal/index.ts')>()
  const { fakeData } = await import('../../reveal/fixture.ts')
  const data: GameData = fakeData()
  data.events = [
    {
      cardId: '01',
      edition: 'gh',
      type: 'city',
      narrative: 'Um forasteiro pede ajuda.',
      options: [
        {
          label: 'A',
          narrative: 'Ajudar.',
          removeFromDeck: true,
          outcomes: [
            { narrative: 'O forasteiro agradece.', effects: [{ type: 'itemCollective', values: [4, 1] }, { type: 'reputation', values: [1] }, { type: 'scenarioDamage', values: [2] }, { type: 'scenarioCondition', values: ['poison'] }] },
          ],
        },
        { label: 'B', narrative: 'Ir embora.', outcomes: [{ narrative: 'Segredo da outra opção.', effects: [{ type: 'noEffect' }] }] },
      ],
    },
    {
      cardId: '02',
      edition: 'gh',
      type: 'road',
      narrative: 'Uma ponte com pedágio.',
      options: [
        {
          label: 'A',
          narrative: 'Pagar.',
          outcomes: [
            { narrative: 'O guarda sorri.', condition: { type: 'payCollectiveGold', values: [10] }, returnToDeck: true, effects: [{ type: 'outcome', values: ['B'] }] },
            { narrative: 'O guarda ri de vocês.', condition: { type: 'otherwise' }, effects: [{ type: 'noEffect' }] },
          ],
        },
        { label: 'B', narrative: 'Nadar.', outcomes: [{ narrative: 'A água estava boa.', effects: [{ type: 'experience', values: [5] }] }] },
      ],
    },
  ]
  return { ...real, openGate: async (d: Discoveries) => real.createGate(data, d) }
})

afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear(), db.runs.clear(), db.runHistory.clear()])
})

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(<RouterProvider router={router} />)
}

async function table() {
  const campaign = await createCampaign('Mesa')
  const ana = await createCharacter(campaign, { player: '', name: 'Ana', classId: 'starter', level: 1 })
  const bia = await createCharacter(campaign, { player: '', name: 'Bia', classId: 'starter', level: 1 })
  return { campaign, ana, bia }
}

/** The keyboard way of holding: the button asks, then "Revelar". */
async function reveal(name: RegExp) {
  fireEvent.click(await screen.findByRole('button', { name }))
  fireEvent.click(await screen.findByRole('button', { name: 'Revelar' }))
}

describe('events', () => {
  it('reads a card by its number, applies the option chosen and takes it back', async () => {
    const { campaign, ana, bia } = await table()
    renderAt(`/campanha/${campaign}`)
    fireEvent.click(await screen.findByRole('link', { name: /Eventos/ }))

    fireEvent.click(await screen.findByRole('button', { name: 'Evento de cidade' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '9' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ler a carta 9' }))
    expect(await screen.findByText('Não há evento de cidade 9. Confira o número.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Evento de cidade' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '1' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ler a carta 1' }))
    expect(await screen.findByText('Um forasteiro pede ajuda.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Escolham uma opção' })).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: /Ajudar/ }))
    expect(screen.queryByText('O forasteiro agradece.')).not.toBeInTheDocument()
    await reveal(/Segure para revelar a opção A/)
    expect(await screen.findByText('O forasteiro agradece.')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('Segredo da outra opção')
    expect(screen.getByText('Tirem esta carta do jogo.')).toBeInTheDocument()

    expect(screen.getByRole('button', { name: 'Falta 1 escolha' })).toBeDisabled()
    fireEvent.click(screen.getByRole('radio', { name: 'Bia' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar à campanha' }))
    expect(await screen.findByText('Bia: Capa do baú')).toBeInTheDocument()
    expect(screen.getByText('Reputação: 0 → 1')).toBeInTheDocument()
    expect((await db.characters.get(bia))?.items).toEqual(['4'])

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(await screen.findByRole('button', { name: 'Aplicar à campanha' })).toBeInTheDocument()
    expect((await db.characters.get(bia))?.items).toEqual([])
    expect((await db.campaigns.get(campaign))?.reputation).toBe(0)
    expect(ana).toBeTruthy()
  })

  it('pays, goes on in the option it sends to and offers the card again', async () => {
    const { campaign, ana } = await table()
    renderAt(`/campanha/${campaign}/eventos/road-02`)
    fireEvent.click(await screen.findByRole('button', { name: /Pagar/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Bia' }))
    await reveal(/Segure para revelar a opção A/)
    expect(await screen.findByText('O resultado manda ler também a opção B.')).toBeInTheDocument()
    expect(screen.queryByText('A água estava boa.')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Falta ler a opção B' })).toBeDisabled()

    await reveal(/Segure para ler a opção B/)
    expect(await screen.findByText('A água estava boa.')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar à campanha' }))
    expect(await screen.findByText('Ana: 0 → 5 XP, 30 → 20 de ouro')).toBeInTheDocument()
    expect(await db.characters.get(ana)).toMatchObject({ xp: 5, gold: 20 })

    fireEvent.click(screen.getByRole('button', { name: 'Compramos esta carta de novo' }))
    expect(await screen.findByRole('button', { name: 'Escolham uma opção' })).toBeInTheDocument()
  })

  it('the city: event once per visit, donation and the way to the next fight', async () => {
    const { campaign, ana } = await table()
    const { unmount } = renderAt(`/campanha/${campaign}`)
    expect(await screen.findByRole('link', { name: /Eventos/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Na cidade/ })).not.toBeInTheDocument()
    unmount()

    // Scenario 1 was won and applied: a visit. Scenario 2 is next, and not linked.
    await db.scenarioProgress.put({ campaignId: campaign, scenarioId: '1', status: 'completed', notes: '', wonAt: 1 })
    await db.campaigns.update(campaign, { visit: { id: 'run-1', scenarioId: '1' } })
    renderAt(`/campanha/${campaign}`)
    expect(await screen.findByText('Falta o evento de cidade')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: /Na cidade/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Digitar o número da carta' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '1' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ler a carta 1' }))
    fireEvent.click(await screen.findByRole('button', { name: /Ir embora/ }))
    await reveal(/Segure para revelar a opção B/)
    fireEvent.click(await screen.findByRole('button', { name: 'Concluir o evento' }))
    fireEvent.click((await screen.findAllByRole('link', { name: 'Voltar à cidade' })).at(-1)!)
    expect(await screen.findByText('Resolvido, opção B')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: /Doar ao santuário/ }))
    expect(await screen.findByText('O que o total libera só aparece quando acontecer.')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('envelope')
    fireEvent.click(screen.getByRole('button', { name: 'Doar 10 de ouro: Ana' }))
    expect(await screen.findByText('Já doou nesta visita')).toBeInTheDocument()
    expect(await db.characters.get(ana)).toMatchObject({ gold: 20, blessings: 2 })
    fireEvent.click(screen.getByRole('link', { name: 'Voltar à cidade' }))
    expect(await screen.findByText('Ana já doou')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: 'Seguir para o próximo cenário' }))
    expect(await screen.findByRole('heading', { name: 'Evento de estrada' })).toBeInTheDocument()
    expect(screen.getByText('Ana põe 2 cartas de Bênção no baralho de modificadores')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Pular/ }))
    expect(await screen.findByText('Evento de estrada pulado.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Ler o evento' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Digitar o número da carta' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: '2' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ler a carta 2' }))
    fireEvent.click(await screen.findByRole('button', { name: /Nadar/ }))
    await reveal(/Segure para revelar a opção B/)
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar à campanha' }))
    fireEvent.click((await screen.findAllByRole('link', { name: 'Montar o combate' })).at(-1)!)
    expect(await screen.findByText('Evento de estrada 2')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Começar o cenário 2' })).toBeEnabled()
  })

  it('no road event before the first scenario, nor to play the same one again', async () => {
    const { campaign } = await table()
    const first = renderAt(`/campanha/${campaign}/combate`)
    expect(await screen.findByRole('button', { name: 'Começar o cenário 1' })).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('vento de estrada')
    first.unmount()
    await db.campaigns.update(campaign, { visit: { id: 'run-1', scenarioId: '1' } })
    renderAt(`/campanha/${campaign}/combate`)
    expect(await screen.findByText('Sem evento de estrada: é o mesmo cenário de antes.')).toBeInTheDocument()
  })

  it('the next fight starts with what the event left, once', async () => {
    const { campaign } = await table()
    renderAt(`/campanha/${campaign}/eventos/city-01`)
    fireEvent.click(await screen.findByRole('button', { name: /Ajudar/ }))
    await reveal(/Segure para revelar a opção A/)
    fireEvent.click(await screen.findByRole('radio', { name: 'Ana' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Aplicar à campanha' }))
    fireEvent.click(await screen.findByRole('link', { name: 'Ir para a campanha' }))
    expect(await screen.findByText('Algo vale no próximo cenário')).toBeInTheDocument()

    fireEvent.click(await screen.findByRole('link', { name: 'Começar combate' }))
    const block = (await screen.findByRole('heading', { name: 'Vale neste cenário' })).parentElement!
    expect(within(block).getByText('Cada um começa com 2 de dano')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Começar o cenário 1' }))
    await waitFor(async () => expect(await db.runs.count()).toBe(1))
    const [run] = await db.runs.toArray()
    expect(run?.state.figures.filter((f) => f.kind === 'hero')).toMatchObject([
      { hp: 6, maxHp: 8, conditions: [{ id: 'poison' }] },
      { hp: 6, conditions: [{ id: 'poison' }] },
    ])
  })
})
