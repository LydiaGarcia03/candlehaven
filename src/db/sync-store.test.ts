import { Dexie } from 'dexie'
import { afterEach, describe, expect, it } from 'vitest'
import { changeHp, changeHeroTally, createCombat, addMonsters, removeFigure, setCondition } from '../rules/combat.ts'
import { applyChange, type SharedState } from '../sync/merge.ts'
import type { EntityType } from '../sync/wire.ts'
import { addCampaignReveal, campaignReveals, createCampaign, createCharacter, removeCampaignReveal, updateCampaign, updateCharacter } from './campaigns.ts'
import { createDb, type CandlehavenDb } from './database.ts'
import { act, startRun } from './runs.ts'
import { confirmBatch, getShare, nextBatch, receive, recentHappenings, startShare, type RemoteEntity } from './sync-store.ts'

let counter = 0
const names: string[] = []
const newDb = () => {
  const name = `sync-test-${counter++}`
  names.push(name)
  return createDb(name)
}
afterEach(async () => {
  await Promise.all(names.splice(0).map((n) => Dexie.delete(n)))
})

/** Firestore, reduced to what matters here: applies batches and hands out the records. Made-up data only. */
function fakeServer() {
  const records = new Map<string, SharedState & { type: EntityType; acks: Record<string, number> }>()
  const all = (): RemoteEntity[] => [...records].map(([id, r]) => structuredClone({ id, ...r }))
  return {
    records,
    all,
    /** The write reaches the server; the answer may not come back. */
    async send(db: CandlehavenDb, campaign: string, answer = true): Promise<number> {
      const batch = await nextBatch(campaign, db)
      if (!batch) return 0
      const uid = (await getShare(campaign, db))!.uid
      for (const { id, type, change } of batch.changes) {
        const now = records.get(id)
        records.set(id, { ...structuredClone(applyChange(now, change)), type, acks: { ...now?.acks, [uid]: batch.seq } })
      }
      if (answer) await confirmBatch(campaign, batch.seq, db)
      return batch.changes.length
    },
  }
}

const brute = { classId: 'brute', name: 'Bruto', level: 1, maxHp: 10 }
const goblin = { monsterId: 'goblin', rank: 'normal' as const, adjustment: '', maxHp: 5, standees: 6 }

/** Ana shares a campaign with a fight; Bia enters. Both are up to date. */
async function table() {
  const [ana, bia] = [newDb(), newDb()]
  const server = fakeServer()
  const campaign = await createCampaign('Mesa', ana)
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1, personalQuest: 'made-up-quest' }, ana)
  const state = addMonsters(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ ...brute, characterId: hero }] }), [goblin])
  const run = await startRun(state, campaign, ana)
  await startShare({ campaignId: campaign, remoteId: 'r', memberName: '', uid: 'ana', role: 'owner' }, ana)
  await startShare({ campaignId: campaign, remoteId: 'r', memberName: '', uid: 'bia', role: 'player' }, bia)
  const sync = async () => {
    for (let i = 0; i < 3; i++) {
      for (const db of [ana, bia]) {
        await server.send(db, campaign)
        for (const other of [ana, bia]) await receive(campaign, server.all(), other)
      }
    }
  }
  await sync()
  const figure = async (db: CandlehavenDb, key = 'hero-1') => (await db.runs.get(run))!.state.figures.find((f) => f.key === key)
  const hit = (db: CandlehavenDb, by: number, key = 'hero-1') => act(run, 'Vida', (s) => changeHp(s, key, by), db)
  return { ana, bia, server, campaign, hero, run, sync, figure, hit }
}

describe('only following', () => {
  it('takes what the table says over anything changed here, sends nothing and tells what happened', async () => {
    const { ana, server, campaign, hero, run, hit } = await table()
    const caio = newDb()
    await startShare({ campaignId: campaign, remoteId: 'r', memberName: '', uid: 'caio', role: 'viewer' }, caio)
    await receive(campaign, server.all(), caio)
    await updateCharacter(hero, () => ({ gold: 999 }), caio)
    await act(run, 'Vida', (s) => changeHp(s, 'hero-1', -9), caio)
    expect(await nextBatch(campaign, caio)).toBeUndefined()

    await receive(campaign, server.all(), caio)
    expect(await caio.characters.get(hero)).toMatchObject({ gold: 30 })
    await hit(ana, -2)
    await server.send(ana, campaign)
    await receive(campaign, server.all().map((e) => ({ ...e, by: 'ana', at: 5 })), caio)
    expect((await caio.runs.get(run))?.state.figures[0]?.hp).toBe(8)
    expect((await recentHappenings(run, 1, caio))[0]).toMatchObject({ by: 'ana', at: 5, what: { type: 'damage', amount: 2 } })
    // Whoever did it has nothing to be told.
    expect(await recentHappenings(run, 9, ana)).toEqual([])
  })

  it('keeps only the last lines', async () => {
    const { ana, server, campaign, run, hit } = await table()
    const caio = newDb()
    await startShare({ campaignId: campaign, remoteId: 'r', memberName: '', uid: 'caio', role: 'viewer' }, caio)
    for (let i = 0; i < 60; i++) {
      await hit(ana, i % 2 === 0 ? -1 : 1)
      await server.send(ana, campaign)
      await receive(campaign, server.all(), caio)
    }
    expect(await recentHappenings(run, 999, caio)).toHaveLength(50)
  })
})

