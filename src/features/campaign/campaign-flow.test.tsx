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
    const person = (n: number) => within(screen.getByRole('group', { name: `Pessoa ${n}` }))
    const type = (n: number, field: string, value: string) => fireEvent.change(person(n).getByRole('textbox', { name: field }), { target: { value } })
    const pick = (n: number, value: string) => fireEvent.change(person(n).getByRole('combobox', { name: 'Classe' }), { target: { value } })
    const offered = (n: number) => person(n).getAllByRole('option').map((o) => (o as HTMLOptionElement).value)

    fireEvent.click(await screen.findByRole('radio', { name: '3' }))
    expect(offered(1).sort()).toEqual(['', 'brute', 'cragheart', 'mindthief', 'scoundrel', 'spellweaver', 'tinkerer'])
    type(1, 'Quem joga', 'Ana')
    type(1, 'Personagem', 'Bruna')
    pick(1, 'brute')
    type(2, 'Quem joga', 'Caio')
    expect(offered(2)).not.toContain('brute')
    type(3, 'Quem joga', 'Bia')
    pick(3, 'tinkerer')
    expect(screen.getByRole('status')).toHaveTextContent('Falta a classe de Caio.')

    // With Bia out of the table, her class is free; back in, she has to choose again.
    fireEvent.click(screen.getByRole('radio', { name: '2' }))
    pick(2, 'tinkerer')
    expect(screen.queryByRole('status')).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: '3' }))
    expect(person(3).getByRole('combobox', { name: 'Classe' })).toHaveValue('')
    expect(screen.getByRole('status')).toHaveTextContent('Falta a classe de Bia.')

    fireEvent.click(screen.getByRole('button', { name: 'Criar com 2 personagens' }))
    expect(await screen.findByRole('heading', { name: 'Nossa campanha', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toMatch(/^\/campanha\/(?!nova)/)
    const group = (await db.characters.toArray()).sort((a, b) => a.createdAt - b.createdAt)
    expect(group.map((c) => [c.player, c.name, c.classId])).toEqual([['Ana', 'Bruna', 'brute'], ['Caio', 'Engenhoqueiro', 'tinkerer']])
  })

  it('lights prosperity candles and moves the reputation, saving each tap', async () => {
    renderAt('/campanha/nova')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar campanha' }))
    expect(await screen.findByText(/^Faltam 4 marcas para o nível 2\./)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar 2' }))
    expect(await screen.findByText(/^Faltam 2 marcas para o nível 2\./)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar a marca 2' }))
    expect(await screen.findByText(/^Faltam 3 marcas para o nível 2\./)).toBeInTheDocument()

    fireEvent.change(screen.getByRole('slider', { name: 'Reputação' }), { target: { value: '7' } })
    expect(await screen.findByText('Itens 2 de ouro mais baratos')).toBeInTheDocument()
    const [campaign] = await db.campaigns.toArray()
    expect(campaign).toMatchObject({ prosperityMarks: 1, reputation: 7 })
  })

  it('shows the marks of every prosperity level in even rows, up to the last one', () => {
    // First mark of each level, how many it asks for and how many candles fit side by side.
    const levels = [[0, 4, 4], [4, 5, 5], [9, 6, 6], [15, 7, 4], [22, 8, 4], [30, 9, 5], [39, 11, 6], [50, 14, 5]] as const
    const { rerender } = render(<Prosperity marks={0} onChange={() => {}} />)
    levels.forEach(([marks, slots, columns], i) => {
      rerender(<Prosperity marks={marks} onChange={() => {}} />)
      expect(screen.getByRole('heading', { name: `Prosperidade ${i + 1}` })).toBeInTheDocument()
      const group = screen.getByRole('group', { name: `Marcas de prosperidade: 0 de ${slots}` })
      expect(within(group).getAllByRole('button')).toHaveLength(slots)
      expect(group).toHaveStyle({ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` })
    })
    rerender(<Prosperity marks={64} onChange={() => {}} />)
    expect(screen.getByText('Nível máximo')).toBeInTheDocument()
    expect(screen.queryByRole('group')).toBeNull()
    rerender(<Prosperity marks={10} onChange={undefined} />)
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
