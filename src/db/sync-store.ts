/**
 * The database side of a shared campaign: what to send and what to do with what arrives. No Firebase here.
 *
 * Nothing is noted down at each tap. This device keeps the last state known to be on the server (`shadows`), and what
 * has to be sent is the difference to it, so no change is missed even if the app closes. One batch goes at a time and
 * is stored before it is sent (`outbox`); the records carry the number of the last batch of each device, so a batch
 * whose answer was lost is recognized instead of being added twice.
 */
import { countersOf, decode, encode, entityId, type EntityRows, type EntityType } from '../sync/wire.ts'
import { applyChange, changeBetween, merge, type Change, type SharedState } from '../sync/merge.ts'
import { sameJson, type JsonObject } from '../sync/diff.ts'
import { happenings } from '../rules/happenings.ts'
import { db as defaultDb, type CandlehavenDb, type FeedRow, type OutboxRow, type ShareRow } from './database.ts'
import { ROW_SCHEMAS } from './row-schemas.ts'

/** Firestore takes up to 500 writes in one batch. */
export const BATCH_LIMIT = 200

export interface EntityChange {
  id: string
  type: EntityType
  change: Change
}

/** A record as it arrives. `acks`: the last batch of each device already in it. */
export interface RemoteEntity extends SharedState {
  id: string
  type: EntityType
  acks: Record<string, number>
  /** When it was last changed and by whom, when that is known. */
  at?: number
  by?: string
}

const scope = (db: CandlehavenDb) => [db.campaigns, db.characters, db.reveals, db.scenarioProgress, db.runs, db.runHistory, db.shares, db.shadows, db.outbox, db.feed]

interface LocalEntity {
  type: EntityType
  row: EntityRows[EntityType]
}

async function localEntities(db: CandlehavenDb, campaignId: string): Promise<Map<string, LocalEntity>> {
  const of = { campaignId }
  const campaign = await db.campaigns.get(campaignId)
  const characters = await db.characters.where(of).toArray()
  const reveals = await db.reveals.where(of).toArray()
  const progress = await db.scenarioProgress.where(of).toArray()
  const runs = await db.runs.where(of).toArray()
  return new Map<string, LocalEntity>([
    ...(campaign ? [[entityId.campaign, { type: 'campaign', row: campaign }] as const] : []),
    ...characters.map((row) => [entityId.character(row.id), { type: 'character', row }] as const),
    ...reveals.map((row) => [entityId.reveal(row.syncId), { type: 'reveal', row }] as const),
    ...progress.map((row) => [entityId.progress(row.scenarioId), { type: 'progress', row }] as const),
    ...runs.map((row) => [entityId.run(row.id), { type: 'run', row }] as const),
  ])
}

export async function getShare(campaignId: string, db: CandlehavenDb = defaultDb): Promise<ShareRow | undefined> {
  return db.shares.get(campaignId)
}

export async function shareByRemoteId(remoteId: string, db: CandlehavenDb = defaultDb): Promise<ShareRow | undefined> {
  return (await db.shares.toArray()).find((s) => s.remoteId === remoteId)
}

/** Campaigns this device only follows, also after the sharing ended: until the person decides to go on alone. */
export async function followedCampaigns(db: CandlehavenDb = defaultDb): Promise<string[]> {
  return (await db.shares.toArray()).filter((s) => s.role === 'viewer').map((s) => s.campaignId)
}

/** Lines kept of "Acabou de acontecer", per campaign. */
export const FEED_LIMIT = 50

/** The last things that happened in a followed fight, the newest first. */
export async function recentHappenings(runId: string, limit: number, db: CandlehavenDb = defaultDb): Promise<FeedRow[]> {
  return (await db.feed.where({ runId }).reverse().sortBy('id')).slice(0, limit)
}

/** Marks the campaign as shared on this device. Everything in it goes in the next batches. */
export async function startShare(share: Omit<ShareRow, 'seq'>, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.shares, db.shadows, db.outbox, async () => {
    await db.shadows.where({ campaignId: share.campaignId }).delete()
    await db.outbox.delete(share.campaignId)
    // Starting at the clock keeps the numbers growing for whoever leaves and comes back with the same login.
    await db.shares.put({ ...share, seq: Date.now() })
  })
}

/**
 * Enters a shared campaign with everything it has. A copy already on this device (from before, or from a backup) gives
 * way to it, keeping only what is never shared.
 */