describe('sharing a campaign', () => {
  it('reaches the other device whole, and then there is nothing left to send', async () => {
    const { ana, bia, server, campaign, run } = await table()
    expect(await bia.campaigns.get(campaign)).toMatchObject({ name: 'Mesa' })
    expect((await bia.runs.get(run))?.state).toEqual((await ana.runs.get(run))?.state)
    expect(await server.send(ana, campaign)).toBe(0)
    expect(await server.send(bia, campaign)).toBe(0)
  })

  it('never sends the personal quest, and its owner keeps it', async () => {
    const { ana, bia, server, hero, campaign, sync } = await table()
    await addCampaignReveal(campaign, { kind: 'personalQuest', id: 'made-up-quest' }, 'number', ana)
    await updateCharacter(hero, (c) => ({ gold: c.gold + 1 }), bia)
    await sync()
    expect(JSON.stringify(server.all())).not.toContain('personalQuest')
    expect(JSON.stringify(server.all())).not.toContain('made-up-quest')
    expect(await ana.characters.get(hero)).toMatchObject({ personalQuest: 'made-up-quest', gold: 31 })
    expect((await bia.characters.get(hero))?.personalQuest).toBeUndefined()
  })

  it('counts two taps made at the same time', async () => {
    const { ana, bia, run, sync, figure, hit } = await table()
    await hit(ana, -2)
    await hit(bia, -3)
    await act(run, 'XP', (s) => changeHeroTally(s, 'hero-1', 'xp', 1), bia)
    await act(run, 'Veneno', (s) => setCondition(s, 'hero-1', 'poison', true), ana)
    await act(run, 'Ferimento', (s) => setCondition(s, 'hero-1', 'wound', true), bia)
    await sync()
    for (const db of [ana, bia]) {
      expect(await figure(db)).toMatchObject({ hp: 5, xp: 1 })
      expect((await figure(db))?.conditions.map((c) => c.id).sort()).toEqual(['poison', 'wound'])
    }
  })

  it('keeps health within its limits, and does not go on sending corrections', async () => {
    const { ana, bia, server, campaign, sync, figure, hit } = await table()
    await hit(ana, -8)
    await hit(bia, -8)
    await sync()
    expect((await figure(ana))?.hp).toBe(0)
    expect((await figure(bia))?.hp).toBe(0)
    expect(await server.send(ana, campaign)).toBe(0)
    await hit(ana, 3)
    await sync()
    expect((await figure(bia))?.hp).toBe(3)
  })

  it('removes a monster even if someone hits it at the same time', async () => {
    const { ana, bia, run, server, campaign, sync, figure, hit } = await table()
    const key = (await ana.runs.get(run))!.state.figures.find((f) => f.kind === 'monster')!.key
    await act(run, 'Derrotado', (s) => removeFigure(s, key), ana)
    await hit(bia, -1, key)
    await sync()
    expect(await figure(ana, key)).toBeUndefined()
    expect(await figure(bia, key)).toBeUndefined()
    expect(await server.send(ana, campaign)).toBe(0)
    expect(await server.send(bia, campaign)).toBe(0)
  })

  it('keeps what was done offline and sends it later', async () => {
    const { ana, bia, server, campaign, sync, figure, hit } = await table()
    await hit(bia, -1)
    await hit(bia, -1)
    await hit(ana, -3)
    await server.send(ana, campaign)
    // Bia hears about Ana's hit before managing to send her own.
    await receive(campaign, server.all(), bia)
    expect((await figure(bia))?.hp).toBe(5)
    await sync()
    expect((await figure(ana))?.hp).toBe(5)
  })

  it('does not count twice a batch whose answer was lost', async () => {
    const { ana, bia, server, campaign, sync, figure, hit } = await table()
    await hit(ana, -2)
    await server.send(ana, campaign, false)
    // The app closed; meanwhile Bia plays and Ana taps again.
    await hit(bia, -1)
    await server.send(bia, campaign)
    await hit(ana, -1)
    await receive(campaign, server.all(), ana)
    expect((await figure(ana))?.hp).toBe(6)
    await sync()
    expect((await figure(ana))?.hp).toBe(6)
    expect((await figure(bia))?.hp).toBe(6)
  })

  it('does not lose what is on its way when news arrives first', async () => {
    const { ana, bia, server, campaign, sync, figure, hit } = await table()
    await hit(ana, -2)
    await nextBatch(campaign, ana)
    await hit(ana, -1)
    await hit(bia, -4)
    await server.send(bia, campaign)
    await receive(campaign, server.all(), ana)
    expect((await figure(ana))?.hp).toBe(3)
    await sync()
    expect((await figure(bia))?.hp).toBe(3)
  })

  it('records a chest opened on both devices once, and an undone one disappears', async () => {
    const { ana, bia, campaign, sync } = await table()
    await addCampaignReveal(campaign, { kind: 'chest', id: '7' }, 'number', ana)
    await addCampaignReveal(campaign, { kind: 'chest', id: '7' }, 'number', bia)
    await sync()
    expect(await campaignReveals(campaign, 'chest', ana)).toHaveLength(1)
    expect(await campaignReveals(campaign, 'chest', bia)).toHaveLength(1)
    await removeCampaignReveal(campaign, { kind: 'chest', id: '7' }, ana)
    await sync()
    expect(await campaignReveals(campaign, 'chest', bia)).toHaveLength(0)
    await addCampaignReveal(campaign, { kind: 'chest', id: '7' }, 'number', bia)
    await sync()
    expect(await campaignReveals(campaign, 'chest', ana)).toHaveLength(1)
  })

  it('joins the items each one bought and the perks each one marked', async () => {
    const { ana, bia, hero, sync } = await table()
    const perks: number[] = []
    perks[3] = 1
    await updateCharacter(hero, (c) => ({ items: [...c.items, '12'], perks }), ana)
    await updateCharacter(hero, (c) => ({ items: [...c.items, '7'], perks: [2] }), bia)
    await sync()
    for (const db of [ana, bia]) expect(await db.characters.get(hero)).toMatchObject({ items: ['7', '12'], perks: [2, 0, 0, 1] })
  })

  it('sends nothing from whoever only follows', async () => {
    const { bia, campaign, server } = await table()
    await startShare({ campaignId: campaign, remoteId: 'r', memberName: '', uid: 'bia', role: 'viewer' }, bia)
    await updateCampaign(campaign, () => ({ reputation: 5 }), bia)
    expect(await server.send(bia, campaign)).toBe(0)
  })

  it('leaves out what does not make a whole record', async () => {
    const { ana, campaign, hero } = await table()
    const broken = (id: string, type: EntityType, data: RemoteEntity['data']): RemoteEntity => ({ id, type, data, deleted: false, acks: {} })
    await receive(campaign, [broken('character_z', 'character', { id: 'z' }), broken(`character_${hero}`, 'character', { gold: 1 }), broken('run_w', 'run', { id: 'other' })], ana)
    expect(await ana.characters.count()).toBe(1)
    expect((await ana.characters.get(hero))?.gold).toBe(30)
    expect(await ana.runs.count()).toBe(1)
  })
})

