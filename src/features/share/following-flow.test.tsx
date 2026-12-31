import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { addCampaignReveal, createCampaign, createCharacter, updateCampaign, updateCharacter } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { startRun } from '../../db/runs.ts'
import { getShare, markShareEnded, receive, startShare } from '../../db/sync-store.ts'
import { addMonsters, createCombat, damage, endScenario, setHeroInitiative, setMonsterInitiative, startTurns, summonMonster, type CombatState } from '../../rules/combat.ts'
import { encode, entityId } from '../../sync/wire.ts'

vi.mock('../../sync/client.ts', async (original) => ({
  ...(await original<object>()),
  startSync: () => () => undefined,
  watchMembers: (_id: string, onChange: (members: unknown[]) => void) => {
    onChange([{ uid: 'ana', name: 'Ana', role: 'owner' }])
    return () => undefined
  },
}))

afterEach(async () => {
  cleanup()
  await Promise.all(db.tables.map((t) => t.clear()))
})

/** Starting content only: scenario 1, a starting class and the monster of its first room. */
const fight = (characterId: string): CombatState => {
  const start = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ characterId, classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }] })
  const ready = addMonsters(start, [{ monsterId: 'bandit-guard', rank: 'normal', adjustment: '', maxHp: 5, standees: 6 }])
  return startTurns(setMonsterInitiative(setHeroInitiative(ready, 'hero-1', { initiative: 18 }), 'bandit-guard', 30))
}

async function followed(role: 'viewer' | 'player' = 'viewer') {
  const campaign = await createCampaign('Mesa')
  await updateCampaign(campaign, () => ({ prosperityMarks: 5, reputation: 3 }))
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1 })
  await updateCharacter(hero, () => ({ xp: 60, items: ['1'], checkmarks: 4 }))
  await addCampaignReveal(campaign, { kind: 'chest', id: '7' }, 'scenario:1')
  await startShare({ campaignId: campaign, remoteId: 'r', uid: 'bia', role, memberName: 'Bia' })
  return { campaign, hero }
}

const open = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

/** Everything that would change the campaign or the fight. */
const CHANGES =
  /Liberar|Novo personagem|Começar|Mais da campanha|Subir para|Ir ao nível|Mudar|Comprar|Vender|Levar ao|Escolher|Aplicar|Desfazer|Encerrar|Tirar 1|Dar 1|Atacar|Abrimos|Exausto|Invocar|Anotação/
function changesOnScreen(): string[] {
  const named = [...screen.queryAllByRole('button'), ...screen.queryAllByRole('link')].map((e) => e.getAttribute('aria-label') ?? e.textContent ?? '')
  const fields = [...screen.queryAllByRole('slider'), ...screen.queryAllByRole('textbox')].map((e) => e.outerHTML)
  const boxes = screen.queryAllByRole<HTMLButtonElement>('checkbox').filter((e) => !e.disabled).map((e) => e.outerHTML)
  return [...named.filter((n) => CHANGES.test(n)), ...fields, ...boxes]
}

