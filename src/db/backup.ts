/**
 * Backup: every campaign, character, discovery and fight of this device in one JSON file. Device preferences stay out.
 * A file is checked whole before anything is replaced, and what it replaces is kept for an undo.
 */
import { z } from 'zod'
import { db as defaultDb, type CandlehavenDb } from './database.ts'

export const BACKUP_VERSION = 1

const count = z.number().int()
const looseState = z.looseObject({
  scenarioId: z.string(),
  mode: z.enum(['tracking', 'calculated']),
  level: count,
  round: count,
  phase: z.enum(['initiative', 'turns', 'ended']),
  acted: z.array(z.string()),
  elements: z.record(z.string(), z.string()),
  openedRooms: z.array(z.string()),
  appliedChests: z.array(z.string()),
  figures: z.array(z.looseObject({ key: z.string(), kind: z.enum(['hero', 'monster', 'summon']), hp: z.number(), maxHp: z.number(), conditions: z.array(z.unknown()) })),
  monsterGroups: z.record(z.string(), z.unknown()),
  reveals: z.array(z.object({ kind: z.string(), id: z.string() })),
})

const tablesSchema = z.object({
  campaigns: z.array(
    z.looseObject({
      id: z.string().min(1),
      name: z.string(),
      reputation: count.min(-20).max(20),
      prosperityMarks: count.min(0),
      donations: count.min(0),
      notes: z.string(),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
  characters: z.array(
    z.looseObject({
      id: z.string().min(1),
      campaignId: z.string(),
      player: z.string(),
      name: z.string(),
      classId: z.string(),
      level: count.min(1).max(9),
      xp: count.min(0),
      gold: count.min(0),
      checkmarks: count.min(0),
      // A perk never marked may be a hole in the array, which JSON writes as null.
      perks: z.array(count.min(0).nullable().transform((n) => n ?? 0)),
      items: z.array(z.string()),
      equipped: z.array(z.string()).optional(),
      cards: z.array(z.string()),
      hand: z.array(z.string()).optional(),
      personalQuest: z.string().optional(),
      notes: z.string(),
      status: z.enum(['active', 'retired']),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
  reveals: z.array(
    z.looseObject({
      id: count.optional(),
      campaignId: z.string(),
      kind: z.enum(['scenario', 'chest', 'class', 'item', 'eventOutcome', 'envelope', 'achievement', 'personalQuest']),
      contentId: z.string(),
      at: z.number(),
      origin: z.string(),
    }),
  ),
  scenarioProgress: z.array(
    z.looseObject({ campaignId: z.string(), scenarioId: z.string(), status: z.enum(['available', 'completed', 'blocked']), notes: z.string() }),
  ),
  runs: z.array(
    z.looseObject({
      id: z.string().min(1),
      campaignId: z.string().optional(),
      status: z.enum(['active', 'ended', 'archived']),
      createdAt: z.number(),
      updatedAt: z.number(),
      state: looseState,
    }),
  ),
})

const backupSchema = tablesSchema
  .extend({ app: z.literal('candlehaven'), schemaVersion: z.literal(BACKUP_VERSION), exportedAt: z.number() })
  .refine((b) => {
    const ids = new Set(b.campaigns.map((c) => c.id))
    return [...b.characters, ...b.reveals, ...b.scenarioProgress, ...b.runs].every((row) => row.campaignId === undefined || ids.has(row.campaignId as string))
  })

export type Backup = z.infer<typeof backupSchema>
type Tables = Pick<Backup, 'campaigns' | 'characters' | 'reveals' | 'scenarioProgress' | 'runs'>

export interface BackupSummary {
  campaigns: number
  characters: number
  won: number
}

export const summarize = (b: Pick<Tables, 'campaigns' | 'characters' | 'scenarioProgress'>): BackupSummary => ({
  campaigns: b.campaigns.length,
  characters: b.characters.length,
  won: b.scenarioProgress.filter((p) => p.status === 'completed').length,
})

const scope = (db: CandlehavenDb) => [db.campaigns, db.characters, db.reveals, db.scenarioProgress, db.runs, db.runHistory, db.device]

async function readTables(db: CandlehavenDb): Promise<Tables> {
  const [campaigns, characters, reveals, scenarioProgress, runs] = await Promise.all([
    db.campaigns.toArray(),
    db.characters.toArray(),
    db.reveals.toArray(),
    db.scenarioProgress.toArray(),
    db.runs.toArray(),
  ])
  // Rows and schema describe the same shapes; the file is checked again when it is read.
  return { campaigns, characters, reveals, scenarioProgress, runs } as unknown as Tables
}

export async function createBackup(db: CandlehavenDb = defaultDb): Promise<Backup> {
  return db.transaction('r', scope(db), async () => ({ app: 'candlehaven' as const, schemaVersion: BACKUP_VERSION, exportedAt: Date.now(), ...(await readTables(db)) }))
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; reason: 'notBackup' | 'newer' | 'damaged' }

/** Checks a file's text. Says why it was refused, never what is in it. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'notBackup' }
  }
  const head = z.object({ app: z.literal('candlehaven'), schemaVersion: z.number() }).safeParse(raw)
  if (!head.success) return { ok: false, reason: 'notBackup' }
  if (head.data.schemaVersion > BACKUP_VERSION) return { ok: false, reason: 'newer' }
  const parsed = backupSchema.safeParse(raw)
  return parsed.success ? { ok: true, backup: parsed.data } : { ok: false, reason: 'damaged' }
}

async function replaceTables(db: CandlehavenDb, tables: Tables, history: readonly unknown[]): Promise<void> {
  await Promise.all([db.campaigns.clear(), db.characters.clear(), db.reveals.clear(), db.scenarioProgress.clear(), db.runs.clear(), db.runHistory.clear()])
  await db.campaigns.bulkAdd(tables.campaigns as never)
  await db.characters.bulkAdd(tables.characters as never)
  await db.reveals.bulkAdd(tables.reveals as never)
  await db.scenarioProgress.bulkAdd(tables.scenarioProgress as never)
  await db.runs.bulkAdd(tables.runs as never)
  await db.runHistory.bulkAdd(history as never)
}

/** Replaces everything on this device with the file, keeping what was here for undoImport. All or nothing. */
export async function importBackup(backup: Backup, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', scope(db), async () => {
    const kept = { tables: await readTables(db), history: await db.runHistory.toArray() }
    await db.device.put({ id: 'beforeImport', at: Date.now(), data: kept })
    await replaceTables(db, backup, [])
  })
}

/** Puts back what the last import replaced. False if there is nothing kept. */
export async function undoImport(db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', scope(db), async () => {
    const kept = (await db.device.get('beforeImport'))?.data as { tables: Tables; history: unknown[] } | undefined
    if (!kept) return false
    await replaceTables(db, kept.tables, kept.history)
    await db.device.delete('beforeImport')
    return true
  })
}

export async function markExported(at: number, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.device.put({ id: 'lastBackup', at })
}

/** When the last backup was exported, and when the last import that can still be undone happened. */
export async function backupStatus(db: CandlehavenDb = defaultDb): Promise<{ exportedAt?: number; importedAt?: number }> {
  const [exported, imported] = await Promise.all([db.device.get('lastBackup'), db.device.get('beforeImport')])
  return { ...(exported ? { exportedAt: exported.at } : {}), ...(imported ? { importedAt: imported.at } : {}) }
}

export async function deviceSummary(db: CandlehavenDb = defaultDb): Promise<BackupSummary> {
  return summarize(await readTables(db))
}
