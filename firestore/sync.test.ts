import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import type { Firestore } from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCampaign, createCharacter, updateCharacter } from '../src/db/campaigns.ts'
import { createDb } from '../src/db/database.ts'
import { act, startRun } from '../src/db/runs.ts'
import { getShare } from '../src/db/sync-store.ts'
import { changeHp, createCombat } from '../src/rules/combat.ts'
import { joinCampaign, leaveCampaign, readInvite, removeMember, shareCampaign, startSync, stopSharing, watchMembers, type Connection } from '../src/sync/remote.ts'
import type { Member, ShareStatus } from '../src/sync/types.ts'

/** Whole devices, each with its database and login, against the emulator with the real rules. Made-up data only. */
let env: RulesTestEnvironment
let counter = 0
const stops: (() => void)[] = []

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-candlehaven-sync', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())
afterEach(() => {
  for (const stop of stops.splice(0)) stop()
})

const device = (uid: string): Connection => ({
  uid,
  fs: env.authenticatedContext(uid).firestore() as unknown as Firestore,
  db: createDb(`sync-emulator-${counter++}`),
})
const until = (check: () => Promise<void>) => vi.waitFor(check, { timeout: 8000, interval: 50 })

async function live(on: Connection, campaign: string) {
  const seen: ShareStatus[] = []
  const share = (await getShare(campaign, on.db))!
  const stop = startSync(on, share, (s) => seen.push(s))
  stops.push(stop)
  return { seen, stop }
}

async function shared() {
  const ana = device('ana')
  const campaign = await createCampaign('Mesa', ana.db)
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1, personalQuest: '500' }, ana.db)
  const run = await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }] }), campaign, ana.db)
  await shareCampaign(ana, campaign, 'Ana')
  const anaLive = await live(ana, campaign)
  await until(async () => expect(await ana.db.shadows.count()).toBe(3))
  const { invites } = (await getShare(campaign, ana.db))!
  return { ana, campaign, hero, run, invites: invites!, anaLive }
}

async function enter(who: Connection, inviteId: string) {
  const invite = await readInvite(who, inviteId)
  if (!invite) throw new Error('convite inválido')
  return joinCampaign(who, invite, who.uid)
}

const hp = async (on: Connection, run: string) => (await on.db.runs.get(run))?.state.figures[0]?.hp

