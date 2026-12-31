import { afterEach, describe, expect, it } from 'vitest'
import { createCombat, endScenario } from '../rules/combat.ts'
import type { ChestGains } from '../rules/chest-rewards.ts'
import { createBackup, importBackup, parseBackup, summarize, undoImport } from './backup.ts'
import { campaignDiscoveries, createCampaign, createCharacter, updateCharacter } from './campaigns.ts'
import { createDb } from './database.ts'
import { applyEnding, chooseEnding, undoEnding, type EndingPlan } from './ending.ts'
import { act, archiveRun, currentRun, startRun, undo } from './runs.ts'
import { buyItem } from './shop.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

// Made-up items and rewards: no game content.
const cloak = { id: '4', cost: 25, count: 2 }
const gains = (over: Partial<ChestGains> = {}): ChestGains => ({ gold: 0, xp: 0, checkmarks: 0, items: [], designs: [], scenarios: [], ...over })

async function table(outcome: 'victory' | 'defeat' = 'victory') {
  const db = createDb(`ending-test-${counter++}`)
  dbs.push(db)
  const campaign = await createCampaign('Teste', db)
  const add = (name: string) => createCharacter(campaign, { player: '', name, classId: 'brute', level: 1 }, db)
  const [ana, bia] = [await add('Ana'), await add('Bia')]
  const heroes = [ana, bia].map((characterId) => ({ characterId, classId: 'brute', name: characterId, level: 1, maxHp: 10 }))
  const run = await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes }), campaign, db)
  await act(run, 'fim', (s) => endScenario(s, outcome), db)
  const plan: EndingPlan = {
    characters: [
      { characterId: ana, gains: gains({ gold: 10, xp: 50, checkmarks: 1, items: ['4'] }) },
      { characterId: bia, gains: gains({ gold: 4, xp: 6 }) },
    ],
    chests: [{ id: '8', characterId: bia, gains: gains({ gold: 5, items: ['4'] }) }],
    designs: ['9'],
    scenarios: ['30'],
    reputation: 1,
    prosperity: 2,
    cards: [cloak, { id: '9', cost: 10, count: 3 }],
    newScenarios: ['30'],
  }
  const row = async (id: string) => (await db.characters.get(id))!
  return { db, campaign, ana, bia, run, plan, row }
}

