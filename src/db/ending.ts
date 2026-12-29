/** Applying the end of a scenario to its campaign, all at once, and taking it all back. */
import { addProsperity, clampReputation } from '../rules/campaign.ts'
import type { ChestGains } from '../rules/chest-rewards.ts'
import { NO_CHOICES, type EndingChoices } from '../rules/ending.ts'
import type { SupplyItem } from '../rules/items.ts'
import { db as defaultDb, type CandlehavenDb, type CharacterRow, type CharacterSnapshot, type EndingApplied } from './database.ts'
import { newReveal } from './reveal-ids.ts'
import { applyChestInside, giveGains } from './shop.ts'

/** Records one choice of the table before applying. */
export async function chooseEnding(runId: string, change: (choices: EndingChoices) => Partial<EndingChoices>, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.runs, async () => {
    const run = await db.runs.get(runId)
    if (!run || run.applied) return
    const choices = run.choices ?? NO_CHOICES
    await db.runs.put({ ...run, choices: { ...choices, ...change(choices) } })
  })
}

export interface EndingPlan {
  characters: { characterId: string; gains: ChestGains }[]
  chests: { id: string; characterId: string | undefined; gains: ChestGains }[]
  designs: string[]
  scenarios: string[]
  reputation: number
  prosperity: number
  /** The cards of every item above. */
  cards: readonly SupplyItem[]
  /** Scenarios that enter the list with this ending, for the summary. */
  newScenarios: string[]
}

const snapshot = (c: CharacterRow): CharacterSnapshot => ({
  id: c.id,
  level: c.level,
  xp: c.xp,
  gold: c.gold,
  checkmarks: c.checkmarks,
  perks: [...c.perks],
  items: [...c.items],
})

/** Snapshots as text, whatever the order of the items or the holes in the perks: a shared campaign may reorder them. */
const comparable = (list: readonly CharacterSnapshot[]) =>
  JSON.stringify(
    [...list]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((c) => [
        [c.id, c.level, c.xp, c.gold, c.checkmarks],
        [...c.items].sort(),
        Array.from(c.perks, (n) => n ?? 0).flatMap((n, i) => (n > 0 ? [[i, n]] : [])),
      ]),
  )

const scope = (db: CandlehavenDb) => [db.campaigns, db.characters, db.reveals, db.scenarioProgress, db.runs]

const charactersOf = async (db: CandlehavenDb, campaignId: string) =>
  (await db.characters.where('campaignId').equals(campaignId).toArray()).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))

/** Applies an ended campaign fight once. Undefined if it is not ended, is a one-off or was already applied. */
export async function applyEnding(runId: string, plan: EndingPlan, db: CandlehavenDb = defaultDb): Promise<EndingApplied | undefined> {
  return db.transaction('rw', scope(db), async () => {
    const run = await db.runs.get(runId)
    const campaign = run?.campaignId === undefined ? undefined : await db.campaigns.get(run.campaignId)
    if (!run || !campaign || run.state.phase !== 'ended' || run.applied) return undefined
    const campaignId = campaign.id
    const { scenarioId } = run.state
    const now = Date.now()
    const revealIds = async () => (await db.reveals.where('campaignId').equals(campaignId).toArray()).map((r) => r.syncId)
    const before = (await charactersOf(db, campaignId)).map(snapshot)
    const revealsBefore = new Set(await revealIds())

    const chests: string[] = []
    for (const chest of plan.chests) {
      const known = await db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, 'chest', chest.id]).first()
      if (known?.applied) continue
      if (!known) await db.reveals.add(newReveal({ campaignId, kind: 'chest', contentId: chest.id, at: now, origin: `scenario:${scenarioId}` }))
      await applyChestInside(db, campaignId, chest.id, chest.characterId, chest.gains, plan.cards)
      chests.push(chest.id)
    }
    const sold: EndingApplied['sold'] = []
    for (const { characterId, gains } of plan.characters) {
      const given = await giveGains(db, campaignId, `scenario:${scenarioId}`, characterId, gains, plan.cards)
      for (const item of given.sold) sold.push({ characterId, item })
    }
    await giveGains(
      db,
      campaignId,
      `scenario:${scenarioId}`,
      undefined,
      { gold: 0, xp: 0, checkmarks: 0, items: [], designs: plan.designs, scenarios: plan.scenarios },
      plan.cards,
    )

    const reputation = clampReputation(campaign.reputation + plan.reputation)
    const prosperityMarks = addProsperity(campaign.prosperityMarks, plan.prosperity)
    await db.campaigns.put({ ...campaign, reputation, prosperityMarks, updatedAt: now })

    const progress = await db.scenarioProgress.get([campaignId, scenarioId])
    if (run.state.outcome === 'victory' && progress?.status !== 'completed') {
      await db.scenarioProgress.put({ campaignId, scenarioId, notes: progress?.notes ?? '', status: 'completed', wonAt: now })
    }

    const applied: EndingApplied = {
      at: now,
      before,
      after: (await charactersOf(db, campaignId)).map(snapshot),
      campaignBefore: { reputation: campaign.reputation, prosperityMarks: campaign.prosperityMarks },
      campaignAfter: { reputation, prosperityMarks },
      ...(progress ? { progressBefore: progress } : {}),
      revealsAdded: (await revealIds()).filter((id) => !revealsBefore.has(id)),
      chests,
      sold,
      newScenarios: plan.newScenarios,
    }
    await db.runs.put({ ...run, applied, updatedAt: now })
    return applied
  })
}

/**
 * Takes everything back; the fight goes back to its ending, with the choices kept. False, changing nothing, when
 * something moved since: a character or the campaign is no longer as the ending left it.
 */
export async function undoEnding(runId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', scope(db), async () => {
    const run = await db.runs.get(runId)
    const campaign = run?.campaignId === undefined ? undefined : await db.campaigns.get(run.campaignId)
    if (!run?.applied || !campaign) return false
    const { applied, ...ended } = run
    const characters = await charactersOf(db, campaign.id)
    if (comparable(characters.map(snapshot)) !== comparable(applied.after)) return false
    const { reputation, prosperityMarks } = campaign
    if (reputation !== applied.campaignAfter.reputation || prosperityMarks !== applied.campaignAfter.prosperityMarks) return false

    const now = Date.now()
    for (const c of characters) {
      const old = applied.before.find((b) => b.id === c.id)
      if (old) await db.characters.put({ ...c, ...old, updatedAt: now })
    }
    await db.campaigns.put({ ...campaign, ...applied.campaignBefore, updatedAt: now })
    const added = new Set(applied.revealsAdded)
    await db.reveals.where('campaignId').equals(campaign.id).filter((r) => added.has(r.syncId)).delete()
    // A chest already open in the campaign before this fight stays open, waiting to be applied.
    for (const id of applied.chests) {
      const row = await db.reveals.where('[campaignId+kind+contentId]').equals([campaign.id, 'chest', id]).first()
      if (!row) continue
      const { applied: _taken, ...opened } = row
      await db.reveals.put(opened)
    }
    if (applied.progressBefore) await db.scenarioProgress.put(applied.progressBefore)
    else await db.scenarioProgress.delete([campaign.id, run.state.scenarioId])
    await db.runs.put({ ...ended, updatedAt: now })
    return true
  })
}
