import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign, createCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { currentRun, startRun } from '../../db/runs.ts'
import { startShare } from '../../db/sync-store.ts'
import { openGate, type Gate } from '../../reveal/index.ts'
import { addMonsters, createCombat, endScenario, setCondition, setHeroInitiative, setMonsterInitiative, startTurns, type CombatState } from '../../rules/combat.ts'
import { Sheet } from '../../ui/Sheet.tsx'
import { fightNote, fightRules } from './fight-rules.ts'

vi.mock('../../sync/client.ts', async (original) => ({
  ...(await original<object>()),
  startSync: () => () => undefined,
  watchMembers: () => () => undefined,
}))

afterEach(async () => {
  cleanup()
  await Promise.all(db.tables.map((t) => t.clear()))
})

/** Starting content only: scenario 1, two starting classes and the monster of its first room. */
function choosing(solo = false): CombatState {
  const hero = (classId: string, name: string) => ({ classId, name, level: 1, maxHp: 10 })
  const start = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo, heroes: [hero('brute', 'Bruto'), hero('spellweaver', 'Tecelã Arcana')] })
  let state = addMonsters(start, [{ monsterId: 'bandit-guard', rank: 'normal', adjustment: '', maxHp: 5, standees: 6 }])
  state = setMonsterInitiative(setHeroInitiative(state, 'hero-1', { initiative: 18 }), 'bandit-guard', 30)
  state = setHeroInitiative(state, 'hero-2', 'longRest')
  const guard = state.figures.find((f) => f.kind === 'monster')!.key
  return setCondition(setCondition(state, 'hero-1', 'poison', true), guard, 'poison', true)
}
const fight = () => startTurns(choosing())

const dialog = () => screen.findByRole('dialog')
const tap = (within_: HTMLElement, name: string | RegExp) => fireEvent.click(within(within_).getByRole('button', { name }))

function openCombat() {
  const router = createMemoryRouter(routes, { initialEntries: ['/combate'] })
  render(<RouterProvider router={router} />)
  return router
}

describe('what applies in the fight now', () => {
  let gate: Gate
  beforeAll(async () => {
    gate = await openGate({ reveals: [], completedScenarios: [], prosperity: 1 })
  })

  it('lists the conditions with who has them, the trap damage and the long rest', () => {
    expect(fightRules(fight(), gate)).toEqual([
      { ruleId: 'poison', line: 'Bruto e Guarda Bandido 1' },
      { ruleId: 'traps', line: '3 de dano neste cenário' },
      { ruleId: 'long-rest', line: 'Tecelã Arcana, nesta rodada' },
    ])
  })

  it('does not tell whoever follows about a rest before the round starts', () => {
    const ids = (following: boolean) => fightRules(choosing(), gate, following).map((r) => r.ruleId)
    expect(ids(false)).toContain('long-rest')
    expect(ids(true)).not.toContain('long-rest')
  })

  it('counts the +1 of playing solo only where it applies, and says nothing after the end', () => {
    expect(fightNote('traps', choosing(true), gate)).toBe('4 de dano neste cenário')
    expect(fightNote('scenario-level', choosing(true), gate)).toContain('nível 1;')
    expect(fightNote('coins', choosing(true), gate)).toContain('2 de ouro')
    expect(fightNote('shop', fight(), gate)).toBeUndefined()
    expect(fightRules(endScenario(fight(), 'victory'), gate)).toEqual([])
  })
})

describe('the rules over the fight', () => {
  it('opens on what applies now, goes back step by step and leaves the fight as it was', async () => {
    await startRun(fight())
    const before = (await currentRun())!.state
    const router = openCombat()
    fireEvent.click(await screen.findByRole('button', { name: 'Regras' }))
    const panel = await dialog()
    expect(within(within(panel).getByRole('list', { name: 'Agora neste combate' })).getAllByRole('button')).toHaveLength(3)

    tap(panel, /^Veneno/)
    expect(within(panel).getByText('Agora com esta condição: Bruto e Guarda Bandido 1.')).toBeInTheDocument()
    tap(panel, 'Curar')
    expect(within(panel).getByRole('heading', { name: 'Curar' })).toBeInTheDocument()
    // Curar also has Veneno under "Veja também": the way back is the first one.
    fireEvent.click(within(panel).getAllByRole('button', { name: 'Veneno' })[0]!)
    tap(panel, 'Regras')

    fireEvent.change(within(panel).getByRole('searchbox'), { target: { value: 'nivel do cenario' } })
    tap(panel, /^Nível do cenário/)
    expect(within(panel).getByRole('row', { current: true })).toHaveTextContent('1236')
    tap(panel, 'Busca')
    expect(within(panel).getByRole('searchbox')).toHaveValue('nivel do cenario')

    tap(panel, 'Fechar')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(router.state.location.pathname).toBe('/combate')
    expect((await currentRun())!.state).toEqual(before)
  })

  it('goes from a condition to its whole rule', async () => {
    await startRun(fight())
    openCombat()
    fireEvent.click((await screen.findAllByRole('button', { name: 'Veneno' }))[0]!)
    tap(await dialog(), 'Ver a regra completa')
    const panel = screen.getByRole('dialog', { name: 'Veneno' })
    expect(within(panel).getByText(/^Manual, página/)).toBeInTheDocument()
    tap(panel, 'Regras')
    expect(within(panel).getByRole('searchbox')).toBeInTheDocument()
  })

  it('is there for whoever only follows', async () => {
    const campaign = await createCampaign('Mesa')
    await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1 })
    await startShare({ campaignId: campaign, remoteId: 'r', uid: 'bia', role: 'viewer', memberName: 'Bia' })
    await startRun(fight(), campaign)
    openCombat()
    await screen.findByText('Cenário 1, você está acompanhando')
    fireEvent.click(screen.getByRole('button', { name: 'Regras' }))
    expect(within(await dialog()).getByText('Agora neste combate')).toBeInTheDocument()
    tap(await dialog(), 'Fechar')
    fireEvent.click(screen.getByRole('button', { name: /^Bruto/ }))
    tap(await dialog(), /^Veneno:/)
    expect(screen.getByRole('dialog', { name: 'Veneno' })).toBeInTheDocument()
  })
})

it('a sheet does not take the focus from a field when the screen behind it changes', async () => {
  function Behind() {
    const [n, setN] = useState(0)
    return (
      <>
        <button type="button" onClick={() => setN(n + 1)}>
          Mudança {n}
        </button>
        <Sheet title="Painel" onClose={() => setN(0)}>
          <input aria-label="Campo" />
        </Sheet>
      </>
    )
  }
  render(<Behind />)
  const field = screen.getByLabelText('Campo')
  field.focus()
  fireEvent.click(screen.getByText('Mudança 0'))
  await waitFor(() => expect(screen.getByText('Mudança 1')).toBeInTheDocument())
  expect(field).toHaveFocus()
})