describe('whoever only follows', () => {
  it('sees the campaign and the characters without anything that changes them', async () => {
    const { campaign, hero } = await followed()
    const screens: [string, () => Promise<unknown>][] = [
      [`/campanha/${campaign}`, () => screen.findByText('Reputação')],
      [`/campanha/${campaign}/cenarios`, () => screen.findByRole('heading', { name: 'Cenários' })],
      [`/campanha/${campaign}/baus`, () => screen.findByText('Falta aplicar', { selector: 'span' })],
      [`/campanha/${campaign}/baus/7`, () => screen.findByText(/ainda vai aplicar/)],
      ['/personagens', () => screen.findByText('Bruto')],
      [`/personagens/${hero}`, () => screen.findByText('Ver a loja')],
      [`/personagens/${hero}/loja`, () => screen.findByText('Preços para Bruto')],
      [`/personagens/${hero}/cartas`, () => screen.findByRole('heading', { name: 'Cartas da mão' })],
    ]
    for (const [path, ready] of screens) {
      open(path)
      await ready()
      expect({ path, changes: changesOnScreen() }).toEqual({ path, changes: [] })
      cleanup()
    }
  })

  it('cannot reach the screens that only change things', async () => {
    const { campaign } = await followed()
    const start = open(`/campanha/${campaign}/combate`)
    await screen.findByRole('heading', { name: 'Mesa' })
    expect(start.state.location.pathname).toBe(`/campanha/${campaign}`)
    cleanup()
    const create = open('/personagens/novo')
    await screen.findByRole('heading', { name: 'Personagens' })
    expect(create.state.location.pathname).toBe('/personagens')
  })

  it('follows the fight, with what just happened and who did it', async () => {
    const { campaign, hero } = await followed()
    const run = await startRun(fight(hero), campaign)
    const row = (await db.runs.get(run))!
    const bones = { monsterId: 'living-bones', rank: 'normal' as const, adjustment: '', maxHp: 5, standees: 10 }
    const state = summonMonster(damage(row.state, 'hero-1', 2), bones, 4)
    const data = encode('run', { ...row, state })!
    await receive(campaign, [{ id: entityId.run(run), type: 'run', data, deleted: false, acks: {}, at: new Date(2026, 0, 2, 16, 41).getTime(), by: 'ana' }])

    open('/combate')
    expect(await screen.findByText('Cenário 1, você está acompanhando')).toBeInTheDocument()
    const happened = (await screen.findByText('Bruto sofreu 2 de dano', { exact: false })).closest('li')!
    expect(happened).toHaveTextContent('16:41')
    expect(await within(happened).findByText('Ana:')).toBeInTheDocument()
    expect(screen.getByText('Entrou em jogo: Ossos Vivos 4', { exact: false })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Ossos Vivos/ })).toHaveTextContent('Age na rodada 2')
    expect(screen.getByRole('navigation')).toBeInTheDocument()
    expect(changesOnScreen()).toEqual([])

    fireEvent.click(screen.getByRole('button', { name: /^Guarda Bandido/ }))
    expect(within(await screen.findByRole('dialog')).getByText('Normal 1: 5 / 5 de vida')).toBeInTheDocument()
    expect(changesOnScreen()).toEqual([])
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }))
    fireEvent.click(screen.getByRole('button', { name: /^Rodada 1/ }))
    expect((await screen.findAllByText('Porta fechada')).length).toBeGreaterThan(0)
    expect(changesOnScreen()).toEqual([])
  })

  it('sees the result, and waits for the next fight', async () => {
    const { campaign, hero } = await followed()
    const run = await startRun(endScenario(fight(hero), 'victory'), campaign)
    await db.runs.update(run, { status: 'ended' })
    open('/combate')
    expect(await screen.findByRole('heading', { name: 'Vitória' })).toBeInTheDocument()
    expect(changesOnScreen()).toEqual([])
    cleanup()
    await db.runs.update(run, { status: 'archived' })
    open('/combate')
    expect(await screen.findByText(/A mesa não está em combate/)).toBeInTheDocument()
  })

  it('keeps a still copy after the end, until the person goes on alone', async () => {
    const { campaign } = await followed()
    await markShareEnded(campaign)
    open(`/campanha/${campaign}/compartilhar`)
    fireEvent.click(await screen.findByRole('button', { name: 'Continuar só neste aparelho' }))
    await vi.waitFor(async () => expect(await getShare(campaign)).toBeUndefined())
    cleanup()
    open(`/campanha/${campaign}`)
    expect(await screen.findByRole('button', { name: 'Mudar a reputação' })).toBeInTheDocument()
  })
})

it('whoever plays along sees the connection and what the others did, and keeps the fight controls', async () => {
  const { campaign, hero } = await followed('player')
  const run = await startRun(fight(hero), campaign)
  const row = (await db.runs.get(run))!
  open('/combate')
  expect(await screen.findByText('O que os outros fizerem aparece aqui.')).toBeInTheDocument()
  expect(screen.getByText('Conectando')).toBeInTheDocument()
  const data = encode('run', { ...row, state: damage(row.state, 'hero-1', 2) })!
  await receive(campaign, [{ id: entityId.run(run), type: 'run', data, deleted: false, acks: {}, at: Date.now(), by: 'ana' }])
  const line = screen.getByRole('button', { name: 'Acabou de acontecer' })
  await vi.waitFor(() => expect(line).toHaveTextContent('Ana: Bruto sofreu 2 de dano'))
  expect(changesOnScreen()).not.toEqual([])
  fireEvent.click(line)
  expect(within(await screen.findByRole('dialog')).getByText('Bruto sofreu 2 de dano', { exact: false })).toBeInTheDocument()
})

it('whoever plays along keeps every control', async () => {
  const { campaign } = await followed('player')
  open(`/campanha/${campaign}`)
  expect(await screen.findByRole('button', { name: 'Mudar a reputação' })).toBeInTheDocument()
})
