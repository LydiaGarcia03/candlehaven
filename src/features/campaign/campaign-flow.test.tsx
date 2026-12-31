import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { db } from '../../db/database.ts'
import { Prosperity } from './Tracks.tsx'

/** Starting content only: scenario 1. No scenario is revealed here, so no hidden name reaches the page. */
function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear(), db.runs.clear()])
})

async function typeOnPad(digits: string, confirm: RegExp) {
  const pad = await screen.findByRole('dialog')
  for (const d of digits) fireEvent.click(within(pad).getByRole('button', { name: d }))
  fireEvent.click(within(pad).getByRole('button', { name: confirm }))
}

describe('campaigns', () => {
  it('creates the first campaign and opens it', async () => {
    const router = renderAt('/campanha')
    fireEvent.click(await screen.findByRole('link', { name: 'Nova campanha' }))
    fireEvent.change(await screen.findByRole('textbox', { name: 'Nome do grupo' }), { target: { value: 'Mesa de sexta' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar campanha' }))
    expect(await screen.findByRole('heading', { name: 'Mesa de sexta', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toMatch(/^\/campanha\/.+/)
    expect(screen.getByText('Nenhum mercenário, nenhum cenário vencido')).toBeInTheDocument()
    expect(await screen.findByText('1 para jogar · 0 vencidos')).toBeInTheDocument()
  })

  it('registers the group: each class goes to one person, and who has none stays out', async () => {
    const router = renderAt('/campanha/nova')
    const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
    const panel = () => within(screen.getByRole('dialog'))
    const type = (field: string, value: string) => fireEvent.change(panel().getByRole('textbox', { name: field }), { target: { value } })
    const pick = (name: string) => fireEvent.click(panel().getByRole('radio', { name }))
    const done = () => fireEvent.click(panel().getByRole('button', { name: 'Pronto' }))

    expect(await screen.findByText(/^Ninguém ainda\./)).toBeInTheDocument()
    press('Adicionar pessoa')
    expect(panel().getAllByRole('radio').map((r) => r.textContent).sort()).toEqual(['Bruto', 'Coração de Pedra', 'Engenhoqueiro', 'Ladra de Mentes', 'Malandra', 'Tecelã Arcana'])
    type('Quem joga', 'Ana Beatriz Vasconcelos Albuquerque')
    type('Nome do personagem', 'Bruna')
    pick('Bruto')
    done()
    expect(screen.getByRole('button', { name: /^Ana Beatriz Vasconcelos Albuquerque\s*Bruna, Bruto$/ })).toBeInTheDocument()

    press('Adicionar pessoa')
    type('Quem joga', 'Caio')
    expect(panel().getByRole('radio', { name: 'Bruto' })).toBeDisabled()
    done()
    press('Adicionar pessoa')
    type('Quem joga', 'Bia')
    pick('Engenhoqueiro')
    done()
    expect(screen.getByRole('status')).toHaveTextContent('Falta a classe de Caio.')

    // With Bia out of the group, the class is free again.
    press(/^Bia/)
    fireEvent.click(panel().getByRole('button', { name: 'Tirar do grupo' }))
    expect(screen.queryByRole('button', { name: /^Bia/ })).toBeNull()
    press(/^Caio/)
    pick('Engenhoqueiro')
    done()
    expect(screen.queryByRole('status')).toBeNull()

    press('Criar com 2 personagens')
    expect(await screen.findByRole('heading', { name: 'Nossa campanha', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toMatch(/^\/campanha\/(?!nova)/)
    const group = (await db.characters.toArray()).sort((a, b) => a.createdAt - b.createdAt)
    expect(group.map((c) => [c.player, c.name, c.classId])).toEqual([['Ana Beatriz Vasconcelos Albuquerque', 'Bruna', 'brute'], ['Caio', 'Engenhoqueiro', 'tinkerer']])
  })

  it('leaves out of the group whoever was not filled in, and stops at four', async () => {
    renderAt('/campanha/nova')
    const add = () => fireEvent.click(screen.getByRole('button', { name: 'Adicionar pessoa' }))
    await screen.findByText(/^Ninguém ainda\./)
    add()
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }))
    expect(screen.getByText(/^Ninguém ainda\./)).toBeInTheDocument()
    for (const name of ['Bruto', 'Malandra', 'Tecelã Arcana', 'Engenhoqueiro']) {
      add()
      fireEvent.click(screen.getByRole('radio', { name }))
      fireEvent.click(screen.getByRole('button', { name: 'Pronto' }))
    }
    expect(screen.getByRole('button', { name: /^Pessoa 4\s*Engenhoqueiro$/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Adicionar pessoa' })).toBeNull()
  })

  it('changes prosperity and reputation only after the pencil, saving each tap', async () => {
    renderAt('/campanha/nova')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar campanha' }))
    expect(await screen.findByText(/^Faltam 4 marcas para o nível 2\./)).toBeInTheDocument()
    const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
    expect(screen.queryByRole('slider')).toBeNull()
    expect(screen.queryAllByRole('button', { name: /^(Tirar|Dar) 1/ })).toEqual([])

    press('Mudar a prosperidade')
    expect(screen.getByRole('button', { name: 'Tirar 1 marca de prosperidade' })).toBeDisabled()
    // Two quick taps: each one counts from what is saved, not from what the screen still shows.
    press('Dar 1 marca de prosperidade')
    press('Dar 1 marca de prosperidade')
    expect(await screen.findByText(/^Faltam 2 marcas para o nível 2\./)).toBeInTheDocument()
    press('Tirar 1 marca de prosperidade')
    expect(await screen.findByText(/^Faltam 3 marcas para o nível 2\./)).toBeInTheDocument()
    press('Pronto')
    expect(screen.queryByRole('button', { name: 'Dar 1 marca de prosperidade' })).toBeNull()

    expect(screen.getByText('Com +3: itens 1 de ouro mais baratos')).toBeInTheDocument()
    press('Mudar a reputação')
    for (let i = 0; i < 3; i++) press('Dar 1 de reputação')
    expect(await screen.findByText('Itens 1 de ouro mais baratos')).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: /^Diferença no preço/ })).getByText('−1')).toHaveAttribute('aria-current', 'step')
    const [campaign] = await db.campaigns.toArray()
    expect(campaign).toMatchObject({ prosperityMarks: 1, reputation: 3 })
  })

  it('shows the marks of every prosperity level, up to the last one', () => {
    // First mark of each level and how many it asks for.
    const levels = [[0, 4], [4, 5], [9, 6], [15, 7], [22, 8], [30, 9], [39, 11], [50, 14]] as const
    const { rerender } = render(<Prosperity marks={0} onStep={() => {}} />)
    levels.forEach(([marks, slots], i) => {
      rerender(<Prosperity marks={marks} onStep={() => {}} />)
      expect(screen.getByRole('heading', { name: `Prosperidade ${i + 1}` })).toBeInTheDocument()
      expect(screen.getByText(`0 de ${slots} marcas`)).toBeInTheDocument()
    })
    fireEvent.click(screen.getByRole('button', { name: 'Mudar a prosperidade' }))
    expect(screen.getByText(/^Tirar mais uma marca volta ao nível 7\./)).toBeInTheDocument()
    rerender(<Prosperity marks={64} onStep={() => {}} />)
    expect(screen.getByText('Nível máximo')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dar 1 marca de prosperidade' })).toBeDisabled()
    rerender(<Prosperity marks={10} onStep={undefined} />)
    expect(screen.queryAllByRole('button')).toHaveLength(0)
  })

  it('checks a number before asking to reveal it', async () => {
    renderAt('/campanha/nova')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar campanha' }))
    fireEvent.click(await screen.findByRole('link', { name: 'Ver cenários' }))
    expect(await screen.findByText('Cenário inicial')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Liberar cenário pelo número' }))
    await typeOnPad('999', /Cenário 999/)
    expect(await screen.findByText('Não há cenário 999 no livro. Confira o número.')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Liberar cenário pelo número' }))
    await typeOnPad('1', /Cenário 1/)
    expect(await screen.findByText('O cenário 1 já está na lista.')).toBeInTheDocument()
    expect(await db.reveals.count()).toBe(0)
  })

  it('deletes a campaign only after confirming', async () => {
    const router = renderAt('/campanha/nova')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar campanha' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Mais da campanha' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apagar campanha' }))
    expect(await db.campaigns.count()).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/campanha'))
    expect(await db.campaigns.count()).toBe(0)
  })
})
