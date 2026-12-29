import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const search = async (value: string) => fireEvent.change(await screen.findByRole('searchbox', { name: 'Buscar' }), { target: { value } })

describe('rules lookup', () => {
  it('goes from the topics to a rule, to a related one, and back step by step', async () => {
    renderAt('/regras')
    fireEvent.click(await screen.findByRole('button', { name: /^Condições/ }))
    expect(await screen.findByRole('heading', { name: 'Condições', level: 1 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Veneno/ }))
    expect(await screen.findByRole('heading', { name: 'Veneno', level: 1 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Curar' }))
    expect(await screen.findByRole('heading', { name: 'Curar', level: 1 })).toBeInTheDocument()

    // Curar also has Veneno under "Veja também": the way back is the first one.
    fireEvent.click(screen.getAllByRole('button', { name: 'Veneno' })[0]!)
    expect(await screen.findByRole('heading', { name: 'Veneno', level: 1 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Condições' }))
    expect(await screen.findByRole('list', { name: 'Condições' })).toBeInTheDocument()
  })

  it('keeps the search when coming back from a rule', async () => {
    renderAt('/regras')
    await search('desarme')
    const results = await screen.findByRole('list', { name: 'Regras encontradas' })
    fireEvent.click(within(results).getByRole('button', { name: /^Desarmar.*Também: desarme/ }))
    expect(await screen.findByRole('heading', { name: 'Desarmar', level: 1 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Busca' }))
    expect(await screen.findByRole('searchbox', { name: 'Buscar' })).toHaveValue('desarme')
    expect(screen.getByRole('list', { name: 'Regras encontradas' })).toBeInTheDocument()
  })

  it('offers the topics when nothing matches', async () => {
    renderAt('/regras')
    await search('teleporte')
    expect(await screen.findByText('Nenhuma regra com “teleporte”.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Monstros' }))
    expect(await screen.findByRole('heading', { name: 'Monstros', level: 1 })).toBeInTheDocument()
  })

  it('shows the numbers of the level table', async () => {
    renderAt('/regras/scenario-level')
    const table = await screen.findByRole('table', { name: 'Nível do cenário' })
    // docs/regras.md: level 3 is 3 gold a coin, 5 trap damage, 10 XP.
    expect(within(table).getByRole('row', { name: '3 3 5 10' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Saque e fim do cenário' })).toBeInTheDocument()
  })

  it('shows the price steps and the XP and prosperity totals', async () => {
    renderAt('/regras/reputation')
    expect(await screen.findByRole('row', { name: '3 a 6 −1 +1' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: '19 a 20 −5 +5' })).toBeInTheDocument()
  })

  it('has a way back from an unknown rule', async () => {
    renderAt('/regras/nada')
    expect(await screen.findByRole('heading', { name: 'Regra não encontrada' })).toBeInTheDocument()
  })
})