describe('from database version 4', () => {
  it('gives every discovery an ID and keeps the links to it', async () => {
    const name = `sync-test-${counter++}`
    names.push(name)
    const old = new Dexie(name)
    old.version(4).stores({
      settings: 'id',
      runs: 'id, status, updatedAt, campaignId',
      runHistory: '++id, runId',
      campaigns: 'id, updatedAt',
      reveals: '++id, campaignId, [campaignId+kind+contentId]',
      characters: 'id, campaignId, [campaignId+status]',
      scenarioProgress: '[campaignId+scenarioId], campaignId',
      device: 'id',
    })
    const reveal = { campaignId: 'c', at: 1, origin: 'number' }
    await old.table('reveals').bulkAdd([
      { ...reveal, id: 5, kind: 'item', contentId: '4' },
      { ...reveal, id: 6, kind: 'item', contentId: '4' },
      { ...reveal, id: 7, kind: 'chest', contentId: '8', applied: { gold: 0, xp: 0, checkmarks: 0, items: ['4'], sold: [], added: [{ kind: 'item', id: '4', rowId: 6 }] } },
    ])
    await old.table('runs').add({ id: 'r', status: 'ended', campaignId: 'c', state: {}, applied: { revealsAdded: [6, 7] } })
    old.close()

    const db = createDb(name)
    const rows = await db.reveals.orderBy('id').toArray()
    expect(rows.map((r) => r.id)).toEqual([5, 6, 7])
    expect(new Set(rows.map((r) => r.syncId)).size).toBe(3)
    expect(rows[2]).toMatchObject({ syncId: 'chest-8', applied: { added: [{ kind: 'item', id: '4', syncId: rows[1]!.syncId }] } })
    expect((await db.runs.get('r'))?.applied?.revealsAdded).toEqual([rows[1]!.syncId, 'chest-8'])
    db.close()
  })
})
