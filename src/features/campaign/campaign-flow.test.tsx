import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { db } from '../../db/database.ts'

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
    fireEvent.change(await screen.findByRole('textbox', { name: 'Nome da campanha' }), { target: { value: 'Mesa de sexta' } })
    fireEvent.click(screen.getByRole('button', { name: 'Criar campanha' }))
    expect(await screen.findByRole('heading', { name: 'Mesa de sexta', level: 1 })).toBeInTheDocument()
    expect(router.state.location.pathname).toMatch(/^\/campanha\/.+/)
    expect(screen.getByText('Nenhum mercenário, nenhum cenário vencido')).toBeInTheDocument()
    expect(await screen.findByText('1 para jogar · 0 vencidos')).toBeInTheDocument()
  })

  it('lights prosperity candles and moves the reputation, saving each tap', async () => {
    renderAt('/campanha')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar campanha' }))
    expect(await screen.findByText('Faltam 4 marcas para o nível 2')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar 2' }))
    expect(await screen.findByText('Faltam 2 marcas para o nível 2')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Apagar a marca 2' }))
    expect(await screen.findByText('Faltam 3 marcas para o nível 2')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('slider', { name: 'Reputação' }), { target: { value: '7' } })
    expect(await screen.findByText('Itens 2 de ouro mais baratos')).toBeInTheDocument()
    const [campaign] = await db.campaigns.toArray()
    expect(campaign).toMatchObject({ prosperityMarks: 1, reputation: 7 })
  })

  it('checks a number before asking to reveal it', async () => {
    renderAt('/campanha')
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
    const router = renderAt('/campanha')
    fireEvent.click(await screen.findByRole('button', { name: 'Criar campanha' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Mais da campanha' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apagar campanha' }))
    expect(await db.campaigns.count()).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/campanha'))
    expect(await db.campaigns.count()).toBe(0)
  })
})
