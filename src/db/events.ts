/** City and road events in a campaign: the option chosen, applying what it says, and what waits for the next fight. */
import { addProsperity, clampReputation, minCheckmarks } from '../rules/campaign.ts'
import type { CombatState } from '../rules/combat.ts'
import { hasNext, NO_EVENT_CHOICES, type EventChoices, type EventPlan } from '../rules/events.ts'
import type { SupplyItem } from '../rules/items.ts'
import { db as defaultDb, type CandlehavenDb, type EventApplied, type EventPlayRow, type RevealRow } from './database.ts'
import { visitOf } from './city.ts'
import { newReveal } from './reveal-ids.ts'
import { startRun } from './runs.ts'
import { giveGains } from './shop.ts'
import { charactersOf, comparable, snapshot } from './snapshots.ts'

/** Origin of the option the table chose. One that another option sent to has \`event:<that option>\`. */
export const CHOSEN = 'event'

/** \`city-01-B\` in its card and option. */
export function splitOption(contentId: string): { eventId: string; option: string } {
  const at = contentId.lastIndexOf('-')
  return { eventId: contentId.slice(0, at), option: contentId.slice(at + 1) }
}

const asPlay = (row: RevealRow) => row as unknown as EventPlayRow
const save = (db: CandlehavenDb, row: EventPlayRow) => db.reveals.put(row as unknown as RevealRow)

const optionsOf = (db: CandlehavenDb, campaignId: string) => db.reveals.where('campaignId').equals(campaignId).filter((r) => r.kind === 'eventOutcome')
const optionRow = (db: CandlehavenDb, campaignId: string, contentId: string) => db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, 'eventOutcome', contentId])

/** The events of the campaign, the last one first. A card drawn again counts once, with its last option. */
export async function campaignEvents(campaignId: string, db: CandlehavenDb = defaultDb): Promise<EventPlayRow[]> {
  const chosen = (await optionsOf(db, campaignId).toArray()).filter((r) => r.origin === CHOSEN).sort((a, b) => b.at - a.at)
  const cards = new Set<string>()
  return chosen.map(asPlay).filter((r) => {
    const { eventId } = splitOption(r.contentId)
    if (cards.has(eventId)) return false
    cards.add(eventId)
    return true
  })
}

/** Records the option chosen: its result is revealed. Drawn again, the card starts over with what is chosen now. */
export async function revealEvent(campaignId: string, contentId: string, away: Record<string, boolean>, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.reveals, db.campaigns, async () => {
    const known = await optionRow(db, campaignId, contentId).first()
    const campaign = await db.campaigns.get(campaignId)
    const now = Date.now()
    const { applied: _old, busy: _claim, ...row } = asPlay(known ?? newReveal({ campaignId, kind: 'eventOutcome', contentId, at: now, origin: CHOSEN }))
    await save(db, { ...row, at: now, origin: CHOSEN, visit: visitOf(campaign), choices: { ...NO_EVENT_CHOICES, away } })
    await db.campaigns.update(campaignId, { updatedAt: now })
  })
}

/** The option chosen sends to the other one: that one is read too. */
export async function readOtherOption(campaignId: string, chosen: string, option: string, db: CandlehavenDb = defaultDb): Promise<void> {
  const contentId = `${splitOption(chosen).eventId}-${option}`
  await db.transaction('rw', db.reveals, async () => {
    if (await optionRow(db, campaignId, contentId).first()) return
    await db.reveals.add(newReveal({ campaignId, kind: 'eventOutcome', contentId, at: Date.now(), origin: `event:${chosen}` }))
  })
}

/** Takes the record back, before it is applied: the card was the wrong one. */
export async function forgetEvent(campaignId: string, contentId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.reveals, async () => {
    const row = await optionRow(db, campaignId, contentId).first()
    if (!row || row.applied) return false
    await optionsOf(db, campaignId)
      .filter((r) => r.contentId === contentId || r.origin === `event:${contentId}`)
      .delete()
    return true
  })
}

/** Records one choice of the table before applying. */
export async function chooseEvent(campaignId: string, contentId: string, change: (choices: EventChoices) => Partial<EventChoices>, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.reveals, async () => {
    const found = await optionRow(db, campaignId, contentId).first()
    if (!found || found.applied) return
    const row = asPlay(found)
    const choices = row.choices ?? NO_EVENT_CHOICES
    await save(db, { ...row, choices: { ...choices, ...change(choices) } })
  })
}

const scope = (db: CandlehavenDb) => [db.campaigns, db.characters, db.reveals, db.scenarioProgress]

