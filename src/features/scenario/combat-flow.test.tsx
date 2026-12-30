import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { db } from '../../db/database.ts'
import { currentRun } from '../../db/runs.ts'

/** Uses only starting content: scenario 1 and a starting class. */
function renderCombat() {
  const router = createMemoryRouter(routes, { initialEntries: ['/combate/avulso'] })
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

describe('an attack in "com cálculo"', () => {
  it('works out base, card and shield, and applies the damage', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Com cálculo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))

    fireEvent.click(await screen.findByRole('button', { name: /Carta da iniciativa/ }))
    await typeOnPad('10', /Iniciativa 10/)
    await typeOnPad('20', /Iniciativa 20/)
    fireEvent.click(screen.getAllByRole('button', { name: /^Iniciativa de .+: –$/ })[0]!)
    await typeOnPad('50', /Iniciativa 50/)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar rodada' }))

    // From the menu of whoever is hit: the app knows whose turn it is.
    fireEvent.click((await screen.findAllByRole('button', { name: /^Mais de Elite / }))[0]!)
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Calcular ataque' }))
    const sheet = await screen.findByRole('dialog', { name: /^Ataque em Guarda Bandido, elite/ })
    expect(within(sheet).getByText('Quem ataca: Bruto')).toBeInTheDocument()
    for (let i = 0; i < 3; i++) fireEvent.click(within(sheet).getByRole('button', { name: 'Aumentar ataque' }))
    fireEvent.click(within(sheet).getByRole('button', { name: '+1' }))

    // Elite with Escudo 1: 3 base + 1 card − 1 shield.
    const elite = (await currentRun())?.state.figures.find((f) => f.kind === 'monster' && f.rank === 'elite')
    fireEvent.click(within(sheet).getByRole('button', { name: 'Aplicar 3 de dano' }))
    await waitFor(async () => {
      const after = (await currentRun())?.state.figures.find((f) => f.key === elite?.key)
      expect(after?.hp).toBe((elite?.hp ?? 0) - 3)
    })
    expect(screen.queryByRole('dialog')).toBeNull()

    // The pencil by the name changes the standee's number; the one that had it takes the other.
    const numbers = async () => (await currentRun())!.state.figures.flatMap((f) => (f.kind === 'monster' ? [`${f.rank} ${f.standee}`] : [])).sort()
    const [before] = [await numbers()]
    fireEvent.click(screen.getAllByRole('button', { name: /^Mais de Elite / })[0]!)
    fireEvent.click(await screen.findByRole('button', { name: 'Trocar o número da miniatura' }))
    const pad = await screen.findByRole('dialog', { name: 'Número da miniatura' })
    fireEvent.click(within(pad).getByRole('button', { name: '9' }))
    fireEvent.click(within(pad).getByRole('button', { name: 'Miniatura 9' }))
    await waitFor(async () => expect(await numbers()).toContain('elite 9'))
    expect(await numbers()).toHaveLength(before!.length)

    // A second target of the same attack: its value is already there.
    fireEvent.click(screen.getAllByRole('button', { name: /^Mais de Normal / })[0]!)
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Calcular ataque' }))
    const again = await screen.findByRole('dialog', { name: /^Ataque em Guarda Bandido, normal/ })
    fireEvent.click(within(again).getByRole('button', { name: '+0' }))
    expect(within(again).getByRole('button', { name: 'Aplicar 3 de dano' })).toBeEnabled()
    fireEvent.click(within(again).getAllByRole('button', { name: 'Fechar' }).at(-1)!)

    // The monsters' turn: from the hero's menu, with the attack of the one chosen.
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar turno de Bruto' }))
    await screen.findByRole('button', { name: 'Encerrar rodada' })
    fireEvent.click(screen.getByRole('button', { name: /^Bruto/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Bruto' })).getByRole('button', { name: 'Calcular ataque' }))
    const onHero = await screen.findByRole('dialog', { name: 'Ataque em Bruto' })
    const pick = within(within(onHero).getByRole('group', { name: 'Quem ataca' })).getAllByRole('button')
    fireEvent.click(pick.at(-1)!)
    expect(pick.at(-1)).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(onHero).getByRole('button', { name: '+0' }))
    expect(within(onHero).getByRole('button', { name: /^Aplicar [1-9] de dano/ })).toBeEnabled()
  })
})

