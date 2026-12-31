import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign, createCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import type { Discoveries } from '../../reveal/index.ts'

// Made-up quest 500 and classes: the gate runs on the fixture, not on the game data.
vi.mock('../../reveal/index.ts', async (original) => {
  const real = await original<typeof import('../../reveal/index.ts')>()
  const { fakeData } = await import('../../reveal/fixture.ts')
  const data = fakeData()
  data.classes[0]!.retireEvent = '98'
  return { ...real, openGate: async (d: Discoveries) => real.createGate(data, d) }
})

afterEach(async () => {
  await Promise.all([db.campaigns.clear(), db.reveals.clear(), db.characters.clear(), db.scenarioProgress.clear()])
})

const renderAt = (path: string) => render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />)

it('records on the sheet the quest of who came without one, and takes it back', async () => {
  const campaign = await createCampaign('Mesa')
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'starter', level: 1 })
  renderAt(`/personagens/${hero}`)
  const type = async (digits: string) => {
    fireEvent.click(await screen.findByRole('button', { name: 'Digitar o número da carta' }))
    for (const d of digits) fireEvent.click(screen.getByRole('button', { name: d }))
    fireEvent.click(screen.getByRole('button', { name: `Carta ${digits}` }))
  }
  await type('999')
  expect(await screen.findByText(/^Não há carta de missão pessoal 999/)).toBeInTheDocument()
  await type('500')
  expect(await screen.findByText('Missão pessoal: carta 500.')).toBeInTheDocument()
  expect((await db.characters.get(hero))?.personalQuest).toBe('500')
  // The text stays behind the hold.
  expect(document.body.textContent).not.toMatch(/Missão inventada/)
  fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
  expect(await screen.findByRole('button', { name: 'Digitar o número da carta' })).toBeInTheDocument()
  expect(await db.characters.get(hero)).not.toHaveProperty('personalQuest')
})

it('retires, opens the box and gives the next character of the same player one more perk', async () => {
  const campaign = await createCampaign('Mesa')
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'starter', level: 1, personalQuest: '500' })
  const { unmount } = renderAt(`/personagens/${hero}/aposentadoria`)
  fireEvent.click(await screen.findByRole('button', { name: 'Segure para aposentar Bruna' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Revelar' }))

  expect(await screen.findByRole('heading', { name: 'Bruna se aposentou' })).toBeInTheDocument()
  expect(screen.getByText('Ponham os eventos 98 da cidade e 98 da estrada nos baralhos e embaralhem.')).toBeInTheDocument()
  // Neither the quest nor what is in the box.
  expect(document.body.textContent).not.toMatch(/Missão inventada|Classe secreta/)
  fireEvent.click(screen.getByRole('link', { name: 'Ir para a caixa' }))
  expect(await screen.findByText('Bruna se aposentou.')).toBeInTheDocument()
  fireEvent.click(await screen.findByRole('button', { name: 'Segure para abrir a caixa' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Revelar' }))
  expect(await screen.findByRole('heading', { name: 'Classe secreta C' })).toBeInTheDocument()
  unmount()

  renderAt('/personagens/novo')
  fireEvent.click(await screen.findByRole('radio', { name: 'Classe secreta C' }))
  fireEvent.click(screen.getByRole('button', { name: /^Continuar com/ }))
  expect(screen.queryByRole('textbox', { name: 'Jogador' })).toBeNull()
  fireEvent.click(screen.getByRole('radio', { name: 'Ana' }))
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Seguir sem missão (baralho vazio)' }))
  fireEvent.click(screen.getByRole('button', { name: 'Criar Classe secreta C' }))
  expect(await screen.findByText(/^1 vantagem adicional, que muda/)).toBeInTheDocument()
})

it('can be taken back, and without a quest there is no retiring', async () => {
  const campaign = await createCampaign('Mesa')
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'starter', level: 1, personalQuest: '500' })
  const other = await createCharacter(campaign, { player: 'Bia', name: 'Outra', classId: 'starter', level: 1 })
  const { unmount } = renderAt(`/personagens/${hero}/aposentadoria`)
  fireEvent.click(await screen.findByRole('button', { name: 'Segure para aposentar Bruna' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Revelar' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Desfazer a aposentadoria' }))
  await waitFor(async () => expect((await db.characters.get(hero))?.status).toBe('active'))
  expect((await db.campaigns.get(campaign))?.prosperityMarks).toBe(0)
  unmount()
  renderAt(`/personagens/${other}/aposentadoria`)
  expect(await screen.findByRole('heading', { name: 'Outra', level: 1 })).toBeInTheDocument()
})