/** Applies an event once. Undefined if it is not revealed or was already applied. */
export async function applyEvent(campaignId: string, contentId: string, plan: EventPlan, cards: readonly SupplyItem[], db: CandlehavenDb = defaultDb): Promise<EventApplied | undefined> {
  return db.transaction('rw', scope(db), async () => {
    const found = await optionRow(db, campaignId, contentId).first()
    const campaign = await db.campaigns.get(campaignId)
    if (!found || found.applied || !campaign) return undefined
    const source = `event:${splitOption(contentId).eventId}`
    const now = Date.now()
    const revealIds = async () => (await db.reveals.where('campaignId').equals(campaignId).toArray()).map((r) => r.syncId)
    const before = (await charactersOf(db, campaignId)).map(snapshot)
    const revealsBefore = new Set(await revealIds())

    // Every loss before any gain: what one hands over may be what another receives.
    for (const { characterId, loseGold, loseCheckmarks, handOver } of plan.characters) {
      const c = await db.characters.get(characterId)
      if (!c) continue
      await db.characters.put({
        ...c,
        gold: Math.max(0, c.gold - loseGold),
        checkmarks: Math.max(minCheckmarks(c.checkmarks), c.checkmarks - loseCheckmarks),
        items: c.items.filter((id) => !handOver.includes(id)),
        updatedAt: now,
      })
    }
    const sold: EventApplied['sold'] = []
    for (const { characterId, gains } of plan.characters) {
      if (!(await db.characters.get(characterId))) continue
      const given = await giveGains(db, campaignId, source, characterId, gains, cards)
      for (const item of given.sold) sold.push({ characterId, item })
    }
    await giveGains(db, campaignId, source, undefined, { gold: 0, xp: 0, checkmarks: 0, items: [], designs: plan.designs, scenarios: plan.scenarios }, cards)
    for (const id of plan.achievements) {
      const known = await db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, 'achievement', id]).first()
      if (!known) await db.reveals.add(newReveal({ campaignId, kind: 'achievement', contentId: id, at: now, origin: source }))
    }

    const campaignBefore = { reputation: campaign.reputation, prosperityMarks: campaign.prosperityMarks }
    const campaignAfter = { reputation: clampReputation(campaign.reputation + plan.reputation), prosperityMarks: addProsperity(campaign.prosperityMarks, plan.prosperity) }
    await db.campaigns.put({ ...campaign, ...campaignAfter, updatedAt: now })

    const added = (await db.reveals.where('campaignId').equals(campaignId).toArray()).filter((r) => !revealsBefore.has(r.syncId))
    const applied: EventApplied = {
      at: now,
      party: plan.characters.map((c) => c.characterId),
      before,
      after: (await charactersOf(db, campaignId)).map(snapshot),
      campaignBefore,
      campaignAfter,
      revealsAdded: added.map((r) => r.syncId),
      achievements: plan.achievements,
      scenarios: added.filter((r) => r.kind === 'scenario').map((r) => r.contentId),
      sold,
      next: plan.next,
      table: plan.table,
      outcomes: plan.outcomes,
    }
    await save(db, { ...asPlay(found), applied })
    return applied
  })
}

/**
 * Takes everything back; the event stays revealed, with the choices kept. False, changing nothing, when something moved
 * since: a character or the campaign is no longer as the event left it, or a fight already started with what it left.
 */
export async function undoEvent(campaignId: string, contentId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', scope(db), async () => {
    const found = await optionRow(db, campaignId, contentId).first()
    const campaign = await db.campaigns.get(campaignId)
    if (!found?.applied || !campaign) return false
    const { applied, ...opened } = asPlay(found)
    if (!applied || applied.usedIn !== undefined) return false
    const characters = await charactersOf(db, campaignId)
    if (comparable(characters.map(snapshot)) !== comparable(applied.after)) return false
    const { reputation, prosperityMarks } = campaign
    if (reputation !== applied.campaignAfter.reputation || prosperityMarks !== applied.campaignAfter.prosperityMarks) return false
    // A scenario it unlocked may already have been played.
    const won = await db.scenarioProgress.where('campaignId').equals(campaignId).filter((p) => p.status === 'completed' && applied.scenarios.includes(p.scenarioId)).count()
    if (won > 0) return false

    const now = Date.now()
    for (const c of characters) {
      const old = applied.before.find((b) => b.id === c.id)
      if (old) await db.characters.put({ ...c, ...old, updatedAt: now })
    }
    await db.campaigns.put({ ...campaign, ...applied.campaignBefore, updatedAt: now })
    const added = new Set(applied.revealsAdded)
    await db.reveals.where('campaignId').equals(campaignId).filter((r) => added.has(r.syncId)).delete()
    await save(db, opened)
    return true
  })
}

/** Events whose damage, conditions and cards wait for the next fight, the oldest first. */
export async function waitingEvents(campaignId: string, db: CandlehavenDb = defaultDb): Promise<EventPlayRow[]> {
  return (await optionsOf(db, campaignId).toArray())
    .map(asPlay)
    .filter((r) => r.applied !== undefined && r.applied.usedIn === undefined && hasNext(r.applied.next))
    .sort((a, b) => a.at - b.at)
}

/** Starts a campaign fight that uses up what those events and the heroes' donations left, all in one step. */
export async function startRunWithEvents(state: CombatState, campaignId: string, used: readonly string[], db: CandlehavenDb = defaultDb): Promise<string> {
  return db.transaction('rw', db.runs, db.reveals, db.characters, async () => {
    const id = await startRun(state, campaignId, db)
    for (const f of state.figures) {
      const c = f.kind === 'hero' && f.characterId !== undefined ? await db.characters.get(f.characterId) : undefined
      if (c?.blessings === undefined) continue
      const { blessings: _used, ...rest } = c
      await db.characters.put({ ...rest, updatedAt: Date.now() })
    }
    for (const contentId of used) {
      const found = await optionRow(db, campaignId, contentId).first()
      const row = found && asPlay(found)
      if (row?.applied) await save(db, { ...row, applied: { ...row.applied, usedIn: id } })
    }
    return id
  })
}
