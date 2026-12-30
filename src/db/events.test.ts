import { afterEach, describe, expect, it } from 'vitest'
import { createCombat } from '../rules/combat.ts'
import { NO_NEXT, type EventPlan } from '../rules/events.ts'
import { createBackup, importBackup, parseBackup } from './backup.ts'
import { campaignDiscoveries, createCampaign, createCharacter, updateCharacter } from './campaigns.ts'
import { createDb } from './database.ts'
import { applyEvent, campaignEvents, chooseEvent, forgetEvent, readOtherOption, revealEvent, startRunWithEvents, undoEvent, waitingEvents } from './events.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

// Made-up cards, items and people: no game content.
const CARD = 'city-901-B'
const cards = [{ id: '4', cost: 25, count: 2 }]
const none = { gold: 0, xp: 0, checkmarks: 0, items: [], designs: [], scenarios: [] }

async function table() {
  const db = createDb(`events-test-${counter++}`)
  dbs.push(db)
  const campaign = await createCampaign('Teste', db)
  const add = (name: string) => createCharacter(campaign, { player: '', name, classId: 'brute', level: 1 }, db)
  const [ana, bia] = [await add('Ana'), await add('Bia')]
  const plan: EventPlan = {
    characters: [
      { characterId: ana, loseGold: 100, loseCheckmarks: 2, handOver: [], gains: { ...none, xp: 5, items: ['4'] } },
      { characterId: bia, loseGold: 5, loseCheckmarks: 0, handOver: [], gains: { ...none, gold: 10 } },
    ],
    reputation: -1,
    prosperity: 1,
    achievements: ['party:made-up'],
    designs: [],
    scenarios: ['30'],
    next: { ...NO_NEXT, conditions: ['poison'], damage: 2 },
    table: { events: [], randomDesigns: 0, card: 'remove' },
    outcomes: [[0]],
  }
  return { db, campaign, ana, bia, plan, row: async (id: string) => (await db.characters.get(id))! }
}

const fight = (characterId: string) => createCombat({ scenarioId: '1', mode: 'tracking', level: 1, difficulty: 'normal', solo: false, heroes: [{ characterId, classId: 'brute', name: 'Ana', level: 1, maxHp: 10 }] })

describe('events in the campaign', () => {
  it('applies everything once, and takes it all back', async () => {
    const { db, campaign, ana, bia, plan, row } = await table()
    await updateCharacter(ana, () => ({ checkmarks: 4 }), db)
    await revealEvent(campaign, CARD, {}, db)
    const before = await createBackup(db)
    expect(await applyEvent(campaign, CARD, plan, cards, db)).toMatchObject({ scenarios: ['30'], party: [ana, bia] })
    expect(await applyEvent(campaign, CARD, plan, cards, db)).toBeUndefined()
    expect(await row(ana)).toMatchObject({ gold: 0, xp: 5, checkmarks: 3, items: ['4'] })
    expect(await row(bia)).toMatchObject({ gold: 35 })
    expect(await db.campaigns.get(campaign)).toMatchObject({ reputation: -1, prosperityMarks: 1 })
    const { reveals } = await campaignDiscoveries(campaign, db)
    expect(new Set(reveals.map((r) => `${r.kind}:${r.id}`))).toEqual(new Set([`eventOutcome:${CARD}`, 'item:4', 'scenario:30', 'achievement:party:made-up']))

    expect(await undoEvent(campaign, CARD, db)).toBe(true)
    const after = await createBackup(db)
    const strip = (x: unknown) => JSON.stringify(x).replace(/"(updatedAt|exportedAt)":[^,}]+/g, '')
    expect(strip(after)).toBe(strip(before))
  })

  it('refuses to take back when something moved, or a fight already used what it left', async () => {
    const { db, campaign, ana, bia, plan } = await table()
    await revealEvent(campaign, CARD, {}, db)
    await applyEvent(campaign, CARD, plan, cards, db)
    await updateCharacter(bia, () => ({ gold: 1 }), db)
    expect(await undoEvent(campaign, CARD, db)).toBe(false)
    await updateCharacter(bia, () => ({ gold: 35 }), db)

    expect((await waitingEvents(campaign, db)).map((r) => r.contentId)).toEqual([CARD])
    const run = await startRunWithEvents(fight(ana), campaign, [CARD], db)
    expect(await waitingEvents(campaign, db)).toEqual([])
    expect((await campaignEvents(campaign, db))[0]?.applied?.usedIn).toBe(run)
    expect(await undoEvent(campaign, CARD, db)).toBe(false)
  })

  it('a card drawn again starts over, and only its last option counts', async () => {
    const { db, campaign, plan } = await table()
    await revealEvent(campaign, CARD, {}, db)
    await chooseEvent(campaign, CARD, () => ({ loot: { '4#1': 'x' } }), db)
    await applyEvent(campaign, CARD, plan, cards, db)
    expect(await forgetEvent(campaign, CARD, db)).toBe(false)
    await revealEvent(campaign, CARD, { ghost: true }, db)
    const [again] = await campaignEvents(campaign, db)
    expect(again?.applied).toBeUndefined()
    expect(again?.choices).toEqual({ away: { ghost: true }, loot: {}, pick: {} })
    expect(await db.reveals.filter((r) => r.kind === 'eventOutcome').count()).toBe(1)
  })

  it('the option another one sends to is not an event of its own, and leaves with it', async () => {
    const { db, campaign } = await table()
    await revealEvent(campaign, CARD, {}, db)
    await readOtherOption(campaign, CARD, 'A', db)
    expect((await campaignEvents(campaign, db)).map((r) => r.contentId)).toEqual([CARD])
    expect((await campaignDiscoveries(campaign, db)).reveals.map((r) => r.id)).toEqual([CARD, 'city-901-A'])
    expect(await forgetEvent(campaign, CARD, db)).toBe(true)
    expect(await db.reveals.count()).toBe(0)
  })

  it('goes through a backup whole', async () => {
    const { db, campaign, plan } = await table()
    await revealEvent(campaign, CARD, {}, db)
    await applyEvent(campaign, CARD, plan, cards, db)
    const parsed = parseBackup(JSON.stringify(await createBackup(db)))
    if (!parsed.ok) throw new Error('backup refused')
    const other = createDb(`events-test-${counter++}`)
    dbs.push(other)
    await importBackup(parsed.backup, other)
    expect((await waitingEvents(campaign, other))[0]?.applied?.next).toMatchObject({ conditions: ['poison'], damage: 2 })
  })
})
