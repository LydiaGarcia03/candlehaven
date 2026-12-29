import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../../app/routes.tsx'
import { createCampaign } from '../../db/campaigns.ts'
import { db } from '../../db/database.ts'
import { startShare } from '../../db/sync-store.ts'
import { readInviteId, seenLine } from './text.ts'

const client = vi.hoisted(() => ({
  shareCampaign: vi.fn(),
  readInvite: vi.fn(),
  joinCampaign: vi.fn(),
  watchMembers: vi.fn(() => () => undefined),
  startSync: vi.fn(() => () => undefined),
}))
// The server is tested in firestore/sync.test.ts; here only the screens.
vi.mock('../../sync/client.ts', async (original) => ({ ...(await original<object>()), ...client }))

afterEach(async () => {
  vi.clearAllMocks()
  await Promise.all([db.campaigns.clear(), db.shares.clear()])
})

const open = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
const ID = 'a1'.repeat(16)

describe('sharing screens', () => {
  it('starts sharing only with a name, and says when there is no internet', async () => {
    const campaign = await createCampaign('Mesa')
    client.shareCampaign.mockResolvedValue({ ok: false, reason: 'offline' })
    open(`/campanha/${campaign}/compartilhar`)
    const start = await screen.findByRole('button', { name: 'Começar a compartilhar' })
    expect(start).toBeDisabled()
    fireEvent.change(screen.getByLabelText('Como a mesa te chama?'), { target: { value: ' Ana ' } })
    fireEvent.click(start)
    expect(client.shareCampaign).toHaveBeenCalledWith(campaign, 'Ana')
    expect(await screen.findByRole('alert')).toHaveTextContent('Sem resposta da internet')
  })

  it('shows the invite to follow first, with its code', async () => {
    const campaign = await createCampaign('Mesa')
    await startShare({ campaignId: campaign, remoteId: 'r', uid: 'ana', role: 'owner', memberName: 'Ana', invites: { viewer: ID, player: 'b2'.repeat(16) }, oldInvites: [] })
    open(`/campanha/${campaign}/compartilhar`)
    expect(await screen.findByRole('radio', { name: /Acompanhar/ })).toBeChecked()
    expect(screen.getByRole('img', { name: 'Código do convite' })).toBeInTheDocument()
  })

  it('an invite shows the name and the role, and entering opens the campaign', async () => {
    const campaign = await createCampaign('Mesa')
    client.readInvite.mockResolvedValue({ ok: true, value: { id: ID, remoteId: 'r', campaignName: 'Mesa da Ana', role: 'viewer' } })
    client.joinCampaign.mockResolvedValue({ ok: true, value: campaign })
    const router = open(`/convite/${ID}`)
    expect(await screen.findByText('Mesa da Ana')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Como a mesa te chama?'), { target: { value: 'Bia' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar na campanha' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(`/campanha/${campaign}`))
  })

  it('an invite not valid any more says so and nothing else', async () => {
    client.readInvite.mockResolvedValue({ ok: true, value: undefined })
    open(`/convite/${ID}`)
    expect(await screen.findByRole('heading', { name: 'Este convite não vale mais' })).toBeInTheDocument()
  })

  it('takes a pasted invite', async () => {
    client.readInvite.mockResolvedValue({ ok: true, value: undefined })
    const router = open('/campanha')
    fireEvent.click(await screen.findByRole('button', { name: 'Entrar com convite' }))
    const field = screen.getByLabelText('Convite')
    fireEvent.change(field, { target: { value: 'oi' } })
    expect(screen.getByRole('button', { name: 'Abrir convite' })).toBeDisabled()
    fireEvent.change(field, { target: { value: `Vem! https://x.io/candlehaven/#/convite/${ID}` } })
    fireEvent.click(screen.getByRole('button', { name: 'Abrir convite' }))
    await waitFor(() => expect(router.state.location.pathname).toBe(`/convite/${ID}`))
  })
})

describe('texts', () => {
  it('finds the invite in a link, a message or alone', () => {
    expect(readInviteId(ID)).toBe(ID)
    expect(readInviteId(`https://x/#/convite/${ID}\n`)).toBe(ID)
    expect(readInviteId(`https://x/#/convite/${ID}0`)).toBeUndefined()
    expect(readInviteId('https://x/#/campanha/1')).toBeUndefined()
  })
  it('says when someone was last seen', () => {
    const now = new Date(2026, 0, 2, 20, 0).getTime()
    expect(seenLine(undefined, now)).toBe('Ainda não abriu')
    expect(seenLine(now - 60_000, now)).toBe('Aqui agora')
    expect(seenLine(now - 60 * 60_000, now)).toBe('Visto às 19:00')
    expect(seenLine(now - 24 * 60 * 60_000, now)).toBe('Visto em 1 de janeiro')
  })
})