describe('sharing through the server', () => {
  it('an invite shows only the name and the role, and brings the campaign', async () => {
    const { campaign, hero, invites } = await shared()
    const bia = device('bia')
    expect(await readInvite(bia, invites.viewer)).toEqual({ id: invites.viewer, remoteId: expect.any(String), campaignName: 'Mesa', role: 'viewer' })
    expect(await readInvite(bia, 'z'.repeat(32))).toBeUndefined()
    expect(await enter(bia, invites.viewer)).toBe(campaign)
    expect(await bia.db.characters.get(hero)).toMatchObject({ name: 'Bruto', gold: 30 })
    expect((await bia.db.characters.get(hero))?.personalQuest).toBeUndefined()
  })

  it('a tap on one device shows on the other, and simultaneous ones add up', async () => {
    const { ana, campaign, run, invites } = await shared()
    const bia = device('bia')
    await enter(bia, invites.player)
    await live(bia, campaign)
    await act(run, 'Vida', (s) => changeHp(s, 'hero-1', -1), ana.db)
    await until(async () => expect(await hp(bia, run)).toBe(9))
    await Promise.all([act(run, 'Vida', (s) => changeHp(s, 'hero-1', -2), ana.db), act(run, 'Vida', (s) => changeHp(s, 'hero-1', -3), bia.db)])
    await until(async () => {
      expect(await hp(ana, run)).toBe(4)
      expect(await hp(bia, run)).toBe(4)
      expect(await ana.db.outbox.count()).toBe(0)
    })
  })

  it('sends on the next opening what was changed with the app closed, once', async () => {
    const { ana, campaign, hero, invites, anaLive } = await shared()
    const bia = device('bia')
    await enter(bia, invites.player)
    await live(bia, campaign)
    anaLive.stop()
    await updateCharacter(hero, (c) => ({ gold: c.gold + 5 }), ana.db)
    await live(ana, campaign)
    await until(async () => expect(await bia.db.characters.get(hero)).toMatchObject({ gold: 35 }))
    expect(await ana.db.characters.get(hero)).toMatchObject({ gold: 35, personalQuest: '500' })
  })

  it('removing someone stops them, keeps their copy and changes the invite', async () => {
    const { ana, campaign, hero, invites } = await shared()
    const bia = device('bia')
    await enter(bia, invites.player)
    const biaLive = await live(bia, campaign)
    let members: Member[] = []
    stops.push(watchMembers(ana, (await getShare(campaign, ana.db))!.remoteId, (m) => (members = m)))
    await until(async () => expect(members.map((m) => [m.uid, m.role])).toEqual([['ana', 'owner'], ['bia', 'player']]))
    await until(async () => expect(biaLive.seen).toContain('live'))

    await removeMember(ana, (await getShare(campaign, ana.db))!, members[1]!)
    await until(async () => expect(biaLive.seen.at(-1)).toBe('ended'))
    expect(await getShare(campaign, bia.db)).toMatchObject({ ended: true })
    expect(await bia.db.characters.get(hero)).toBeDefined()
    await expect(enter(bia, invites.player)).rejects.toThrow('inválido')
    const fresh = (await getShare(campaign, ana.db))!.invites!
    expect(fresh.viewer).toBe(invites.viewer)
    expect(await enter(bia, fresh.player)).toBe(campaign)
  })

  it('whoever comes back changes things again, over the copy they had', async () => {
    const { ana, campaign, hero, invites } = await shared()
    const bia = device('bia')
    await enter(bia, invites.player)
    const first = await live(bia, campaign)
    await updateCharacter(hero, (c) => ({ gold: c.gold + 1 }), bia.db)
    await until(async () => expect(await ana.db.characters.get(hero)).toMatchObject({ gold: 31 }))
    first.stop()
    await leaveCampaign(bia, (await getShare(campaign, bia.db))!)
    // Changed while away: only here, so it gives way to the table's.
    await updateCharacter(hero, (c) => ({ gold: c.gold + 100 }), bia.db)
    await createCharacter(campaign, { player: '', name: 'Perdido', classId: 'brute', level: 1 }, bia.db)
    await enter(bia, invites.player)
    expect(await bia.db.characters.get(hero)).toMatchObject({ gold: 31 })
    expect(await bia.db.characters.count()).toBe(1)
    await live(bia, campaign)
    await updateCharacter(hero, (c) => ({ gold: c.gold + 1 }), bia.db)
    await until(async () => expect(await ana.db.characters.get(hero)).toMatchObject({ gold: 32 }))
  })

  it('stopping erases everything from the server, and both keep their copy', async () => {
    const { ana, campaign, hero, invites, anaLive } = await shared()
    const bia = device('bia')
    await enter(bia, invites.viewer)
    const biaLive = await live(bia, campaign)
    await until(async () => expect(biaLive.seen).toContain('live'))
    const share = (await getShare(campaign, ana.db))!
    anaLive.stop()
    await stopSharing(ana, share)
    await until(async () => expect(biaLive.seen.at(-1)).toBe('ended'))
    expect(await getShare(campaign, ana.db)).toBeUndefined()
    for (const { db } of [ana, bia]) expect(await db.characters.get(hero)).toBeDefined()
    await env.withSecurityRulesDisabled(async (context) => {
      const fs = context.firestore() as unknown as Firestore
      const { collection, getDocs } = await import('firebase/firestore')
      for (const path of ['campaigns', 'invites', `campaigns/${share.remoteId}/entities`, `campaigns/${share.remoteId}/members`]) {
        expect((await getDocs(collection(fs, path))).size).toBe(0)
      }
    })
    // And it can be shared again.
    await shareCampaign(ana, campaign, 'Ana')
    expect((await getShare(campaign, ana.db))!.remoteId).not.toBe(share.remoteId)
  })
})
