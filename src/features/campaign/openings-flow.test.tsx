import { fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign, updateCampaign } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import type { Discoveries } from '../../reveal/index.ts'

// Made-up classes behind the symbols: the gate runs on the fixture, not on the game data.
vi.mock('../../reveal/index.ts', async (original) => {
  const real = await original<typeof import('../../reveal/index.ts')>()
  const { fakeData } = await import('../../reveal/fixture.ts')
  const data = fakeData()
  data.classes.push({ ...data.classes[1]!, name: 'sun', unlockEvent: '99' })
  data.labels['data.character.gh.sun'] = 'Classe inventada do sol'
  return { ...real, openGate: async (d: Discoveries) => real.createGate(data, d) }
})

afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear()])
})

const renderAt = (path: string) => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)

async function hold(name: string) {
  fireEvent.click(await screen.findByRole('button', { name }))
  fireEvent.click(await screen.findByRole('button', { name: 'Revelar' }))
}

it('a box appears when the reputation gets there, opens with a hold and can be taken back', async () => {
  const campaign = await createCampaign('Mesa')
  const { unmount } = renderAt(`/campanha/${campaign}/caixas/reputation-plus-10`)
  // Not yet: the address says nothing and goes back to the list.
  expect(await screen.findByText(/Nada para abrir agora/)).toBeInTheDocument()
  unmount()

  await updateCampaign(campaign, () => ({ reputation: 10 }))
  renderAt(`/campanha/${campaign}`)
  expect(await screen.findByText('1 para abrir')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('link', { name: /Caixas e envelopes/ }))
  fireEvent.click(await screen.findByRole('link', { name: /Caixa: Sol/ }))
  expect(await screen.findByText('A reputação chegou a +10.')).toBeInTheDocument()
  expect(document.body.textContent).not.toContain('Classe inventada')
  await hold('Segure para abrir a caixa')
  expect(await screen.findByRole('heading', { name: 'Classe inventada do sol' })).toBeInTheDocument()
  expect(screen.getByText('Ponham os eventos 99 da cidade e 99 da estrada nos baralhos e embaralhem.')).toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: 'Desfazer: ainda não abrimos' }))
  expect(await screen.findByRole('link', { name: /Caixa: Sol/ })).toBeInTheDocument()
  expect(await db.reveals.count()).toBe(0)
})

it('a box opened by hand makes the same one, later, give something else', async () => {
  const campaign = await createCampaign('Mesa')
  const { unmount } = renderAt(`/campanha/${campaign}/caixas`)
  fireEvent.click(await screen.findByRole('button', { name: 'Abrimos outra caixa' }))
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sol' }))
  await hold('Segure para abrir a caixa')
  expect(await screen.findByRole('heading', { name: 'Classe inventada do sol' })).toBeInTheDocument()
  unmount()

  await updateCampaign(campaign, () => ({ reputation: 10 }))
  renderAt(`/campanha/${campaign}/caixas/reputation-plus-10`)
  expect(await screen.findByText(/^Já estava aberto\. No lugar/)).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: 'Já fizemos' }))
  expect(await screen.findByRole('link', { name: 'Ir para a campanha' })).toBeInTheDocument()
  expect(await db.reveals.count()).toBe(1)
})
