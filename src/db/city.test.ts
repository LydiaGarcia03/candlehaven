import { afterEach, describe, expect, it } from 'vitest'
import { createCombat, endScenario } from '../rules/combat.ts'
import { decode, encode } from '../sync/wire.ts'
import { createBackup, importBackup, parseBackup } from './backup.ts'
import { createCampaign, createCharacter, updateCharacter } from './campaigns.ts'
import { donate, undoDonation, visitOf } from './city.ts'
import { createDb } from './database.ts'
import { applyEnding, undoEnding, type EndingPlan } from './ending.ts'
import { campaignEvents, revealEvent, startRunWithEvents } from './events.ts'
import { act } from './runs.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

const nothing: EndingPlan = { characters: [], chests: [], designs: [], scenarios: [], reputation: 0, prosperity: 0, cards: [], newScenarios: [] }

async function table() {
  const db = createDb(`city-test-${counter++}`)
  dbs.push(db)
  const campaign = await createCampaign('Teste', db)
  const add = (name: string) => createCharacter(campaign, { player: '', name, classId: 'brute', level: 1 }, db)
  const [ana, bia] = [await add('Ana'), await add('Bia')]
  const start = (characterId: string) =>
    startRunWithEvents(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ characterId, classId: 'brute', name: 'x', level: 1, maxHp: 10 }] }), campaign, [], db)
  /** Plays a scenario to a defeat and applies it: that is a new visit too. */
  const play = async (characterId: string) => {
    const run = await start(characterId)
    await act(run, 'fim', (s) => endScenario(s, 'defeat'), db)
    await applyEnding(run, nothing, db)
    return run
  }
  return { db, campaign, ana, bia, start, play, row: async (id: string) => (await db.characters.get(id))!, mesa: async () => (await db.campaigns.get(campaign))! }
}

describe('the visit to the city', () => {
  it('starts with each ending applied, and goes back with it', async () => {
    const { db, ana, play, mesa } = await table()
    expect(visitOf(await mesa())).toBe('')
    const first = await play(ana)
    expect((await mesa()).visit).toEqual({ id: first, scenarioId: '1' })
    const second = await play(ana)
    expect(visitOf(await mesa())).toBe(second)
    expect(await undoEnding(second, db)).toBe(true)
    expect(visitOf(await mesa())).toBe(first)
    expect(await undoEnding(first, db)).toBe(true)
    expect('visit' in (await mesa())).toBe(false)
  })

  it('an event remembers the visit it was read in', async () => {
    const { db, campaign, ana, play } = await table()
    const visit = await play(ana)
    await revealEvent(campaign, 'city-901-B', {}, db)
    expect((await campaignEvents(campaign, db))[0]?.visit).toBe(visit)
  })
})

describe('donations', () => {
  it('10 gold once per visit, taken back whole', async () => {
    const { db, ana, bia, row, mesa } = await table()
    const before = await row(ana)
    expect(await donate(ana, db)).toBe(true)
    expect(await donate(ana, db)).toBe(false)
    expect(await row(ana)).toMatchObject({ gold: 20, blessings: 2 })
    expect((await mesa()).donations).toBe(10)
    await updateCharacter(bia, () => ({ gold: 9 }), db)
    expect(await donate(bia, db)).toBe(false)
    expect(await undoDonation(ana, db)).toBe(true)
    expect({ ...(await row(ana)), updatedAt: 0 }).toEqual({ ...before, updatedAt: 0 })
    expect((await mesa()).donations).toBe(0)
  })

  it('the blessings wait for the donor to play, and then the donation stays', async () => {
    const { db, ana, bia, play, start, row, mesa } = await table()
    await donate(ana, db)
    // Bia went alone: Ana's cards still wait, and it is a new visit.
    await play(bia)
    expect((await row(ana)).blessings).toBe(2)
    expect(await undoDonation(ana, db)).toBe(false)
    expect(await donate(ana, db)).toBe(true)
    expect((await row(ana)).blessings).toBe(4)
    await start(ana)
    expect((await row(ana)).blessings).toBeUndefined()
    expect(await undoDonation(ana, db)).toBe(false)
    expect((await mesa()).donations).toBe(20)
  })

  it('goes through a backup and to another phone', async () => {
    const { db, campaign, ana, play, row, mesa } = await table()
    await play(ana)
    await donate(ana, db)
    const parsed = parseBackup(JSON.stringify(await createBackup(db)))
    if (!parsed.ok) throw new Error('backup refused')
    const other = createDb(`city-test-${counter++}`)
    dbs.push(other)
    await importBackup(parsed.backup, other)
    expect(await other.characters.get(ana)).toEqual(await row(ana))
    expect((await other.campaigns.get(campaign))?.visit).toEqual((await mesa()).visit)

    const [there, mesaThere] = [encode('character', await row(ana))!, encode('campaign', await mesa())!]
    expect(decode('character', there, campaign, undefined, 1)).toMatchObject({ donatedIn: visitOf(await mesa()), blessings: 2, gold: 20 })
    expect(decode('campaign', mesaThere, campaign, undefined, 1)).toMatchObject({ donations: 10, visit: (await mesa()).visit })
  })
})
