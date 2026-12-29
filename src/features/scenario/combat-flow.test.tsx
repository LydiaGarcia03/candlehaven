import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { db } from '../../db/database.ts'
import { currentRun } from '../../db/runs.ts'

/** Uses only starting content: scenario 1 and a starting class. */
function renderCombat() {
  const router = createMemoryRouter(routes, { initialEntries: ['/combate'] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(async () => {
  await db.runs.clear()
  await db.runHistory.clear()
})

async function typeOnPad(digits: string, confirm: RegExp) {
  const pad = await screen.findByRole('dialog')
  for (const d of digits) fireEvent.click(within(pad).getByRole('button', { name: d }))
  fireEvent.click(within(pad).getByRole('button', { name: confirm }))
}

describe('a fight in "só marcação"', () => {
  it('starts scenario 1, asks initiatives, plays a turn and undoes it', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tece-Mágicas' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate' }))

    // The first room is open: its monsters wait for their initiative.
    expect(await screen.findByRole('heading', { name: 'Rodada 1' })).toBeInTheDocument()
    const run = await currentRun()
    expect(run?.state.openedRooms.length).toBe(1)
    expect(run?.state.figures.filter((f) => f.kind === 'monster').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Faltam 3 iniciativas/ })).toBeDisabled()

    fireEvent.click(screen.getAllByRole('button', { name: /Carta da iniciativa/ })[0]!)
    await typeOnPad('18', /Iniciativa 18/)
    await typeOnPad('40', /Iniciativa 40/)
    fireEvent.click(screen.getAllByRole('button', { name: 'Descanso longo' })[1]!)
    fireEvent.click(screen.getAllByRole('button', { name: /Iniciativa: –/ })[0]!)
    await typeOnPad('30', /Iniciativa 30/)

    fireEvent.click(await screen.findByRole('button', { name: 'Começar rodada' }))
    expect(await screen.findByRole('button', { name: 'Encerrar turno de Bruto' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' }))
    await waitFor(async () => expect((await currentRun())?.state.figures[0]?.hp).toBe(9))
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer' }))
    await waitFor(async () => expect((await currentRun())?.state.figures[0]?.hp).toBe(10))

    fireEvent.click(screen.getByRole('button', { name: 'Encerrar turno de Bruto' }))
    expect(await screen.findByRole('button', { name: 'Encerrar turno de Bandido Guardião' })).toBeInTheDocument()
  })
})
