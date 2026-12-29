import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { db } from '../db/database.ts'
import { startRun } from '../db/runs.ts'
import { createCombat } from '../rules/combat.ts'
import { readSettings } from '../db/settings.ts'
import { routes } from './routes.tsx'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(async () => {
  await db.settings.clear()
  await db.runs.clear()
  await db.runHistory.clear()
  delete document.documentElement.dataset.font
  delete document.documentElement.dataset.size
  delete document.documentElement.dataset.candle
})

describe('navigation', () => {
  it('opens on the campaign, with the four tabs at the bottom', async () => {
    const router = renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Campanhas' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/campanha')
    const nav = screen.getByRole('navigation', { name: 'Principal' })
    for (const tab of ['Campanha', 'Personagens', 'Combate', 'Regras']) {
      expect(nav).toHaveTextContent(tab)
    }
  })

  it('opens straight into combat while a fight is under way', async () => {
    await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [] }))
    const router = renderAt('/')
    await waitFor(() => expect(router.state.location.pathname).toBe('/combate'))
  })

  it('moves between tabs', async () => {
    renderAt('/campanha')
    fireEvent.click(await screen.findByRole('link', { name: 'Regras' }))
    expect(await screen.findByRole('heading', { name: 'Regras' })).toBeInTheDocument()
  })

  it('shows a way back on an unknown address', async () => {
    renderAt('/nada-aqui')
    expect(await screen.findByRole('link', { name: 'Ir para a campanha' })).toBeInTheDocument()
  })
})

describe('settings screen', () => {
  it('saves a choice and applies it to the page at once', async () => {
    renderAt('/configuracoes')
    fireEvent.click(await screen.findByRole('radio', { name: 'Fácil de ler' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Maior' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Azul' }))
    await waitFor(() => {
      expect(document.documentElement.dataset).toMatchObject({ font: 'legible', size: 'large', candle: 'blue' })
    })
    expect(await readSettings()).toMatchObject({ font: 'legible', textSize: 'large', candleColor: 'blue' })
    expect(screen.getByRole('radio', { name: 'Fácil de ler' })).toHaveAttribute('aria-checked', 'true')
  })

  it('turns the screen-on preference off', async () => {
    renderAt('/configuracoes')
    const toggle = await screen.findByRole('switch', { name: 'Tela sempre ligada no combate' })
    expect(toggle).toHaveAttribute('aria-checked', 'true')
    fireEvent.click(toggle)
    await waitFor(() => expect(toggle).toHaveAttribute('aria-checked', 'false'))
  })

  it('hides vibration where the device cannot vibrate', async () => {
    renderAt('/configuracoes')
    await screen.findByRole('heading', { name: 'Configurações' })
    const supported = typeof navigator.vibrate === 'function'
    expect(screen.queryByRole('switch', { name: 'Vibrar ao mudar a vida' }) !== null).toBe(supported)
  })
})

describe('about screen', () => {
  it('states it is an unofficial fan project and links to the source code', async () => {
    renderAt('/sobre')
    expect(await screen.findByText(/Projeto de fã, pessoal, não oficial e sem fins lucrativos/)).toBeInTheDocument()
    expect(screen.getByText(/pertencem à/)).toHaveTextContent('Cephalofair Games, com todos os direitos reservados')
    expect(screen.getByRole('link', { name: 'Código-fonte no GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/LydiaGarcia03/candlehaven',
    )
  })
})
