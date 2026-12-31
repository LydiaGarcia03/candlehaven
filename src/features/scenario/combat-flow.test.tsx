import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { db } from '../../db/database.ts'
import { act, currentRun } from '../../db/runs.ts'
import { damage, monsters, openRoom, type CombatState } from '../../rules/combat.ts'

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

describe('the goal of the scenario', () => {
  it('comes from the scenario book, and the table can change it and go back', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Rodada 1/ }))
    const sheet = await screen.findByRole('dialog', { name: /^1\. / })
    expect(within(sheet).getByText('Matem todos os inimigos')).toBeInTheDocument()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Modificar' }))
    const field = within(sheet).getByRole('textbox', { name: 'Objetivo' })
    expect(field).toHaveValue('Matem todos os inimigos')
    fireEvent.change(field, { target: { value: 'Combinado da mesa' } })
    // On a phone the button may not take the focus from the field: both ways save, once.
    fireEvent.blur(field)
    fireEvent.click(within(sheet).getByRole('button', { name: 'Pronto' }))
    expect(await within(sheet).findByText('Combinado da mesa')).toBeInTheDocument()
    expect(within(sheet).getByText('Vocês mudaram. No livro: Matem todos os inimigos.')).toBeInTheDocument()
    expect(await db.runHistory.count()).toBe(1)

    fireEvent.click(within(sheet).getByRole('button', { name: 'Voltar ao do livro' }))
    await waitFor(async () => expect((await currentRun())?.state.objectiveNote).toBe(''))
    expect(await within(sheet).findByText('Matem todos os inimigos')).toBeInTheDocument()
  })
})

describe('the rooms of the scenario', () => {
  it('open in order, say what to open first and lead to the chest once its room is open', async () => {
    const router = renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))
    fireEvent.click(await screen.findByRole('button', { name: /^Rodada 1/ }))
    const sheet = await screen.findByRole('dialog', { name: /^1\. / })
    const room = (n: number) => within(within(sheet).getByRole('region', { name: `Sala ${n}` }))

    expect(room(1).getByRole('img', { name: 'Aberta' })).toBeInTheDocument()
    expect(room(3).getByText('Abram a sala 2 primeiro')).toBeInTheDocument()
    expect(room(3).queryByRole('button')).toBeNull()
    // The chest is told apart from afar, but opens only from its own room.
    expect(room(3).getByText('7')).toBeInTheDocument()
    expect(room(3).getByText('fechado')).toBeInTheDocument()
    expect(room(3).queryByRole('link')).toBeNull()

    fireEvent.click(room(2).getByRole('button', { name: /^Abrimos a porta da sala 2/ }))
    fireEvent.click(await room(3).findByRole('button', { name: /^Abrimos a porta da sala 3/ }))
    fireEvent.click(await room(3).findByRole('link', { name: 'Abrir o baú 7' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/combate/bau/7'))
    expect(await screen.findByRole('heading', { name: 'Baú 7' })).toBeInTheDocument()
    expect((await currentRun())?.state.openedRooms).toEqual(['1:1', '1:2', '1:3'])
  })
})

describe('a new hero above level 1', () => {
  it('sees the cards and the perks its level allows', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar nível' }))
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar nível' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))
    fireEvent.click(await screen.findByRole('button', { name: /Carta da iniciativa/ }))
    await typeOnPad('10', /Iniciativa 10/)
    await typeOnPad('20', /Iniciativa 20/)
    fireEvent.click(screen.getAllByRole('button', { name: /^Iniciativa de .+: –$/ })[0]!)
    await typeOnPad('50', /Iniciativa 50/)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar rodada' }))

    fireEvent.click((await screen.findAllByRole('button', { name: 'Ficha de Bruto' }))[0]!)
    const sheet = await screen.findByRole('dialog', { name: 'Bruto' })
    expect(within(sheet).getByText(/^2 à escolha, uma por nível acima do 1/)).toBeInTheDocument()
    fireEvent.click(within(sheet).getByRole('button', { name: /^Cartas da classe/ }))
    const levels = within(await screen.findByRole('dialog')).getAllByRole('region').map((r) => r.getAttribute('aria-label'))
    expect(levels).toEqual(['Nível 2', 'Nível 3'])
  })
})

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
    const menu = await screen.findByRole('dialog')
    // Stats: a symbol and a number each, always with the name.
    const marks = within(within(menu).getByRole('list', { name: 'Atributos' })).getAllByRole('listitem').map((t) => t.textContent)
    expect(marks).toEqual([expect.stringMatching(/^Movimento \d+$/), expect.stringMatching(/^Ataque \d+$/), 'Escudo 1'])
    expect(menu).toHaveAccessibleName(/^Guarda Bandido Elite \d+$/)
    fireEvent.click(within(menu).getByRole('button', { name: 'Calcular ataque' }))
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

