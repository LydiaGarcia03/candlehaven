import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign, createCharacter, updateCampaign, updateCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { currentRun } from '../../db/runs.ts'
import { ClosedChest } from '../../ui/ChestArt.tsx'

/**
 * Starting content only: prosperity 1 items, scenario 1 and a starting class. No chest is opened here, so no
 * hidden content reaches the page.
 */
function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear(), db.runs.clear(), db.runHistory.clear()])
})

async function brute(items: string[] = []) {
  const campaign = await createCampaign('Mesa de sexta')
  const id = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1 })
  await updateCharacter(id, () => ({ items }))
  return { campaign, id }
}

describe('shop', () => {
  it('buys an item with the reputation discount, undoes it, and shows it on the sheet', async () => {
    const { campaign, id } = await brute()
    await updateCampaign(campaign, () => ({ reputation: 4 }))
    const router = renderAt(`/personagens/${id}`)
    fireEvent.click(await screen.findByRole('link', { name: 'Ir à loja' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Yelmo de Ferro.*9$/ }))
    const sheet = await screen.findByRole('dialog', { name: 'Yelmo de Ferro' })
    expect(within(sheet).getByText('21 de ouro')).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: /^Comprar por/ }))
    expect(await screen.findByText('Yelmo de Ferro: comprado por 9 de ouro.')).toBeInTheDocument()
    expect(await db.characters.get(id)).toMatchObject({ gold: 21, items: ['7'] })

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    expect(await screen.findByText('Desfeito.')).toBeInTheDocument()
    expect(await db.characters.get(id)).toMatchObject({ gold: 30, items: [] })
    fireEvent.click(screen.getByRole('link', { name: 'Ficha de Bruto' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(`/personagens/${id}`))
  })

  it('checks a number before asking to reveal it', async () => {
    const { id } = await brute()
    renderAt(`/personagens/${id}/loja`)
    fireEvent.click(await screen.findByRole('button', { name: 'Liberar item pelo número' }))
    const pad = await screen.findByRole('dialog')
    for (const d of '999') fireEvent.click(within(pad).getByRole('button', { name: d }))
    fireEvent.click(within(pad).getByRole('button', { name: 'Item 999' }))
    expect(await screen.findByText('Não há item 999 na caixa. Confira o número.')).toBeInTheDocument()
    expect(await db.reveals.count()).toBe(0)
  })
})

describe('items taken into a scenario', () => {
  it('chooses them before the fight, within the limits, and the hero takes them', async () => {
    // Two head items: only one fits.
    const { campaign, id } = await brute(['7', '6'])
    renderAt(`/campanha/${campaign}/combate`)
    fireEvent.click(await screen.findByRole('button', { name: 'Itens que leva: 1 de 2' }))
    const sheet = await screen.findByRole('dialog', { name: 'Itens de Bruto' })
    const [first, second] = within(sheet).getAllByRole('checkbox')
    expect(first).toHaveAttribute('aria-checked', 'true')
    expect(second).toBeDisabled()
    fireEvent.click(first!)
    await waitFor(() => expect(second).toBeEnabled())
    fireEvent.click(second!)
    await waitFor(async () => expect((await db.characters.get(id))?.equipped).toEqual(['6']))
    await waitFor(() => expect(second).toHaveAttribute('aria-checked', 'true'))
    fireEvent.click(within(sheet).getAllByRole('button', { name: 'Fechar' }).at(-1)!)
    fireEvent.click(screen.getByRole('button', { name: 'Começar o cenário 1' }))
    await waitFor(async () => expect((await currentRun())?.state.figures[0]).toMatchObject({ kind: 'hero', items: ['6'] }))
  })
})

describe('campaign chests', () => {
  it('lists the chests of unlocked scenarios by number only', async () => {
    const { campaign } = await brute()
    renderAt(`/campanha/${campaign}`)
    fireEvent.click(await screen.findByRole('link', { name: /^Baús/ }))
    const closed = await screen.findByRole('region', { name: 'Fechados' })
    const [chest] = within(closed).getAllByRole('link')
    expect(chest).toHaveTextContent(/^Baú \d+Cenário 1Fechado$/)
    fireEvent.click(chest!)
    expect(await screen.findByRole('button', { name: 'Segure para abrir' })).toBeInTheDocument()
    expect(screen.queryByText('Conteúdo')).toBeNull()
  })

  it('says nothing about a chest of a scenario not unlocked', async () => {
    const { campaign } = await brute()
    const router = renderAt(`/campanha/${campaign}/baus/999`)
    await waitFor(() => expect(router.state.location.pathname).toBe(`/campanha/${campaign}/baus`))
  })

  it('opens the picture with the hold and shuts it when let go', () => {
    const { container } = render(<ClosedChest id="7" onOpen={() => {}} />)
    const picture = container.querySelector('[data-chest]')
    const button = screen.getByRole('button', { name: 'Segure para abrir' })
    act(() => void fireEvent.pointerDown(button, { button: 0 }))
    expect(picture).toHaveAttribute('data-chest', 'opening')
    act(() => void fireEvent.pointerUp(button, { button: 0 }))
    expect(picture).toHaveAttribute('data-chest', 'closed')
  })
})
