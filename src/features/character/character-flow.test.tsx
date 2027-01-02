import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign, createCharacter, setPlayerNumber, updateCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { currentRun } from '../../db/runs.ts'

/** Starting content only: a starting class (Bruto) and scenario 1. No personal quest text is read. */
function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear(), db.runs.clear(), db.runHistory.clear(), db.settings.clear()])
})

async function newBrute() {
  await createCampaign('Mesa de sexta')
  const router = renderAt('/personagens/novo')
  fireEvent.click(await screen.findByRole('radio', { name: /Bruto/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Continuar com Bruto' }))
  fireEvent.change(screen.getByRole('textbox', { name: 'Jogador' }), { target: { value: 'Ana' } })
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Seguir sem missão (baralho vazio)' }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar Bruto' }))
  await screen.findByRole('heading', { name: 'Bruto', level: 1 })
  const [character] = await db.characters.toArray()
  return { router, id: character!.id }
}

describe('a new character', () => {
  it('is created in three steps with the starting XP and gold', async () => {
    const { router, id } = await newBrute()
    expect(router.state.location.pathname).toBe(`/personagens/${id}`)
    expect(await db.characters.get(id)).toMatchObject({ player: 'Ana', name: 'Bruto', classId: 'brute', level: 1, xp: 0, gold: 30 })
    expect(screen.getByText('Faltam 3 marcas para a primeira')).toBeInTheDocument()
  })

  it('levels up with a new card once the XP reaches the next level', async () => {
    const { id } = await newBrute()
    expect(screen.queryByRole('button', { name: /Subir para o nível/ })).toBeNull()
    await updateCharacter(id, () => ({ xp: 45 }))
    fireEvent.click(await screen.findByRole('button', { name: 'Subir para o nível 2' }))
    const sheet = await screen.findByRole('dialog', { name: 'Subir para o nível 2' })
    fireEvent.click(within(sheet).getAllByRole('radio')[0]!)
    fireEvent.click(within(sheet).getByRole('button', { name: /^Subir com / }))
    await waitFor(async () => expect((await db.characters.get(id))?.level).toBe(2))
    expect((await db.characters.get(id))?.cards).toHaveLength(1)
    // Then the perk, which changes the modifier deck, and nothing is left to choose.
    const perks = await screen.findByRole('dialog', { name: 'Vantagens adicionais' })
    expect(await screen.findByRole('heading', { name: 'Falta escolher' })).toBeInTheDocument()
    fireEvent.click(within(perks).getAllByRole('button', { name: /^Marcar: / })[0]!)
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Falta escolher' })).toBeNull())
  })

  it('says on the sheet and on the hand what a level already reached still owes', async () => {
    const campaign = await createCampaign('Mesa')
    const id = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'brute', level: 1 })
    await updateCharacter(id, () => ({ level: 3 }))
    renderAt(`/personagens/${id}/cartas`)
    expect(await screen.findByText('2 cartas de habilidade, de nível 3 ou menor.')).toBeInTheDocument()
    const before = (await screen.findAllByRole('checkbox')).length
    fireEvent.click(screen.getByRole('button', { name: 'Escolher carta' }))
    const sheet = await screen.findByRole('dialog', { name: 'Carta nova' })
    fireEvent.click(within(sheet).getAllByRole('radio')[0]!)
    fireEvent.click(within(sheet).getByRole('button', { name: /^Ficar com / }))
    expect(await screen.findByText('1 carta de habilidade, de nível 3 ou menor.')).toBeInTheDocument()
    expect(screen.getAllByRole('checkbox')).toHaveLength(before + 1)
  })

  it('marks a perk only when one is earned', async () => {
    const { id } = await newBrute()
    fireEvent.click(screen.getByRole('button', { name: /^Vantagens adicionais/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Vantagens adicionais' })
    const firstBox = within(sheet).getAllByRole('button', { name: /^Marcar: / })[0]!
    expect(firstBox).toBeDisabled()
    for (let i = 1; i <= 3; i++) {
      fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar marcas de objetivo' }))
      await waitFor(async () => expect((await db.characters.get(id))?.checkmarks).toBe(i))
      await within(sheet).findByText(String(i))
    }
    fireEvent.click(within(sheet).getAllByRole('button', { name: /^Marcar: / })[0]!)
    await waitFor(async () => expect((await db.characters.get(id))?.perks[0]).toBe(1))
  })

  it('keeps the modifier deck in step with the perks, under its player number', async () => {
    const { id } = await newBrute()
    const [campaign] = await db.campaigns.toArray()
    const other = await createCharacter(campaign!.id, { player: 'Bia', name: 'Outro', classId: 'brute', level: 1 })
    await setPlayerNumber(other, 3)
    await updateCharacter(id, () => ({ checkmarks: 3 }))
    fireEvent.click(await screen.findByRole('button', { name: /^Modificadores.*20 cartas/ }))
    fireEvent.click(await screen.findByRole('button', { name: 'Escolher número' }))
    expect(await screen.findByRole('button', { name: 'Jogador 3, usado por Outro' })).toBeDisabled()
    await setPlayerNumber(id, 3)
    expect((await db.characters.get(id))?.playerNumber).toBeUndefined()
    fireEvent.click(screen.getByRole('button', { name: 'Jogador 2' }))
    await waitFor(async () => expect((await db.characters.get(id))?.playerNumber).toBe(2))
    const deck = await screen.findByRole('dialog', { name: 'Baralho de modificadores' })
    fireEvent.click(within(deck).getByRole('button', { name: 'Vantagens adicionais' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Marcar: Remova 2 cartas −1' }))
    expect(await screen.findByText('Tire 2 cartas −1 do baralho do jogador 2.')).toBeInTheDocument()
    await screen.findByRole('button', { name: 'Desmarcar: Remova 2 cartas −1' })
    fireEvent.click(screen.getByRole('button', { name: 'Ver o baralho' }))
    expect(await screen.findByText('eram 5')).toBeInTheDocument()
    expect(screen.getByText('Do baralho base: 18 de 20')).toBeInTheDocument()
    await setPlayerNumber(id, undefined)
    expect(await db.characters.get(id)).not.toHaveProperty('playerNumber')
  })

  it('chooses hand cards up to the hand size', async () => {
    const { id } = await newBrute()
    fireEvent.click(screen.getByRole('link', { name: /cartas da mão/i }))
    const boxes = await screen.findAllByRole('checkbox')
    fireEvent.click(boxes[0]!)
    await waitFor(async () => expect((await db.characters.get(id))?.hand).toHaveLength(1))
    expect(screen.getByText(/^1 de \d+ na mão$/)).toBeInTheDocument()
  })

  it('asks before showing the personal quest, except on the device of its owner', async () => {
    const campaign = await createCampaign('Mesa')
    const id = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'brute', level: 1 })
    // A number no card has: no quest text is read.
    await updateCharacter(id, () => ({ personalQuest: '999' }))
    renderAt(`/personagens/${id}`)
    fireEvent.click(await screen.findByRole('button', { name: 'É o seu personagem?' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Sua missão pessoal/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: /^Missão pessoal/ })).getByRole('button', { name: 'Fechar' }))
    expect((await db.settings.toArray())[0]?.myCharacters).toEqual([id])

    fireEvent.click(screen.getByRole('button', { name: 'Seu personagem' }))
    expect(await screen.findByRole('button', { name: /^Missão pessoal/ })).toHaveTextContent('Segure para ver')
  })

  it('goes into a campaign fight with the campaign characters', async () => {
    await newBrute()
    const [campaign] = await db.campaigns.toArray()
    renderAt(`/campanha/${campaign!.id}/combate`)
    expect(await screen.findByRole('checkbox', { name: /Bruto/ })).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Começar o cenário 1' }))
    await waitFor(async () => expect((await currentRun())?.campaignId).toBe(campaign!.id))
    const run = await currentRun()
    expect(run?.state.figures[0]).toMatchObject({ kind: 'hero', name: 'Bruto' })
    expect(run?.state.figures[0]).toHaveProperty('characterId')
  })
})
