import { act as settle, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { reopenRun, startRun } from '../../db/runs.ts'
import { startShare } from '../../db/sync-store.ts'
import { createCombat, setHeroInitiative, startTurns } from '../../rules/combat.ts'
import type { EndingVote, Member, Role } from '../../sync/types.ts'

/** The server: who is at the table and what each one said. */
const table = vi.hoisted(() => ({ members: [] as Member[], watchers: new Set<(m: Member[]) => void>(), status: 'live', me: 'teo' }))
const say = (uid: string, ending: EndingVote | undefined) => {
  table.members = table.members.map(({ ending: _old, ...m }, i) => (m.uid === uid ? { ...m, ...(ending ? { ending } : {}) } : table.members[i]!))
  for (const w of table.watchers) w(table.members)
}
vi.mock('../../sync/client.ts', async (original) => ({
  ...(await original<object>()),
  startSync: () => () => undefined,
  useLiveStatus: () => ({ campaignId: undefined, status: table.status, liveAt: undefined, stalled: false, quota: false }),
  watchMembers: (_id: string, onChange: (m: Member[]) => void) => {
    table.watchers.add(onChange)
    onChange(table.members)
    return () => table.watchers.delete(onChange)
  },
  agreeToEnd: async (_share: unknown, ending: EndingVote | undefined) => {
    say(table.me, ending)
    return { ok: true, value: undefined }
  },
}))

const LABEL = { ana: 'Ana', teo: 'Téo', bia: 'Bia' }
const ROLES: Record<keyof typeof LABEL, Role> = { ana: 'owner', teo: 'player', bia: 'viewer' }
beforeEach(() => {
  table.status = 'live'
  table.members = (['ana', 'teo', 'bia'] as const).map((uid) => ({ uid, name: LABEL[uid], role: ROLES[uid], seenAt: Date.now() }))
})
afterEach(async () => {
  cleanup()
  await Promise.all(db.tables.map((t) => t.clear()))
})

async function fightAs(me: keyof typeof LABEL) {
  table.me = me
  const campaign = await createCampaign('Mesa')
  await startShare({ campaignId: campaign, remoteId: 'r', uid: me, role: ROLES[me], memberName: LABEL[me] })
  const start = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }] })
  const run = await startRun(startTurns(setHeroInitiative(start, 'hero-1', { initiative: 18 })), campaign)
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/combate'] })} />)
  return { run, phase: async () => (await db.runs.get(run))?.state.phase, row: async () => (await db.runs.get(run))! }
}
async function openEnd() {
  fireEvent.click(await screen.findByRole('button', { name: /^Rodada 1/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Encerrar cenário' }))
  return screen.findByRole('dialog', { name: 'Encerrar cenário' })
}
const vote = (fight: string): EndingVote => ({ fight, outcome: 'victory', by: 'teo' })

it('someone who plays along asks, and the fight ends when the last one agrees', async () => {
  const { run, phase, row } = await fightAs('teo')
  const sheet = await openEnd()
  expect(await within(sheet).findByText(/concordarem: você, Ana e Bia\. Ana também pode/)).toBeInTheDocument()
  fireEvent.click(within(sheet).getByRole('button', { name: 'Concordar em encerrar com vitória' }))
  const button = await screen.findByRole('button', { name: /^Você concordou em encerrar/ })
  expect(button).toHaveTextContent('Faltam Ana e Bia1/3')
  await settle(async () => say('bia', vote(`${run}:0`)))
  expect(button).toHaveTextContent('Falta Ana2/3')
  expect(await phase()).toBe('turns')
  await settle(async () => say('ana', vote(`${run}:0`)))
  await vi.waitFor(async () => expect((await row()).state).toMatchObject({ phase: 'ended', outcome: 'victory' }))

  // Back to the fight: what was agreed does not end it again.
  await settle(() => reopenRun(run))
  expect(await screen.findByRole('button', { name: /^Rodada 1/ })).toBeInTheDocument()
  expect(screen.queryByText(/oncord/)).toBeNull()
  expect((await row()).endings).toBe(1)
})

it('agreeing can be taken back', async () => {
  const { run } = await fightAs('teo')
  await screen.findByRole('button', { name: /^Rodada 1/ })
  await settle(async () => say('ana', { ...vote(`${run}:0`), by: 'ana' }))
  fireEvent.click(await screen.findByRole('button', { name: /^Concordar em encerrar.*1\/3$/ }))
  fireEvent.click(await screen.findByRole('button', { name: /^Você concordou em encerrar.*2\/3$/ }))
  expect(await screen.findByRole('button', { name: /^Concordar em encerrar.*1\/3$/ })).toBeInTheDocument()
})

it('whoever only follows agrees, and cannot end it', async () => {
  const { run, phase } = await fightAs('bia')
  await screen.findByText('Cenário 1, você está acompanhando')
  await settle(async () => say('teo', vote(`${run}:0`)))
  fireEvent.click(await screen.findByRole('button', { name: /^Concordar em encerrar.*pedido por Téo/ }))
  await screen.findByRole('button', { name: /^Você concordou/ })
  expect(screen.queryByRole('button', { name: /^Encerrar/ })).toBeNull()
  await settle(async () => say('ana', vote(`${run}:0`)))
  expect(await screen.findByText(/^Todos concordaram/)).toBeInTheDocument()
  expect(await phase()).toBe('turns')
})

it('whoever created the campaign ends it alone, or without waiting', async () => {
  const { run, phase } = await fightAs('ana')
  const sheet = await openEnd()
  await vi.waitFor(() => expect(within(sheet).getByRole('button', { name: 'Encerrar com vitória' })).toBeEnabled())
  fireEvent.click(within(sheet).getByRole('button', { name: 'Fechar' }))
  await settle(async () => say('teo', vote(`${run}:0`)))
  fireEvent.click(await screen.findByRole('button', { name: 'Encerrar agora, sem esperar' }))
  await vi.waitFor(async () => expect(await phase()).toBe('ended'))
})

it('someone who plays along ends it alone when nobody else is here, but not without a connection', async () => {
  table.members = table.members.map((m) => ({ ...m, seenAt: 1 }))
  const { phase } = await fightAs('teo')
  const alone = await openEnd()
  await vi.waitFor(() => expect(within(alone).getByRole('button', { name: 'Encerrar com vitória' })).toBeEnabled())
  fireEvent.click(within(alone).getByRole('button', { name: 'Encerrar com vitória' }))
  await vi.waitFor(async () => expect(await phase()).toBe('ended'))
  cleanup()
  await db.runs.clear()
  table.status = 'offline'
  await fightAs('teo')
  const sheet = await openEnd()
  expect(await within(sheet).findByText('Sem conexão, só Ana pode encerrar.')).toBeInTheDocument()
  expect(within(sheet).getByRole('button', { name: 'Concordar em encerrar com vitória' })).toBeDisabled()
})

it('someone leaving does not end the fight by itself', async () => {
  const { run, phase } = await fightAs('teo')
  await screen.findByRole('button', { name: /^Rodada 1/ })
  await settle(async () => say('teo', vote(`${run}:0`)))
  await screen.findByRole('button', { name: /1\/3$/ })
  await settle(async () => {
    table.members = table.members.map((m) => (m.uid === 'teo' ? m : { ...m, seenAt: 1 }))
    say('teo', vote(`${run}:0`))
  })
  const button = await screen.findByRole('button', { name: 'Todos aqui concordaram: encerrar com vitória' })
  expect(await phase()).toBe('turns')
  fireEvent.click(button)
  await vi.waitFor(async () => expect(await phase()).toBe('ended'))
})