export async function joinShare(share: Omit<ShareRow, 'seq'>, entities: readonly RemoteEntity[], db: CandlehavenDb = defaultDb): Promise<void> {
  const { campaignId } = share
  await db.transaction('rw', scope(db), async () => {
    await startShare(share, db)
    const shared = new Set(entities.filter((e) => !e.deleted).map((e) => e.id))
    for (const [id, entity] of await localEntities(db, campaignId)) {
      if (!shared.has(id) && encode(entity.type, entity.row) !== undefined) await write(db, campaignId, entity.type, entity, undefined, 0)
    }
    await receive(campaignId, entities, db)
  })
}

export async function updateShare(campaignId: string, change: Partial<Pick<ShareRow, 'invites' | 'oldInvites'>>, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.shares.update(campaignId, change)
}

/** Out of the sharing without having asked: kept so the screen can say it. */
export async function markShareEnded(campaignId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.shares.update(campaignId, { ended: true })
}

/** Forgets the sharing. The campaign stays here as it is. */
export async function endShare(campaignId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.shares, db.shadows, db.outbox, db.feed, async () => {
    await db.shares.delete(campaignId)
    await db.feed.where({ campaignId }).delete()
    await db.shadows.where({ campaignId }).delete()
    await db.outbox.delete(campaignId)
  })
}

/**
 * The batch to send: the one still without an answer, or a new one with everything changed here since the last.
 * Undefined when there is nothing to send, or when this device only follows the campaign.
 */
export async function nextBatch(campaignId: string, db: CandlehavenDb = defaultDb): Promise<OutboxRow | undefined> {
  return db.transaction('rw', scope(db), async () => {
    const share = await db.shares.get(campaignId)
    if (!share || share.ended || share.role === 'viewer') return undefined
    const waiting = await db.outbox.get(campaignId)
    if (waiting) return waiting

    const local = await localEntities(db, campaignId)
    // Without the campaign there is nothing to say: deleting it here is leaving, not erasing it for everyone.
    if (!local.has(entityId.campaign)) return undefined
    const shadows = new Map((await db.shadows.where({ campaignId }).toArray()).map((s) => [s.entityId, s]))
    const changes: EntityChange[] = []
    for (const id of new Set([...local.keys(), ...shadows.keys()])) {
      const here = local.get(id)
      const shadow = shadows.get(id)
      const type = here?.type ?? shadow?.type
      if (!type) continue
      // Fights over before the sharing began are of no use to the others.
      if (!shadow && here?.type === 'run' && (here.row as EntityRows['run']).status === 'archived') continue
      const data = here && encode(here.type, here.row)
      if (here && data === undefined) continue
      const change = changeBetween(shadow, data, countersOf(type))
      if (change) changes.push({ id, type, change })
      if (changes.length === BATCH_LIMIT) break
    }
    if (changes.length === 0) return undefined
    const batch: OutboxRow = { campaignId, seq: share.seq + 1, changes }
    await db.shares.put({ ...share, seq: batch.seq })
    await db.outbox.put(batch)
    return batch
  })
}

/** Inside a transaction: the batch is on the server, so its result becomes the known state. */
async function settle(db: CandlehavenDb, batch: OutboxRow, except: ReadonlySet<string> = new Set()): Promise<void> {
  const { campaignId } = batch
  for (const { id, type, change } of batch.changes) {
    if (except.has(id)) continue
    const shadow = await db.shadows.get([campaignId, id])
    await db.shadows.put({ campaignId, entityId: id, type, ...applyChange(shadow && { deleted: shadow.deleted, data: shadow.data }, change) })
  }
  await db.outbox.delete(campaignId)
}

/** The server confirmed this batch. */
export async function confirmBatch(campaignId: string, seq: number, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.shadows, db.outbox, async () => {
    const batch = await db.outbox.get(campaignId)
    if (batch?.seq === seq) await settle(db, batch)
  })
}

async function write(db: CandlehavenDb, campaignId: string, type: EntityType, before: LocalEntity | undefined, data: JsonObject | undefined, now: number): Promise<void> {
  if (data === undefined) {
    // The campaign itself never disappears from here because of someone else.
    if (!before || type === 'campaign') return
    const row = before.row as never
    if (type === 'character') await db.characters.delete((row as EntityRows['character']).id)
    else if (type === 'reveal') await db.reveals.where({ campaignId, syncId: (row as EntityRows['reveal']).syncId }).delete()
    else if (type === 'progress') await db.scenarioProgress.delete([campaignId, (row as EntityRows['progress']).scenarioId])
    else {
      const { id } = row as EntityRows['run']
      await db.runHistory.where({ runId: id }).delete()
      await db.runs.delete(id)
    }
    return
  }
  const row = decode(type, data, campaignId, before?.row, now) as never
  const table = { campaign: db.campaigns, character: db.characters, reveal: db.reveals, progress: db.scenarioProgress, run: db.runs }[type]
  await table.put(row)
}