describe('applying the end of a scenario', () => {
  it('gives everything at once, only once', async () => {
    const { db, campaign, ana, bia, run, plan, row } = await table()
    expect(await applyEnding(run, plan, db)).toMatchObject({ chests: ['8'], newScenarios: ['30'] })
    expect(await applyEnding(run, plan, db)).toBeUndefined()
    expect(await row(ana)).toMatchObject({ gold: 40, xp: 50, checkmarks: 1, items: ['4'] })
    // One copy from the chest and one from the scenario: each keeps theirs.
    expect(await row(bia)).toMatchObject({ gold: 39, xp: 6, items: ['4'] })
    expect(await db.campaigns.get(campaign)).toMatchObject({ reputation: 1, prosperityMarks: 2 })
    const found = await campaignDiscoveries(campaign, db)
    expect(found.completedScenarios).toEqual(['1'])
    expect(new Set(found.reveals.map((r) => `${r.kind}:${r.id}`))).toEqual(new Set(['chest:8', 'item:4', 'item:9', 'scenario:30']))
  })

  it('takes everything back and can be applied again', async () => {
    const { db, campaign, ana, bia, run, plan, row } = await table()
    await applyEnding(run, plan, db)
    expect(await undo(run, db)).toBeUndefined()
    expect(await undoEnding(run, db)).toBe(true)
    expect(await row(ana)).toMatchObject({ gold: 30, xp: 0, checkmarks: 0, items: [] })
    expect(await row(bia)).toMatchObject({ gold: 30, items: [] })
    expect(await db.campaigns.get(campaign)).toMatchObject({ reputation: 0, prosperityMarks: 0 })
    expect(await db.reveals.count()).toBe(0)
    expect(await db.scenarioProgress.count()).toBe(0)
    expect(await undo(run, db)).toBe('fim')
    await act(run, 'fim', (s) => endScenario(s, 'victory'), db)
    expect(await applyEnding(run, plan, db)).toBeDefined()
  })

  it('refuses to take back what was already spent, changing nothing', async () => {
    const { db, ana, bia, run, plan, row } = await table()
    await applyEnding(run, plan, db)
    await buyItem(ana, { id: '9', cost: 10, count: 3 }, db)
    expect(await undoEnding(run, db)).toBe(false)
    expect(await row(bia)).toMatchObject({ gold: 39 })
  })

  it('a defeat does not win the scenario', async () => {
    const { db, campaign, run, plan } = await table('defeat')
    await applyEnding(run, plan, db)
    expect((await campaignDiscoveries(campaign, db)).completedScenarios).toEqual([])
  })

  it('a one-off fight goes to a campaign only when told, and back', async () => {
    const { db, campaign, ana, plan, row } = await table()
    const heroes = [{ characterId: ana, classId: 'brute', name: 'Ana', level: 1, maxHp: 10 }]
    const run = await startRun(createCombat({ scenarioId: '50', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes }), undefined, db)
    await act(run, 'fim', (s) => endScenario(s, 'victory'), db)
    const own: EndingPlan = { ...plan, characters: [plan.characters[0]!], chests: [] }
    expect(await applyEnding(run, own, db)).toBeUndefined()
    expect(await row(ana)).toMatchObject({ gold: 30, xp: 0 })

    expect(await applyEnding(run, { ...own, into: campaign }, db)).toMatchObject({ campaignId: campaign })
    expect(await row(ana)).toMatchObject({ gold: 40, xp: 50 })
    const found = await campaignDiscoveries(campaign, db)
    expect(found.completedScenarios).toEqual(['50'])
    // Not one of the campaign's fights: a shared campaign does not send it.
    expect((await db.runs.get(run))?.campaignId).toBeUndefined()

    expect(await undoEnding(run, db)).toBe(true)
    expect(await row(ana)).toMatchObject({ gold: 30, xp: 0 })
    expect(await db.reveals.count()).toBe(0)
    expect((await db.runs.get(run))?.applied).toBeUndefined()
  })

  it('casual mode gives XP, gold and chests, but neither wins the scenario nor starts a visit to the city', async () => {
    const { db, campaign, ana, bia, run, plan, row } = await table()
    await applyEnding(run, plan, db)
    const visit = (await db.campaigns.get(campaign))?.visit
    const progress = await db.scenarioProgress.toArray()

    // The same scenario again, as a one-off: its rewards are not in the plan.
    const heroes = [{ characterId: ana, classId: 'brute', name: 'Ana', level: 1, maxHp: 10 }]
    const again = await startRun(createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes }), undefined, db)
    await act(again, 'fim', (s) => endScenario(s, 'victory'), db)
    const casual: EndingPlan = {
      into: campaign,
      characters: [{ characterId: ana, gains: gains({ gold: 6, xp: 8, checkmarks: 1 }) }],
      // Chest 8 was already taken in the first fight; chest 9 was not.
      chests: [
        { id: '8', characterId: ana, gains: gains({ gold: 5 }) },
        { id: '9', characterId: ana, gains: gains({ gold: 7 }) },
      ],
      designs: [],
      scenarios: [],
      reputation: 0,
      prosperity: 0,
      cards: [],
      newScenarios: [],
    }
    // Without saying it is casual, a scenario already won is refused.
    expect(await applyEnding(again, casual, db)).toBeUndefined()
    expect(await applyEnding(again, { ...casual, casual: true }, db)).toMatchObject({ casual: true, chests: ['9'] })
    expect(await row(ana)).toMatchObject({ gold: 53, xp: 58, checkmarks: 2 })
    expect(await row(bia)).toMatchObject({ gold: 39 })
    expect(await db.campaigns.get(campaign)).toMatchObject({ reputation: 1, prosperityMarks: 2, visit })
    expect(await db.scenarioProgress.toArray()).toEqual(progress)

    expect(await undoEnding(again, db)).toBe(true)
    expect(await row(ana)).toMatchObject({ gold: 40, xp: 50, checkmarks: 1 })
    expect(await db.campaigns.get(campaign)).toMatchObject({ visit })
    expect(await db.scenarioProgress.toArray()).toEqual(progress)
  })

  it('keeps the choices, and a fight still to apply comes back after another one', async () => {
    const { db, campaign, run } = await table()
    await chooseEnding(run, (c) => ({ marks: { ...c.marks, 'hero-1': 2 } }), db)
    expect((await db.runs.get(run))?.choices?.marks).toEqual({ 'hero-1': 2 })
    const next = await startRun(createCombat({ scenarioId: '2', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [] }), campaign, db)
    expect((await currentRun(db))?.id).toBe(next)
    await archiveRun(next, db)
    expect((await currentRun(db))?.id).toBe(run)
  })
})

