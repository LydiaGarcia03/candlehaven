import { afterEach, expect, it } from 'vitest'
import { retirementOpeningId } from '../rules/openings.ts'
import { createCombat } from '../rules/combat.ts'
import { decode, encode } from '../sync/wire.ts'
import { createBackup, parseBackup } from './backup.ts'
import { createCampaign, createCharacter, setPlayerNumber, updateCampaign, updateCharacter } from './campaigns.ts'
import { createDb } from './database.ts'
import { openNow } from './openings.ts'
import { retire, undoRetirement } from './retirement.ts'
import { startRun } from './runs.ts'
import { buyItem } from './shop.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

// Made-up item, quest, box and events.
const boots = { id: '901', cost: 10, count: 1, unlockProsperity: 1 }
const gives = { target: { kind: 'class' as const, id: 'box-z' }, events: ['city-901', 'road-901'] }

async function table() {
  const db = createDb(`retirement-test-${counter++}`)
  dbs.push(db)
  const campaign = await createCampaign('Teste', db)
  const hero = await createCharacter(campaign, { player: 'Ana', name: 'Bruna', classId: 'brute', level: 1, personalQuest: 'made-up-quest' }, db)
  await buyItem(hero, boots, db)
  await updateCharacter(hero, () => ({ equipped: ['901'] }), db)
  await setPlayerNumber(hero, 2, db)
  await updateCampaign(campaign, () => ({ prosperityMarks: 3 }), db)
  const row = async (id = hero) => (await db.characters.get(id))!
  const marks = async () => (await db.campaigns.get(campaign))!.prosperityMarks
  return { db, campaign, hero, row, marks }
}

it('gives everything back to the city, once, and can be taken back', async () => {
  const { db, hero, row, marks } = await table()
  const before = await row()
  expect(await retire(hero, gives, db)).toBe(true)
  expect(await retire(hero, gives, db)).toBe(false)
  expect(await row()).toMatchObject({ status: 'retired', gold: 0, items: [], retirement: { gold: 20, items: ['901'], ...gives } })
  expect(await row()).not.toHaveProperty('equipped')
  expect(await marks()).toBe(4)
  expect(await undoRetirement(hero, [boots], db)).toBeUndefined()
  expect({ ...(await row()), updatedAt: 0 }).toEqual({ ...before, updatedAt: 0 })
  expect(await marks()).toBe(3)
})

it('waits for the end of the fight', async () => {
  const { db, campaign, hero, row } = await table()
  await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ classId: 'brute', name: 'Bruna', level: 1, maxHp: 10 }] }), campaign, db)
  expect(await retire(hero, gives, db)).toBe(false)
  expect((await row()).status).toBe('active')
})

it('adds the event cards only the first time the class retires', async () => {
  const { db, campaign, hero, row } = await table()
  await retire(hero, gives, db)
  const second = await createCharacter(campaign, { player: 'Bia', name: 'Outra', classId: 'brute', level: 1 }, db)
  await retire(second, gives, db)
  expect((await row(second)).retirement?.events).toEqual([])
})

it('frees the player number, and undoing does not take it from whoever has it now', async () => {
  const { db, campaign, hero, row } = await table()
  await retire(hero, gives, db)
  const other = await createCharacter(campaign, { player: 'Bia', name: 'Outra', classId: 'brute', level: 1 }, db)
  await setPlayerNumber(other, 2, db)
  expect((await row(other)).playerNumber).toBe(2)
  await undoRetirement(hero, [boots], db)
  expect(await row()).not.toHaveProperty('playerNumber')
})

it('closes the box again, unless someone plays what was inside', async () => {
  const { db, campaign, hero, row } = await table()
  await retire(hero, gives, db)
  const box = { id: retirementOpeningId(hero), target: gives.target, already: false, events: [] }
  await openNow(campaign, box, db)
  const other = await createCharacter(campaign, { player: 'Bia', name: 'Outra', classId: 'box-z', level: 1 }, db)
  expect(await undoRetirement(hero, [boots], db)).toBe('class')
  expect((await row()).status).toBe('retired')
  await db.characters.delete(other)
  expect(await undoRetirement(hero, [boots], db)).toBeUndefined()
  expect(await db.reveals.count()).toBe(0)
})

it('is not taken back over the next character or an item already bought', async () => {
  const { db, campaign, hero } = await table()
  await retire(hero, gives, db)
  const other = await createCharacter(campaign, { player: 'Bia', name: 'Outra', classId: 'brute', level: 1 }, db)
  await buyItem(other, boots, db)
  expect(await undoRetirement(hero, [boots], db)).toBe('item')
  await createCharacter(campaign, { player: 'Ana', name: 'Nova', classId: 'brute', level: 1, retiredBefore: 1 }, db)
  expect(await undoRetirement(hero, [boots], db)).toBe('next')
})

it('goes through a backup and to another phone, but never with the quest', async () => {
  const { db, campaign, hero, row } = await table()
  await retire(hero, gives, db)
  expect(parseBackup(JSON.stringify(await createBackup(db))).ok).toBe(true)
  const sent = encode('character', await row())!
  expect(JSON.stringify(sent)).not.toContain('made-up-quest')
  expect(decode('character', sent, campaign, undefined, 1).retirement).toEqual((await row()).retirement)
})