/** The ID a record's content says it has: it must be the one it came under. */
function ownId(type: EntityType, data: JsonObject): string | undefined {
  switch (type) {
    case 'campaign':
      return entityId.campaign
    case 'reveal':
      return typeof data.syncId === 'string' ? entityId.reveal(data.syncId) : undefined
    case 'progress':
      return typeof data.scenarioId === 'string' ? entityId.progress(data.scenarioId) : undefined
    default:
      return typeof data.id === 'string' ? entityId[type](data.id) : undefined
  }
}

/** Whether what arrived makes a whole row. One that does not is left out instead of breaking the screens. */
function usable(entity: RemoteEntity, campaignId: string, now: number): boolean {
  if (entity.deleted) return true
  if (!(entity.type in ROW_SCHEMAS) || ownId(entity.type, entity.data) !== entity.id) return false
  return ROW_SCHEMAS[entity.type].safeParse(decode(entity.type, entity.data, campaignId, undefined, now)).success
}

/** Notes down what this record says that happened in the fight since the last one that came. */
async function tell(db: CandlehavenDb, campaignId: string, entity: RemoteEntity, before: LocalEntity | undefined, now: number, me: string): Promise<void> {
  const run = decode('run', entity.data, campaignId, undefined, now)
  if (run.status === 'archived') return
  const rows = happenings((before?.row as EntityRows['run'] | undefined)?.state, run.state).map(
    (what): FeedRow => ({ campaignId, runId: run.id, at: entity.at ?? now, ...(entity.by === undefined || entity.by === me ? {} : { by: entity.by }), what }),
  )
  if (rows.length === 0) return
  await db.feed.bulkAdd(rows)
  const ids = (await db.feed.where({ campaignId }).primaryKeys()).filter((k): k is number => k !== undefined).sort((a, b) => a - b)
  await db.feed.bulkDelete(ids.slice(0, Math.max(0, ids.length - FEED_LIMIT)))
}

/** Takes in records from the server, keeping what was changed here and is not there yet. */
export async function receive(campaignId: string, entities: readonly RemoteEntity[], db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', scope(db), async () => {
    const share = await db.shares.get(campaignId)
    if (!share || share.ended) return
    const now = Date.now()
    const local = await localEntities(db, campaignId)
    const batch = await db.outbox.get(campaignId)
    const sent = new Map(batch?.changes.map((c) => [c.id, c.change]))
    const done = new Set<string>()
    let acked = false

    for (const entity of entities) {
      const inFlight = sent.get(entity.id)
      const hasIt = batch !== undefined && inFlight !== undefined && (entity.acks[share.uid] ?? 0) >= batch.seq
      if (hasIt) acked = true
      if (!usable(entity, campaignId, now)) continue
      const row = await db.shadows.get([campaignId, entity.id])
      const shadow = row && { deleted: row.deleted, data: row.data }
      const before = local.get(entity.id)
      const data = before && encode(before.type, before.row)
      const remote: SharedState = { deleted: entity.deleted, data: entity.data }
      // Whoever only follows changes nothing: whatever is different here gives way to the table's.
      const following = share.role === 'viewer'
      const next = following ? (remote.deleted ? undefined : remote.data) : merge({ shadow, local: data, inFlight, acked: hasIt, remote }, countersOf(entity.type))
      if (next === undefined ? before !== undefined : !sameJson(next, data)) {
        await write(db, campaignId, entity.type, before, next, now)
        // What was changed here is already in `before`: the rest is what the others did.
        if (entity.type === 'run' && next !== undefined) await tell(db, campaignId, { ...entity, data: next }, before, now, share.uid)
      }
      await db.shadows.put({ campaignId, entityId: entity.id, type: entity.type, ...remote })
      if (hasIt) done.add(entity.id)
    }
    // A batch arrives whole: the rest of it is on the server too.
    if (batch && acked) await settle(db, batch, done)
  })
}
