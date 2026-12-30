import { afterEach, expect, it } from 'vitest'
import type { Opening } from '../rules/openings.ts'
import { decode, encode } from '../sync/wire.ts'
import { createBackup, parseBackup } from './backup.ts'
import { campaignDiscoveries, createCampaign, createCharacter } from './campaigns.ts'
import { createDb } from './database.ts'
import { boxOpening, openNow, undoOpening } from './openings.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

async function table() {
  const db = createDb(`openings-test-${counter++}`)
  dbs.push(db)
  const campaign = await createCampaign('Teste', db)
  return { db, campaign, mesa: async () => (await db.campaigns.get(campaign))!, reveals: async () => (await campaignDiscoveries(campaign, db)).reveals }
}

// Made-up boxes: no game content.
const box: Opening = { id: 'made-up', reason: { type: 'reputation', value: 10 }, target: { kind: 'class', id: 'box-z' }, already: false, events: ['city-901'], achievement: 'global:made-up' }

it('opens once, and takes it all back', async () => {
  const { db, campaign, mesa, reveals } = await table()
  expect(await openNow(campaign, box, db)).toBe(true)
  expect(await openNow(campaign, box, db)).toBe(false)
  expect(await reveals()).toEqual([{ kind: 'class', id: 'box-z' }, { kind: 'achievement', id: 'global:made-up' }])
  expect(await undoOpening(campaign, box.id, db)).toBe(true)
  expect(await reveals()).toEqual([])
  expect('opened' in (await mesa())).toBe(false)
})

it('a box already open reveals nothing, and undoing it leaves the first one alone', async () => {
  const { db, campaign, reveals } = await table()
  await openNow(campaign, boxOpening('box-z'), db)
  await openNow(campaign, { ...box, already: true, achievement: 'global:other' }, db)
  await undoOpening(campaign, box.id, db)
  expect(await reveals()).toEqual([{ kind: 'class', id: 'box-z' }])
})

it('stays when someone already plays the class', async () => {
  const { db, campaign, reveals } = await table()
  await openNow(campaign, box, db)
  await createCharacter(campaign, { player: '', name: 'Ana', classId: 'box-z', level: 1 }, db)
  expect(await undoOpening(campaign, box.id, db)).toBe(false)
  expect(await reveals()).toHaveLength(2)
})

it('goes through a backup and to another phone', async () => {
  const { db, campaign, mesa } = await table()
  await openNow(campaign, box, db)
  expect(parseBackup(JSON.stringify(await createBackup(db))).ok).toBe(true)
  const { opened } = await mesa()
  expect(decode('campaign', encode('campaign', await mesa())!, campaign, undefined, 1).opened).toEqual(opened)
})