describe('the last hero falls', () => {
  it('passing the turn ends the scenario in defeat, and it can be taken back', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))
    fireEvent.click(await screen.findByRole('button', { name: /Carta da iniciativa/ }))
    await typeOnPad('10', /Iniciativa 10/)
    await typeOnPad('20', /Iniciativa 20/)
    fireEvent.click(screen.getAllByRole('button', { name: /^Iniciativa de .+: –$/ })[0]!)
    await typeOnPad('50', /Iniciativa 50/)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar rodada' }))

    await screen.findByRole('button', { name: 'Encerrar turno de Bruto' })
    const run = await currentRun()
    await act(run!.id, 'Bruto cai', (s) => damage(s, 'hero-1', 99))
    // The button says what it does.
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar com derrota' }))
    expect(await screen.findByRole('heading', { name: 'Derrota' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Desfazer o encerramento' }))
    // Exhausted, he leaves the order; the fight still ends the same way.
    fireEvent.click(await screen.findByRole('button', { name: 'Exausto' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Exausto' })).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar com derrota' }))
    expect(await screen.findByRole('heading', { name: 'Derrota' })).toBeInTheDocument()
  })
})

describe('the last enemy falls', () => {
  const clear = (state: CombatState) => monsters(state).reduce((s, m) => damage(s, m.key, 99), state)

  it('reminds of the closed rooms, then the last turn of the round ends in victory', async () => {
    renderCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Bruto' }))
    fireEvent.click(screen.getByRole('button', { name: 'Tecelã Arcana' }))
    fireEvent.click(screen.getByRole('button', { name: 'Começar combate avulso' }))
    fireEvent.click((await screen.findAllByRole('button', { name: /Carta da iniciativa/ }))[0]!)
    await typeOnPad('10', /Iniciativa 10/)
    await typeOnPad('20', /Iniciativa 20/)
    fireEvent.click(screen.getByRole('button', { name: 'Descanso longo de Tecelã Arcana' }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Iniciativa de .+: –$/ })[0]!)
    await typeOnPad('50', /Iniciativa 50/)
    fireEvent.click(await screen.findByRole('button', { name: 'Começar rodada' }))
    await screen.findByRole('button', { name: 'Encerrar turno de Bruto' })
    expect(screen.queryByText(/Sem inimigos|Objetivo cumprido/)).toBeNull()

    const run = await currentRun()
    await act(run!.id, 'Monstros caem', clear)
    expect(await screen.findByText('Sem inimigos, mas ainda há salas fechadas.')).toBeInTheDocument()

    await act(run!.id, 'Salas', (s) => openRoom(openRoom(s, '1:2', []), '1:3', []))
    expect(await screen.findByText('Objetivo cumprido: joguem o resto da rodada.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar turno de Bruto' }))
    expect(await screen.findByText('Objetivo cumprido: este é o último turno.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Encerrar com vitória' }))
    expect(await screen.findByRole('heading', { name: 'Vitória' })).toBeInTheDocument()

    // A monster summoned by another is only on the table: the round ends and the fight goes on.
    fireEvent.click(screen.getByRole('button', { name: 'Desfazer o encerramento' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Ainda há monstro: encerrar só a rodada' }))
    expect(await screen.findByRole('heading', { name: 'Rodada 2' })).toBeInTheDocument()
    // Every room is open: there is no door to suggest.
    expect(screen.getByText('Nenhum monstro em jogo.')).toBeInTheDocument()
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
    const heroMenu = await screen.findByRole('dialog', { name: 'Bruto' })
    expect(within(heroMenu).queryByRole('button', { name: 'Ficha de Bruto' })).toBeNull()
    fireEvent.click(within(heroMenu).getByRole('button', { name: 'Confundir' }))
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
    // Nor is the button of the sheet on the board: the menu has it.
    fireEvent.click(screen.getByRole('button', { name: /^Bruto/ }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Bruto' })).getByRole('button', { name: 'Ficha de Bruto' }))
    expect(within(await screen.findByRole('dialog', { name: 'Bruto' })).getByRole('button', { name: /^Cartas iniciais/ })).toBeInTheDocument()
  })
})
