import { afterEach, describe, expect, it } from 'vitest'
import { createCombat } from '../rules/combat.ts'
import {
  addCampaignReveal,
  addCharacterCard,
  advanceToCampaignProsperity,
  campaignCharacters,
  campaignDiscoveries,
  createCampaign,
  createCampaignWithGroup,
  createCharacter,
  deleteCampaign,
  getCharacter,
  levelUpCharacter,
  listCampaigns,
  removeCampaignReveal,
  setPersonalQuest,
  setScenarioStatus,
  updateCampaign,
  updateCharacter,
} from './campaigns.ts'
import { createDb } from './database.ts'
import { startRun } from './runs.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
function freshDb() {
  const db = createDb(`campaigns-test-${counter++}`)
  dbs.push(db)
  return db
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

describe('campaigns in the database', () => {
  it('creates a campaign at prosperity 1 and reputation 0', async () => {
    const db = freshDb()
    const id = await createCampaign('  Mesa de sexta ', db)
    const [campaign] = await listCampaigns(db)
    expect(campaign).toMatchObject({ id, name: 'Mesa de sexta', reputation: 0, prosperityMarks: 0, donations: 0 })
    expect(await campaignDiscoveries(id, db)).toEqual({ reveals: [], completedScenarios: [], prosperity: 1 })
  })

  it('creates the campaign with the group, in the order of the table', async () => {
    const db = freshDb()
    const id = await createCampaignWithGroup(
      '',
      [
        { player: ' Ana ', name: 'Bruna', classId: 'brute' },
        { player: '', name: 'Faísca', classId: 'tinkerer' },
      ],
      db,
    )
    expect(await db.campaigns.get(id)).toMatchObject({ name: 'Nossa campanha' })
    const group = await campaignCharacters(id, 'active', db)
    expect(group.map((c) => [c.player, c.name, c.classId, c.level, c.xp, c.gold])).toEqual([
      ['Ana', 'Bruna', 'brute', 1, 0, 30],
      ['', 'Faísca', 'tinkerer', 1, 0, 30],
    ])
    await setPersonalQuest(group[0]!.id, '500', db)
    expect(await getCharacter(group[0]!.id, db)).toMatchObject({ personalQuest: '500' })
    await setPersonalQuest(group[0]!.id, undefined, db)
    expect(await getCharacter(group[0]!.id, db)).not.toHaveProperty('personalQuest')
  })

  it('keeps reputation within −20 and +20 and marks not below 0', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    await updateCampaign(id, (c) => ({ reputation: c.reputation + 30, prosperityMarks: c.prosperityMarks - 2 }), db)
    expect(await db.campaigns.get(id)).toMatchObject({ reputation: 20, prosperityMarks: 0 })
  })

  it('records each reveal once and undoes it', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    expect(await addCampaignReveal(id, { kind: 'chest', id: '7' }, 'Cenário 1', db)).toBe(true)
    expect(await addCampaignReveal(id, { kind: 'chest', id: '7' }, 'Cenário 1', db)).toBe(false)
    expect((await campaignDiscoveries(id, db)).reveals).toEqual([{ kind: 'chest', id: '7' }])
    await removeCampaignReveal(id, { kind: 'chest', id: '7' }, db)
    expect((await campaignDiscoveries(id, db)).reveals).toEqual([])
  })

  it('gives the gate the scenarios won and the prosperity level', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    await setScenarioStatus(id, '1', 'completed', db)
    await setScenarioStatus(id, '2', 'available', db)
    await updateCampaign(id, () => ({ prosperityMarks: 9 }), db)
    expect(await campaignDiscoveries(id, db)).toMatchObject({ completedScenarios: ['1'], prosperity: 3 })
  })

  it('creates a character with the minimum XP and gold of its level, capped by prosperity', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    await updateCampaign(id, () => ({ prosperityMarks: 4 }), db)
    const ana = await createCharacter(id, { player: 'Ana', name: 'Bruta', classId: 'brute', level: 5 }, db)
    expect(await db.characters.get(ana)).toMatchObject({ level: 2, xp: 45, gold: 45, status: 'active', perks: [], items: [] })
    await updateCharacter(ana, (c) => ({ gold: c.gold - 100, xp: c.xp + 10 }), db)
    expect(await db.characters.get(ana)).toMatchObject({ gold: 0, xp: 55 })
    expect((await campaignCharacters(id, 'active', db)).map((c) => c.id)).toEqual([ana])
  })

  it('keeps XP at the level minimum and never takes back a checkmark of an earned perk', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    const ana = await createCharacter(id, { player: 'Ana', name: 'Bruta', classId: 'brute', level: 1 }, db)
    await updateCharacter(ana, () => ({ level: 2, xp: 60, checkmarks: 4 }), db)
    await updateCharacter(ana, () => ({ xp: 10, checkmarks: 1 }), db)
    expect(await db.characters.get(ana)).toMatchObject({ xp: 45, checkmarks: 3 })
  })

  it('advances a character below the prosperity level when the player asks', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    const ana = await createCharacter(id, { player: 'Ana', name: 'Bruta', classId: 'brute', level: 1 }, db)
    expect(await advanceToCampaignProsperity(ana, db)).toBe(false)
    await updateCampaign(id, () => ({ prosperityMarks: 9 }), db)
    expect(await advanceToCampaignProsperity(ana, db)).toBe(true)
    expect(await db.characters.get(ana)).toMatchObject({ level: 3, xp: 95 })
  })

  it('deletes a campaign with everything in it, leaving other campaigns and one-off fights', async () => {
    const db = freshDb()
    const id = await createCampaign('A', db)
    const other = await createCampaign('B', db)
    await createCharacter(id, { player: 'Ana', name: 'Bruta', classId: 'brute', level: 1 }, db)
    await addCampaignReveal(id, { kind: 'chest', id: '7' }, 'Cenário 1', db)
    await addCampaignReveal(other, { kind: 'chest', id: '7' }, 'Cenário 1', db)
    const setup = createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [] })
    await startRun(setup, id, db)
    await startRun(setup, undefined, db)
    await deleteCampaign(id, db)
    expect(await db.campaigns.count()).toBe(1)
    expect(await db.characters.count()).toBe(0)
    expect(await db.reveals.count()).toBe(1)
    expect(await db.runs.count()).toBe(1)
  })

  it('upgrading from v2 keeps settings and fights', async () => {
    const { Dexie } = await import('dexie')
    const name = `campaigns-test-upgrade-${counter++}`
    const old = new Dexie(name)
    old.version(1).stores({ settings: 'id' })
    old.version(2).stores({ runs: 'id, status, updatedAt, campaignId', runHistory: '++id, runId' })
    await old.table('settings').put({ id: 'device', font: 'classic' })
    await old.table('runs').put({ id: 'r1', status: 'active', createdAt: 1, updatedAt: 1, state: {} })
    old.close()
    const db = createDb(name)
    dbs.push(db)
    expect(await db.settings.get('device')).toMatchObject({ font: 'classic' })
    expect(await db.runs.get('r1')).toMatchObject({ status: 'active' })
    expect(await db.campaigns.count()).toBe(0)
  })
})

describe('levelling up', () => {
  it('needs the XP, raises the level by one and adds the chosen card', async () => {
    const db = freshDb()
    const campaign = await createCampaign('Teste', db)
    const id = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1 }, db)
    expect(await levelUpCharacter(id, '900', db)).toBe(false)
    await updateCharacter(id, () => ({ xp: 45 }), db)
    expect(await levelUpCharacter(id, '900', db)).toBe(true)
    expect(await getCharacter(id, db)).toMatchObject({ level: 2, xp: 45, cards: ['900'] })
  })

  it('adds a card only while one is missing for the level', async () => {
    const db = freshDb()
    const campaign = await createCampaign('Teste', db)
    const id = await createCharacter(campaign, { player: 'Ana', name: 'Bruto', classId: 'brute', level: 1 }, db)
    await addCharacterCard(id, '900', db)
    expect((await getCharacter(id, db))?.cards).toEqual([])
    await updateCharacter(id, () => ({ level: 2 }), db)
    await addCharacterCard(id, '900', db)
    await addCharacterCard(id, '901', db)
    expect((await getCharacter(id, db))?.cards).toEqual(['900'])
  })
})