describe('backup', () => {
  it('goes to a file and back, on another device, and can be undone', async () => {
    const { db, run, plan, ana } = await table()
    await applyEnding(run, plan, db)
    // A perk never marked leaves a hole in the array.
    const perks: number[] = []
    perks[2] = 1
    await updateCharacter(ana, () => ({ perks }), db)
    const parsed = parseBackup(JSON.stringify(await createBackup(db)))
    if (!parsed.ok) throw new Error(parsed.reason)
    expect(summarize(parsed.backup)).toEqual({ campaigns: 1, characters: 2, won: 1 })

    const other = await table()
    await importBackup(parsed.backup, other.db)
    expect(await other.db.characters.get(ana)).toMatchObject({ gold: 40, perks: [0, 0, 1] })
    expect(await other.db.characters.get(other.ana)).toBeUndefined()
    expect(await other.db.runs.get(run)).toEqual(await db.runs.get(run))
    expect(await undoImport(other.db)).toBe(true)
    expect(await other.db.characters.get(other.ana)).toMatchObject({ gold: 30 })
    expect(await undo(other.run, other.db)).toBe('fim')
    expect(await undoImport(other.db)).toBe(false)
  })

  it('still opens a version 1 file, giving the discoveries their IDs', async () => {
    const { db, run, plan } = await table()
    await applyEnding(run, plan, db)
    const file = await createBackup(db)
    const rowOf = new Map(file.reveals.map((r) => [r.syncId, r.id]))
    const old = JSON.parse(JSON.stringify({ ...file, schemaVersion: 1 })) as { reveals: { syncId?: string }[]; runs: { applied: { revealsAdded: unknown[] } }[] }
    old.runs[0]!.applied.revealsAdded = old.runs[0]!.applied.revealsAdded.map((id) => rowOf.get(id as string))
    for (const r of old.reveals) delete r.syncId
    const parsed = parseBackup(JSON.stringify(old))
    if (!parsed.ok) throw new Error(parsed.reason)
    const other = await table()
    await importBackup(parsed.backup, other.db)
    expect(await undoEnding(run, other.db)).toBe(true)
    expect(await other.db.reveals.count()).toBe(0)
  })

  it('refuses what is not a whole backup, saying why', async () => {
    const { db } = await table()
    const good = await createBackup(db)
    expect(parseBackup('não é json')).toEqual({ ok: false, reason: 'notBackup' })
    expect(parseBackup('{"a":1}')).toEqual({ ok: false, reason: 'notBackup' })
    expect(parseBackup(JSON.stringify({ ...good, schemaVersion: 99 }))).toEqual({ ok: false, reason: 'newer' })
    expect(parseBackup(JSON.stringify({ ...good, characters: [{ id: 'x' }] }))).toEqual({ ok: false, reason: 'damaged' })
    // Characters of a campaign that is not in the file.
    expect(parseBackup(JSON.stringify({ ...good, campaigns: [] }))).toEqual({ ok: false, reason: 'damaged' })
  })
})
