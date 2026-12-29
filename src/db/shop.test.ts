import { afterEach, describe, expect, it } from 'vitest'
import { chestGains } from '../rules/chest-rewards.ts'
import { addCampaignReveal, campaignDiscoveries, createCampaign, createCharacter, updateCampaign, updateCharacter } from './campaigns.ts'
import { createDb } from './database.ts'
import { applyCampaignChest, buyItem, sellItem, undoBuy, undoCampaignChest, undoSell } from './shop.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

// Made-up items and chests: no game content.
const boots = { id: '1', cost: 20, count: 2, unlockProsperity: 1 }
const cloak = { id: '4', cost: 25, count: 1 }

async function table() {
  const db = createDb(`shop-test-${counter++}`)
  dbs.push(db)
  const campaign = await createCampaign('Teste', db)
  const add = (name: string) => createCharacter(campaign, { player: '', name, classId: 'brute', level: 1 }, db)
  const [ana, bia, caio] = [await add('Ana'), await add('Bia'), await add('Caio')]
  const row = async (id: string) => (await db.characters.get(id))!
  return { db, campaign, ana, bia, caio, row }
}

describe('shop', () => {
  it('buys at the reputation price and takes it back', async () => {
    const { db, campaign, ana, row } = await table()
    await updateCampaign(campaign, () => ({ reputation: 4 }), db)
    expect(await buyItem(ana, boots, db)).toEqual({ price: 19 })
    expect(await row(ana)).toMatchObject({ gold: 11, items: ['1'] })
    expect(await buyItem(ana, boots, db)).toEqual({ refused: 'owned' })
    expect(await undoBuy(ana, '1', 19, db)).toBe(true)
    expect(await row(ana)).toMatchObject({ gold: 30, items: [] })
    expect(await undoBuy(ana, '1', 19, db)).toBe(false)
  })

  it('runs out of copies, and a sale brings one back for half the price', async () => {
    const { db, ana, bia, caio, row } = await table()
    await buyItem(ana, boots, db)
    await buyItem(bia, boots, db)
    expect(await buyItem(caio, boots, db)).toEqual({ refused: 'soldOut' })
    expect(await sellItem(ana, boots, db)).toBe(10)
    expect(await row(ana)).toMatchObject({ gold: 20, items: [] })
    expect(await buyItem(caio, boots, db)).toEqual({ price: 20 })
    // Caio has Ana's copy now: her sale cannot be taken back.
    expect(await undoSell(ana, boots, 10, db)).toBe(false)
    await sellItem(caio, boots, db)
    expect(await undoSell(ana, boots, 10, db)).toBe(true)
  })

  it('does not sell what the campaign has not discovered', async () => {
    const { db, ana } = await table()
    await updateCharacter(ana, () => ({ gold: 100 }), db)
    expect(await buyItem(ana, cloak, db)).toEqual({ refused: 'soldOut' })
  })
})

describe('chests applied to the campaign', () => {
  const gains = chestGains([
    { type: 'item', value: '4' },
    { type: 'gold', value: '5' },
    { type: 'scenario', value: '30' },
  ])

  it('needs the chest opened, applies once and can be undone', async () => {
    const { db, campaign, ana, row } = await table()
    expect(await applyCampaignChest(campaign, '8', ana, gains, [cloak], db)).toBeUndefined()
    await addCampaignReveal(campaign, { kind: 'chest', id: '8' }, 'scenario:1', db)
    await applyCampaignChest(campaign, '8', ana, gains, [cloak], db)
    expect(await applyCampaignChest(campaign, '8', ana, gains, [cloak], db)).toBeUndefined()
    expect(await row(ana)).toMatchObject({ gold: 35, items: ['4'] })
    expect((await campaignDiscoveries(campaign, db)).reveals).toEqual([
      { kind: 'chest', id: '8' },
      { kind: 'item', id: '4' },
      { kind: 'scenario', id: '30' },
    ])
    expect(await undoCampaignChest(campaign, '8', db)).toBe(true)
    expect(await row(ana)).toMatchObject({ gold: 30, items: [] })
    expect((await campaignDiscoveries(campaign, db)).reveals).toEqual([{ kind: 'chest', id: '8' }])
  })

  it('sells the item at once when whoever opened it already has one', async () => {
    const { db, campaign, ana, row } = await table()
    await buyItem(ana, boots, db)
    await addCampaignReveal(campaign, { kind: 'chest', id: '9' }, 'scenario:1', db)
    const applied = await applyCampaignChest(campaign, '9', ana, chestGains([{ type: 'item', value: '1' }]), [boots], db)
    expect(applied).toMatchObject({ items: [], sold: ['1'], gold: 10 })
    expect(await row(ana)).toMatchObject({ gold: 20, items: ['1'] })
  })

  it('without a character the item goes to the shop; once bought, the chest cannot be undone', async () => {
    const { db, campaign, bia, row } = await table()
    await addCampaignReveal(campaign, { kind: 'chest', id: '8' }, 'scenario:1', db)
    await applyCampaignChest(campaign, '8', undefined, gains, [cloak], db)
    expect(await buyItem(bia, cloak, db)).toEqual({ price: 25 })
    expect(await row(bia)).toMatchObject({ gold: 5, items: ['4'] })
    expect(await undoCampaignChest(campaign, '8', db)).toBe(false)
    await sellItem(bia, cloak, db)
    expect(await undoCampaignChest(campaign, '8', db)).toBe(true)
  })

  it('does not take back gold already spent', async () => {
    const { db, campaign, ana } = await table()
    await addCampaignReveal(campaign, { kind: 'chest', id: '8' }, 'scenario:1', db)
    await applyCampaignChest(campaign, '8', ana, chestGains([{ type: 'gold', value: '15' }]), [], db)
    await updateCharacter(ana, () => ({ gold: 3 }), db)
    expect(await undoCampaignChest(campaign, '8', db)).toBe(false)
  })
})