describe('a fight in "só marcação"', () => {
  it('starts scenario 1, asks initiatives, plays a turn and undoes it', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Tecelã Arcana' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))

    // The first room is open: its monsters wait for their initiative.
    expect(await screen.findByRole('heading', { name: 'Rodada 1' })).toBeInTheDocument()
    const run = await currentRun()
    expect(run?.state.openedRooms.length).toBe(1)
    expect(run?.state.figures.filter((f) => f.kind === 'monster').length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Faltam 3 iniciativas/ })).toBeDisabled()

    fireEvent.click(screen.getAllByRole('button', { name: /Carta da iniciativa/ })[0]!)
    await typeOnPad('18', /Iniciativa 18/)
    await typeOnPad('40', /Iniciativa 40/)
    fireEvent.click(screen.getByRole('button', { name: 'Descanso longo de Tecelã Arcana' }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Iniciativa de .+: –$/ })[0]!)
    await typeOnPad('30', /Iniciativa 30/)

    fireEvent.click(await screen.findByRole('button', { name: 'Começar rodada' }))
    expect(await screen.findByRole('button', { name: 'Encerrar turno de Bruto' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' }))
    await waitFor(async () => expect((await currentRun())?.state.figures[0]?.hp).toBe(9))
    // The button turns on once the step is saved and the screen has caught up.
    const undoButton = screen.getByRole('button', { name: 'Desfazer' })
    await waitFor(() => expect(undoButton).toBeEnabled())
    fireEvent.click(undoButton)
    await waitFor(async () => expect((await currentRun())?.state.figures[0]?.hp).toBe(10))

    // Three quick taps on a monster, one step back; at 0 it stays until the turn ends.
    const foe = () => screen.getAllByRole('button', { name: /^Tirar 1 de vida de Normal / })[0]!
    const guard = async () => (await currentRun())?.state.figures.find((f) => f.kind === 'monster' && f.rank === 'normal')
    const full = (await guard())!.hp
    for (let n = 1; n <= 3; n++) {
      fireEvent.click(foe())
      await waitFor(async () => expect((await guard())?.hp).toBe(full - n))
    }
    await waitFor(() => expect(undoButton).toBeEnabled())
    fireEvent.click(undoButton)
    await waitFor(async () => expect((await guard())?.hp).toBe(full))
    expect(await screen.findAllByText(/Desfeito: .*−3 de vida/)).not.toHaveLength(0)

    // The sheet over the fight: sheet, starting cards, one card, and the way back.
    fireEvent.click(screen.getByRole('button', { name: 'Ficha de Bruto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Bruto' })
    fireEvent.click(within(sheet).getByRole('button', { name: /^Cartas iniciais/ }))
    const list = await screen.findByRole('list', { name: 'Cartas da mão' })
    const row = within(list).getAllByRole('button')[0]!
    fireEvent.click(row)
    const dialog = screen.getByRole('dialog', { name: 'Cartas iniciais' })
    expect(within(dialog).getAllByRole('article').length).toBeGreaterThan(9)
    const jumps = within(dialog).getByRole('group', { name: 'Ir para a carta' })
    expect(within(jumps).getAllByRole('button')[0]).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cartas iniciais' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Ficha de Bruto' }))
    fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Fechar' }).at(-1)!)
    expect(screen.queryByRole('dialog')).toBeNull()

    // A condition shows as a symbol with its name, and tapping it explains it.
    fireEvent.click(screen.getByRole('button', { name: 'Mais de Bruto' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Bruto' })).getByRole('button', { name: 'Confundir' }))
    await waitFor(async () => expect((await currentRun())?.state.figures[0]?.conditions).toHaveLength(1))
    fireEvent.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Fechar' }).at(-1)!)
    fireEvent.click(await screen.findByRole('button', { name: 'Confundir' }))
    expect(await screen.findByRole('dialog', { name: 'Confundir: Bruto' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Remover Confundir' }))

    fireEvent.click(screen.getByRole('button', { name: 'Encerrar turno de Bruto' }))
    expect(await screen.findByRole('button', { name: 'Encerrar turno de Guarda Bandido' })).toBeInTheDocument()
    // Bruto's turn is over: one line, health still one tap away.
    expect(screen.getByRole('button', { name: 'Tirar 1 de vida de Bruto' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mais de Bruto' })).toBeNull()
  })
})
